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
