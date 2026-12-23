import { NextResponse, type NextRequest } from "next/server";

// /api/* is forwarded to Spring Boot by the rewrite in next.config.ts. The browser only
// ever talks to this server, so the request is same-origin from its point of view.
// Dropping the Origin header keeps Spring's CORS check out of the way, whatever host
// or port this app is served from.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete("origin");
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: "/api/:path*",
};
