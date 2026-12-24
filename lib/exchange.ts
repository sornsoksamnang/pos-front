"use client";

import { useSyncExternalStore } from "react";
import type { SoldLine } from "./types";

/** Goods coming back, chosen on a sale's receipt and then settled at the register. */
export interface PendingExchange {
  saleId: number;
  items: SoldLine[];
  reason: string;
  /** What they are worth towards the new goods. */
  credit: number;
}

// Kept only while the app is open: nothing has happened on the server until the new sale is charged.
// A store, not state in the register: Next.js keeps a visited register alive, so it wouldn't start afresh.
let pending: PendingExchange | null = null;
const listeners = new Set<() => void>();

function set(next: PendingExchange | null) {
  pending = next;
  listeners.forEach((listener) => listener());
}

export const startExchange = (exchange: PendingExchange) => set(exchange);
export const endExchange = () => set(null);

export function useExchange() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => pending,
    () => null,
  );
}
