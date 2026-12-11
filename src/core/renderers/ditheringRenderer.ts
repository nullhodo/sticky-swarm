import { type Surface, getScratchCanvas, withRawContext } from "./surface";

const BAYER_MATRIX_8X8: number[][] = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
].map((row) => row.map((v) => v / 64 - 0.5));

/**
 * Ordered (Bayer 8×8) dithering with posterized color levels.
 * `scale` is the dither pixel size in CSS px.
 */
export function renderDitheringOverlay(
  surface: Surface,
  unitScale: number,
  scale: number,
  levels: number,
): void {
  const pixelScale = Math.max(1, Math.floor(scale) * unitScale);
  const steps = Math.max(2, Math.floor(levels));
  const { width, height } = surface;

  const w = Math.max(1, Math.ceil(width / pixelScale));
  const h = Math.max(1, Math.ceil(height / pixelScale));
  const scratch = getScratchCanvas("dithering", w, h, true);
  if (!scratch) return;
  const offCtx = scratch.ctx;

  offCtx.clearRect(0, 0, w, h);
  offCtx.drawImage(surface.canvas, 0, 0, w, h);
  const imgData = offCtx.getImageData(0, 0, w, h);
  const pixels = imgData.data;

  const quantize = (v: number, bias: number) => {
    const q = Math.floor((v / 255 + bias / steps) * steps) / (steps - 1);
    return Math.round(Math.max(0, Math.min(1, q)) * 255);
  };

  for (let y = 0; y < h; y++) {
    const row = BAYER_MATRIX_8X8[y % 8];
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const bias = row[x % 8];
      pixels[idx] = quantize(pixels[idx], bias);
      pixels[idx + 1] = quantize(pixels[idx + 1], bias);
      pixels[idx + 2] = quantize(pixels[idx + 2], bias);
    }
  }
  offCtx.putImageData(imgData, 0, 0);

  withRawContext(surface.ctx, () => {
    surface.ctx.imageSmoothingEnabled = false;
    surface.ctx.drawImage(
      scratch.canvas,
      0,
      0,
      w * pixelScale,
      h * pixelScale,
    );
  });
}
