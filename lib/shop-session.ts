import type { ShopSession } from "./types";

// Kept apart from the staff session ("pos.session"), so signing in to the shop never signs staff in or out.
const STORAGE_KEY = "pos.shop.session";

export function loadShopSession(): ShopSession | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as ShopSession;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function saveShopSession(session: ShopSession) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearShopSession() {
  localStorage.removeItem(STORAGE_KEY);
}
