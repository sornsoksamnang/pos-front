/**
 * The colours with a meaning, named by what they say rather than how they look:
 * go = good or done, warn = needs attention, stop = a problem, neutral = no judgement.
 * Change a colour in app/globals.css and everything built from a tone follows.
 */
export type Tone = "neutral" | "go" | "warn" | "stop";

/** A soft background with matching text, for badges and notices. */
export const toneSurface: Record<Tone, string> = {
  neutral: "bg-page text-ink-soft",
  go: "bg-brand-soft text-brand-strong",
  warn: "bg-warn-soft text-warn",
  stop: "bg-stop-soft text-stop",
};
