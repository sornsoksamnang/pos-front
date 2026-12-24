"use client";

import { useSyncExternalStore } from "react";
import { errorMessage, ApiError, isUnreachable } from "./api";
import { products, sales, settings as settingsApi } from "./endpoints";
import type { NewSale, Paged, Product, StoreSettings } from "./types";

// Selling without a connection: a copy of the products and settings to sell from, and a queue of the
// cash sales made meanwhile. Each sale has a clientId, so sending it twice can't sell it twice.

const PRODUCTS = "pos.offline.products";
const SETTINGS = "pos.offline.settings";
const QUEUE = "pos.offline.sales";

export interface QueuedSale {
  id: string;
  username: string;
  sale: NewSale;
  total: number;
  items: string;
  /** Why the server refused it. It stays here until someone sorts it out. */
  error?: string;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Random even on plain http, where crypto.randomUUID doesn't exist. */
export function newClientId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

// --- products and settings

export const savedSettings = () => read<StoreSettings>(SETTINGS) ?? undefined;

/** Copies up to 3,000 products and the settings for later. */
export async function saveForOffline() {
  const all: Product[] = [];
  for (let page = 1; page <= 30; page++) {
    const result = await products.search({ page, limit: 100 });
    all.push(...result.list);
    if (page >= result.pagination.totalPages) break;
  }
  const settings = await settingsApi.get();
  try {
    localStorage.setItem(PRODUCTS, JSON.stringify(all));
    localStorage.setItem(SETTINGS, JSON.stringify(settings));
  } catch {
    // Storage is full: the older copy stays, and selling online is not affected.
  }
}

/** The saved products, less what was sold offline since. */
function savedProducts() {
  const sold = new Map<number, number>();
  for (const { sale } of loadQueue()) {
    for (const line of sale.productSold) {
      sold.set(line.productId, (sold.get(line.productId) ?? 0) + line.numberOfUnit);
    }
  }
  return (read<Product[]>(PRODUCTS) ?? []).map((p) => ({ ...p, branchUnit: p.branchUnit - (sold.get(p.id) ?? 0) }));
}

export function searchSaved(q: string, inStock: boolean, page: number, limit: number): Paged<Product> {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = savedProducts().filter((p) => {
    const text = [p.name, p.brandName, p.modelName, p.colorName, p.barcode].join(" ").toLowerCase();
    return (!inStock || p.branchUnit > 0) && words.every((word) => text.includes(word));
  });
  const totalPages = Math.max(1, Math.ceil(found.length / limit));
  return {
    list: found.slice((page - 1) * limit, page * limit),
    pagination: {
      pageNumber: page,
      pageSize: limit,
      totalPages,
      totalElements: found.length,
      first: page === 1,
      last: page >= totalPages,
      empty: found.length === 0,
    },
  };
}

export const savedByBarcode = (barcode: string) => savedProducts().find((p) => p.barcode === barcode);

// --- the queue

const listeners = new Set<() => void>();
const NONE: QueuedSale[] = [];
let cachedRaw: string | null = null;
let cached: QueuedSale[] = NONE;

/** The same array until the queue changes, as useSyncExternalStore needs. */
function loadQueue() {
  const raw = localStorage.getItem(QUEUE);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = read<QueuedSale[]>(QUEUE) ?? NONE;
  }
  return cached;
}

function change(update: (queue: QueuedSale[]) => QueuedSale[]) {
  // Throws when storage is full, so a sale is never shown as saved when it isn't.
  localStorage.setItem(QUEUE, JSON.stringify(update(loadQueue())));
  listeners.forEach((listener) => listener());
}

export function queueSale(entry: QueuedSale) {
  change((queue) => [...queue.filter((q) => q.id !== entry.id), entry]);
}

export function removeQueued(id: string) {
  change((queue) => queue.filter((q) => q.id !== id));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useQueuedSales() {
  return useSyncExternalStore(subscribe, loadQueue, () => NONE);
}

let sending = false;

/** Sends this person's waiting sales, oldest first. Refused ones are only tried again when asked for by id. */
export async function sendQueued(username: string, retryId?: string) {
  if (sending) return 0;
  sending = true;
  let sent = 0;
  try {
    for (const entry of loadQueue()) {
      if (entry.username !== username || (entry.error && entry.id !== retryId)) continue;
      try {
        await sales.create(entry.sale);
        removeQueued(entry.id);
        sent++;
      } catch (error) {
        if (isUnreachable(error) || (error instanceof ApiError && error.status === 401)) break;
        change((queue) => queue.map((q) => (q.id === entry.id ? { ...q, error: errorMessage(error) } : q)));
      }
    }
  } finally {
    sending = false;
  }
  return sent;
}
