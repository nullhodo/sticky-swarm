import type { Rgb } from "../../utils/colorUtils";
import { getIndexedNoise } from "../../utils/noiseUtils";
import {
  type Surface,
  getCachedTexture,
  getScratchCanvas,
  withRawContext,
} from "./surface";

/**
 * Risograph look: red and blue separations of the artwork multiplied with a
 * slight misregistration, plus scattered ink specks.
 * `offsetPx` is in CSS px; `intensity` controls the amount of ink specks.
 */
export function renderRisoPrintOverlay(
  surface: Surface,
  unitScale: number,
  offsetPx: number,
  intensity: number,
  background: Rgb,
): void {
  if (offsetPx <= 0 && intensity <= 0) return;
  const { width, height, ctx } = surface;

  if (offsetPx > 0) {
    const red = getScratchCanvas("riso-red", width, height);
    const blue = getScratchCanvas("riso-blue", width, height);
    if (red && blue) {
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const redImg = red.ctx.createImageData(width, height);
      const blueImg = blue.ctx.createImageData(width, height);
      const rData = redImg.data;
      const bData = blueImg.data;
      const [bgR, bgG, bgB] = background;

      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const a = pixels[i + 3];
        const isArtwork =
          a > 10 &&
          Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB) > 25;
        if (!isArtwork) continue;

        rData[i] = r;
        rData[i + 1] = g * 0.3;
        rData[i + 2] = b * 0.3;
        rData[i + 3] = a * 0.6;

        bData[i] = r * 0.3;
        bData[i + 1] = g * 0.4;
        bData[i + 2] = b;
        bData[i + 3] = a * 0.6;
      }
      red.ctx.putImageData(redImg, 0, 0);
      blue.ctx.putImageData(blueImg, 0, 0);

      const o = offsetPx * unitScale;
      withRawContext(ctx, () => {
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = 0.85;
        ctx.drawImage(red.canvas, o * 0.9, -o * 0.6);
        ctx.drawImage(blue.canvas, -o * 0.7, o * 0.8);
      });
    }
  }

  if (intensity > 0) {
    const specks = getCachedTexture(
      "riso-specks",
      `${width}x${height}@${unitScale}:${intensity}`,
      () => buildSpeckLayer(width, height, unitScale, intensity),
    );
    if (specks) {
      withRawContext(ctx, () => {
        ctx.drawImage(specks, 0, 0);
      });
    }
  }
}

function buildSpeckLayer(
  width: number,
  height: number,
  unitScale: number,
  intensity: number,
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Speck count follows the CSS-pixel area so density is resolution independent
  const cssArea = (width / unitScale) * (height / unitScale);
  const count = Math.floor(cssArea * 0.02 * intensity);
  const alpha = Math.min(180, 255 * intensity * 0.5) / 255;

  const path = new Path2D();
  for (let i = 0; i < count; i++) {
    const x = getIndexedNoise(i * 3) * width;
    const y = getIndexedNoise(i * 3 + 1) * height;
    const r = ((0.5 + getIndexedNoise(i * 3 + 2) * 1.5) / 2) * unitScale;
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fillStyle = `rgba(20, 20, 20, ${alpha.toFixed(3)})`;
  ctx.fill(path);
  return canvas;
}
