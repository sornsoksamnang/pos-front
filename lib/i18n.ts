import { km } from "./km";

const STORAGE_KEY = "pos.lang";

export type Language = "en" | "km";

// Read once: switching language reloads the app, so every screen changes together.
let current: Language | undefined;

export function language(): Language {
  if (typeof window === "undefined") return "en";
  current ??= localStorage.getItem(STORAGE_KEY) === "km" ? "km" : "en";
  return current;
}

export function switchLanguage(next: Language) {
  localStorage.setItem(STORAGE_KEY, next);
  window.location.reload();
}

/** The text in the chosen language; English when there's no Khmer for it. */
export function t(text: string) {
  return language() === "km" ? (km[text] ?? text) : text;
}
