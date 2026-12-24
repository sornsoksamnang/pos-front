import { clearSession, loadSession } from "./session";
import { setReachable } from "./reachable";
import { clearShopSession, loadShopSession } from "./shop-session";

const BASE_URL = "/api";
const UNREACHABLE = "Can't reach the server. Check the connection and that pos_system is running.";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryValue = string | number | boolean | null | undefined;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Whose sign-in to send: staff (default), the shop's shopper, or nobody (public shop pages). */
  auth?: "staff" | "shopper" | "none";
}

let sessionExpiredListener: (() => void) | null = null;

/** Called once by the session provider so a 401 anywhere signs the user out. */
export function onSessionExpired(listener: (() => void) | null) {
  sessionExpiredListener = listener;
}

let shopSessionExpiredListener: (() => void) | null = null;

/** The shop's counterpart of onSessionExpired, for the shopper's own sign-in. */
export function onShopSessionExpired(listener: (() => void) | null) {
  shopSessionExpiredListener = listener;
}

export function buildQuery(query: Record<string, QueryValue> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

async function send(path: string, { method = "GET", body, query, auth = "staff" }: RequestOptions, accept: string) {
  const session = auth === "staff" ? loadSession() : null;
  const shopper = auth === "shopper" ? loadShopSession() : null;
  const token = session?.token ?? shopper?.token;
  const headers = new Headers({ Accept: accept });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  // FormData (file uploads) sets its own multipart Content-Type with the boundary, so leave it alone.
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}${buildQuery(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    setReachable(false);
    throw new ApiError(0, UNREACHABLE);
  }
  // Next.js answers in plain text when it can't reach the API; the API itself always answers in JSON.
  if (response.status >= 500 && !response.headers.get("Content-Type")?.includes("json")) {
    setReachable(false);
    throw new ApiError(0, UNREACHABLE);
  }
  setReachable(true);

  if (response.status === 401 && session) {
    clearSession();
    sessionExpiredListener?.();
  }
  if (response.status === 401 && shopper) {
    clearShopSession();
    shopSessionExpiredListener?.();
  }

  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(
      response.status,
      serverMessage(text ? safeParse(text) : undefined) ?? defaultMessage(response.status),
    );
  }
  return response;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options, "application/json");
  const text = await response.text();
  return (text ? safeParse(text) : undefined) as T;
}

type Auth = Pick<RequestOptions, "auth">;

/** One function per HTTP verb; `lib/endpoints.ts` uses these, and screens use the endpoints. */
export const api = {
  get: <T>(path: string, query?: RequestOptions["query"], options?: Auth) => request<T>(path, { query, ...options }),
  post: <T>(path: string, body?: unknown, options?: Auth) => request<T>(path, { method: "POST", body, ...options }),
  put: <T>(path: string, body?: unknown, options?: Auth) => request<T>(path, { method: "PUT", body, ...options }),
  delete: <T>(path: string, options?: Auth) => request<T>(path, { method: "DELETE", ...options }),
  /** Creates the record, or updates it when it already has an id. */
  save: <T>(path: string, record: { id?: number }) =>
    record.id ? api.put<T>(`${path}/${record.id}`, record) : api.post<T>(path, record),
};

/** Fetches a file with the signed-in user's token and hands it to the browser as a download. */
export async function download(path: string, query?: Record<string, QueryValue>) {
  const response = await send(path, { query }, "text/csv, */*");
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? path.split("/").pop() ?? "download";
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Spring errors come back as {status, message}; anything else falls back to a generic message. */
function serverMessage(data: unknown) {
  if (data && typeof data === "object" && "message" in data && typeof data.message === "string" && data.message) {
    return data.message;
  }
  return null;
}

function defaultMessage(status: number) {
  if (status === 401) return "Your session has ended. Sign in again.";
  if (status === 403) return "Your account isn't allowed to do this.";
  if (status === 404) return "That record no longer exists.";
  if (status >= 500) return "The server hit an error. Try again in a moment.";
  return `Request failed (${status}).`;
}

/** The request may or may not have arrived: there was no answer. */
export function isUnreachable(error: unknown) {
  return error instanceof ApiError && error.status === 0;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
