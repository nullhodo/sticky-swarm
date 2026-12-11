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

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((x) =>
      Math.max(0, Math.min(255, Math.round(x)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

/** CSS linear-gradient through the given colors (a flat color when only one). */
export function buildCssGradient(colors: string[], angle = 90): string {
  if (colors.length === 0) return "transparent";
  if (colors.length === 1) return colors[0];
  return `linear-gradient(${angle}deg, ${colors.join(", ")})`;
}

/**
 * Derive a small theme from one base color: a light tinted background
 * and agent colors (base, shade, tint, complementary accent).
 */
export function generateGradientTheme(baseHex: string): {
  backgroundColor: string;
  objectColors: string[];
} {
  const [r, g, b] = parseHexColor(baseHex) ?? [59, 130, 246];
  return {
    backgroundColor: rgbToHex(r * 0.2 + 200, g * 0.2 + 200, b * 0.2 + 200),
    objectColors: [
      rgbToHex(r, g, b),
      rgbToHex(r * 0.6, g * 0.6, b * 0.6),
      rgbToHex(
        r + (255 - r) * 0.45,
        g + (255 - g) * 0.45,
        b + (255 - b) * 0.45,
      ),
      rgbToHex(255 - r, 255 - g, 255 - b),
    ],
  };
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffled<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
