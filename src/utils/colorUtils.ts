export type Rgb = [number, number, number];

/** Parse "#RGB" / "#RRGGBB" into an RGB tuple. Returns null for anything else. */
export function parseHexColor(hex?: string): Rgb | null {
  if (!hex || typeof hex !== "string") return null;
  let clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    clean = clean
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (clean.length !== 6) return null;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** CSS linear-gradient through the given colors (a flat color when only one). */
export function buildCssGradient(colors: string[], angle = 90): string {
  if (colors.length === 0) return "transparent";
  if (colors.length === 1) return colors[0];
  return `linear-gradient(${angle}deg, ${colors.join(", ")})`;
}
