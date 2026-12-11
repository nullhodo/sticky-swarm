import type p5 from "p5";

/**
 * Raw 2D canvas behind a p5 instance or p5.Graphics.
 * width/height are PHYSICAL pixels (CSS size × pixelDensity). Effects work in
 * physical pixels with an identity transform so they are correct on HiDPI screens.
 */
export interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
}

export function getSurface(target: p5 | p5.Graphics): Surface | null {
  const raw = target as unknown as {
    drawingContext?: CanvasRenderingContext2D;
    canvas?: HTMLCanvasElement;
    elt?: HTMLCanvasElement;
  };
  const ctx = raw.drawingContext;
  const canvas = ctx?.canvas ?? raw.canvas ?? raw.elt;
  if (!ctx || !canvas || typeof ctx.getImageData !== "function")
    return null;
  return { canvas, ctx, width: canvas.width, height: canvas.height };
}

/** Run `fn` with the context reset to identity transform and default compositing. */
export function withRawContext(
  ctx: CanvasRenderingContext2D,
  fn: () => void,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  try {
    fn();
  } finally {
    ctx.restore();
  }
}

export interface ScratchCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const scratchPool = new Map<string, ScratchCanvas>();

/**
 * Reusable offscreen canvas per `key`, resized on demand (contents are not cleared).
 * Avoids allocating new full-screen canvases every frame.
 */
export function getScratchCanvas(
  key: string,
  width: number,
  height: number,
  willReadFrequently = false,
): ScratchCanvas | null {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  let entry = scratchPool.get(key);
  if (!entry) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently });
    if (!ctx) return null;
    entry = { canvas, ctx };
    scratchPool.set(key, entry);
  }
  if (entry.canvas.width !== w || entry.canvas.height !== h) {
    entry.canvas.width = w;
    entry.canvas.height = h;
  }
  return entry;
}

/**
 * Cache for static textures that only depend on size + parameters.
 * Holds one entry per name; rebuilt when the signature changes.
 */
const textureCache = new Map<
  string,
  { signature: string; canvas: HTMLCanvasElement }
>();

export function getCachedTexture(
  name: string,
  signature: string,
  build: () => HTMLCanvasElement | null,
): HTMLCanvasElement | null {
  const hit = textureCache.get(name);
  if (hit && hit.signature === signature) return hit.canvas;
  const canvas = build();
  if (canvas) textureCache.set(name, { signature, canvas });
  return canvas;
}
