import type { Rgb } from "../../utils/colorUtils";
import type { Surface } from "./surface";

const INKS: Rgb[] = [
  [0, 159, 227], // Cyan
  [228, 0, 127], // Magenta
  [255, 237, 0], // Yellow
  [24, 24, 24], // Key
];

// Plate offset directions (angle in π units, distance multiplier), as in p5-react-template
const PLATE_OFFSETS: [number, number][] = [
  [0.25, 1.1],
  [0.85, 0.95],
  [1.55, 1.2],
  [1.95, 0.5],
];

let plateBuffers: Uint8Array[] = [];

function getPlateBuffers(size: number): Uint8Array[] {
  if (plateBuffers.length !== 4 || plateBuffers[0].length !== size) {
    plateBuffers = [0, 1, 2, 3].map(() => new Uint8Array(size));
  } else {
    for (const b of plateBuffers) b.fill(0);
  }
  return plateBuffers;
}

/**
 * CMYK misregistration: separates the artwork into C/M/Y/K plates, shifts each
 * plate slightly and multiplies them onto the background color.
 * `offsetFactor` is relative to the image width, so it is resolution independent.
 */
export function renderCmykPrintOverlay(
  surface: Surface,
  offsetFactor: number,
  intensity: number,
  background: Rgb,
): void {
  if (offsetFactor <= 0 && intensity <= 0) return;

  const { width, height, ctx } = surface;
  const imgData = ctx.getImageData(0, 0, width, height);
  const pixels = imgData.data;
  const [bgR, bgG, bgB] = background;
  const ink = Math.max(0.1, Math.min(1.0, intensity));

  // 1. Separate artwork pixels into plate coverage (0–255)
  const plates = getPlateBuffers(width * height);
  const [plateC, plateM, plateY, plateK] = plates;
  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    const a = pixels[i + 3];
    if (a <= 5) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    if (Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB) <= 15) {
      continue;
    }
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const k = 1 - Math.max(rn, gn, bn);
    const scale = (a / 255) * 255 * ink;
    if (k < 0.9999) {
      const inv = 1 / (1 - k);
      plateC[p] = (1 - rn - k) * inv * scale;
      plateM[p] = (1 - gn - k) * inv * scale;
      plateY[p] = (1 - bn - k) * inv * scale;
    }
    plateK[p] = k * scale;
  }

  // 2. Integer plate offsets
  const dist = offsetFactor * width * 0.015;
  const offsets = PLATE_OFFSETS.map(([angle, mul]) => [
    Math.round(Math.cos(Math.PI * angle) * dist * mul),
    Math.round(Math.sin(Math.PI * angle) * dist * mul),
  ]);
  // Multiply factor per plate & channel: 1 - coverage * (1 - ink/255)
  const inkLoss = INKS.map((c) => c.map((v) => (1 - v / 255) / 255));

  // 3. Multiply shifted plates onto the background color
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = bgR;
      let g = bgG;
      let b = bgB;
      for (let k = 0; k < 4; k++) {
        const sx = x - offsets[k][0];
        const sy = y - offsets[k][1];
        if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
        const cov = plates[k][sy * width + sx];
        if (cov === 0) continue;
        const loss = inkLoss[k];
        r *= 1 - cov * loss[0];
        g *= 1 - cov * loss[1];
        b *= 1 - cov * loss[2];
      }
      const i = (y * width + x) * 4;
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}
