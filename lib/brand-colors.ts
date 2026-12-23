// Each brand gets a stable tint so product cards are easy to tell apart at a glance.
// The same brand name always maps to the same pair, on every screen.
const tints = [
  { bg: "#e7f6f0", fg: "#077a55" },
  { bg: "#eaf2ff", fg: "#1d5fd1" },
  { bg: "#fdf0e7", fg: "#b9500d" },
  { bg: "#f3eefe", fg: "#6941c6" },
  { bg: "#fdeef3", fg: "#c11574" },
  { bg: "#e8f7fa", fg: "#0e7090" },
  { bg: "#fef7e1", fg: "#93620a" },
  { bg: "#eef2f6", fg: "#364152" },
];

export function brandTint(brandName: string | null | undefined) {
  if (!brandName) return tints[tints.length - 1];
  // FNV-1a: spreads short, similar names (Apple, Samsung, Oppo…) across the tints better than a plain sum.
  let hash = 0x811c9dc5;
  for (const char of brandName.toLowerCase()) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return tints[hash % (tints.length - 1)];
}

/** A short label for the product tile: "iPhone 16" -> "i16", "Galaxy A55" -> "GA55", "AirPods Pro" -> "AP". */
export function monogram(name: string) {
  const [first = "", second = ""] = name.trim().split(/\s+/);
  if (/\d/.test(second)) {
    const lead = first[0] === first[0]?.toLowerCase() ? first[0] : first[0]?.toUpperCase();
    return lead + second.slice(0, 3).toUpperCase();
  }
  return (second ? first[0] + second[0] : first.slice(0, 2)).toUpperCase();
}
