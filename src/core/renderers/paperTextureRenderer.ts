import { getStaticNoise } from "../../utils/noiseUtils";
import { type Surface, getCachedTexture, withRawContext } from "./surface";

/**
 * Paper texture: a static fiber/bump texture multiplied over the image.
 * The texture is generated at CSS-pixel resolution and cached.
 */
export function renderPaperTextureOverlay(
  surface: Surface,
  unitScale: number,
  roughness: number,
  density: number,
): void {
  if (roughness <= 0 && density <= 0) return;

  const w = Math.max(1, Math.ceil(surface.width / unitScale));
  const h = Math.max(1, Math.ceil(surface.height / unitScale));

  const texture = getCachedTexture(
    "paper",
    `${w}x${h}:${roughness}:${density}`,
    () => buildPaperTexture(w, h, roughness, density),
  );
  if (!texture) return;

  withRawContext(surface.ctx, () => {
    const ctx = surface.ctx;
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = Math.min(
      0.95,
      (180 + Math.floor(density * 75)) / 255,
    );
    ctx.drawImage(texture, 0, 0, w * unitScale, h * unitScale);
  });
}

function buildPaperTexture(
  w: number,
  h: number,
  roughness: number,
  density: number,
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const pixels = img.data;
  const fiberAlpha = Math.floor(Math.min(180, 255 * roughness * 0.4));
  const bumpAlpha = Math.floor(Math.min(140, 255 * density * 0.5));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const n =
        Math.sin(x * 0.05 + y * 0.02) * Math.cos(x * 0.02 - y * 0.05);
      const v = getStaticNoise(x, y) * fiberAlpha + n * bumpAlpha;
      pixels[idx] = 245 - v * 0.7;
      pixels[idx + 1] = 242 - v * 0.7;
      pixels[idx + 2] = 235 - v * 0.6;
      pixels[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
