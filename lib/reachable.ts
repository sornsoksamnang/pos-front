"use client";

import { useSyncExternalStore } from "react";

// Whether the last request got an answer from the API. Better than navigator.onLine, which only
// knows about the Wi-Fi and not about a server that is down.
let reachable = true;
const listeners = new Set<() => void>();

export function setReachable(value: boolean) {
  if (reachable === value) return;
  reachable = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useReachable() {
  return useSyncExternalStore(
    subscribe,
    () => reachable,
    () => true,
  );
}
