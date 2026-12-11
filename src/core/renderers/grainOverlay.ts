import { getIndexedNoise } from "../../utils/noiseUtils";
import { type Surface, getCachedTexture, withRawContext } from "./surface";

/**
 * Film grain: a static monochrome noise texture blended with "overlay".
 * The noise is generated at CSS-pixel resolution so grain size stays the same
 * on HiDPI screens and in scaled exports.
 */
export function renderGrainOverlay(
  surface: Surface,
  unitScale: number,
  intensity: number,
): void {
  if (intensity <= 0.001) return;

  const w = Math.max(1, Math.ceil(surface.width / unitScale));
  const h = Math.max(1, Math.ceil(surface.height / unitScale));

  const noiseCanvas = getCachedTexture("grain", `${w}x${h}`, () => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const imageData = ctx.createImageData(w, h);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = Math.floor(getIndexedNoise(i / 4, 9999) * 255);
      data[i] = noise;
      data[i + 1] = noise;
      data[i + 2] = noise;
      data[i + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  });
  if (!noiseCanvas) return;

  withRawContext(surface.ctx, () => {
    const ctx = surface.ctx;
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = Math.min(0.6, intensity);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(noiseCanvas, 0, 0, w * unitScale, h * unitScale);
  });
}
