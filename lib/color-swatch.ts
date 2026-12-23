// Colour names are typed in by staff ("Midnight Black", "Titanium Blue"), so match on the words they contain.
const SWATCHES: [RegExp, string][] = [
  [/\b(black|midnight|graphite|onyx|obsidian|phantom)\b/, "#1f2328"],
  [/\b(white|cream|ivory|starlight|pearl)\b/, "#f7f7f5"],
  [/\b(silver)\b/, "#c9cdd2"],
  [/\b(gr[ae]y|titanium|space|slate)\b/, "#8a9099"],
  [/\b(gold|champagne)\b/, "#d8b26a"],
  [/\b(rose|pink|blush)\b/, "#f2b8c6"],
  [/\b(red|coral|crimson)\b/, "#d6453d"],
  [/\b(orange|amber)\b/, "#ef8a3c"],
  [/\b(yellow|lemon)\b/, "#f2d44e"],
  [/\b(mint|teal|aqua|cyan)\b/, "#8fd8c3"],
  [/\b(green|olive|lime|emerald|sage)\b/, "#4f9d6b"],
  [/\b(blue|navy|sky|ocean|sapphire)\b/, "#3d6fd1"],
  [/\b(purple|violet|lavender|lilac)\b/, "#9b7fd6"],
  [/\b(brown|bronze|copper)\b/, "#9a6a45"],
];

/** A CSS colour for a colour name, or null when the name doesn't say (shown as a neutral dot). */
export function swatchFor(name: string | null | undefined) {
  const text = (name ?? "").toLowerCase();
  return SWATCHES.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}
