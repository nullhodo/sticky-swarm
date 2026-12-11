import { type Surface, getScratchCanvas, withRawContext } from "./surface";

/**
 * Halftone screen: re-draws the image as a rotated grid of dots on white paper.
 * Each dot takes the sampled color, sized by its darkness.
 * `dotSize` is the grid pitch in CSS px.
 */
export function renderHalftoneScreenOverlay(
  surface: Surface,
  unitScale: number,
  dotSize: number,
  angleDeg: number,
): void {
  if (dotSize <= 1) return;

  const { width, height, ctx } = surface;

  // Sample colors from a CSS-resolution copy: one sample per dot is enough,
  // and reading back the full HiDPI canvas every frame is the main cost.
  const sw = Math.max(1, Math.ceil(width / unitScale));
  const sh = Math.max(1, Math.ceil(height / unitScale));
  const sample = getScratchCanvas("halftone-sample", sw, sh, true);
  if (!sample) return;
  sample.ctx.clearRect(0, 0, sw, sh);
  sample.ctx.drawImage(surface.canvas, 0, 0, sw, sh);
  const pixels = sample.ctx.getImageData(0, 0, sw, sh).data;

  const step = Math.max(3, dotSize) * unitScale;
  const maxR = step * 0.75;
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const halfDiag = Math.hypot(width, height) / 2;
  const centerX = width / 2;
  const centerY = height / 2;

  // Group dots by color so each color is filled once
  const paths = new Map<number, Path2D>();

  for (let gy = -halfDiag; gy <= halfDiag; gy += step) {
    for (let gx = -halfDiag; gx <= halfDiag; gx += step) {
      const cx = gx * cosA - gy * sinA + centerX;
      const cy = gx * sinA + gy * cosA + centerY;
      if (
        cx < -maxR ||
        cx > width + maxR ||
        cy < -maxR ||
        cy > height + maxR
      ) {
        continue;
      }

      const px = Math.floor(Math.max(0, Math.min(sw - 1, cx / unitScale)));
      const py = Math.floor(Math.max(0, Math.min(sh - 1, cy / unitScale)));
      const idx = (py * sw + px) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const darkness = 1.0 - (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      if (darkness <= 0.03) continue;

      const radius = maxR * Math.sqrt(darkness);
      const key = (r << 16) | (g << 8) | b;
      let path = paths.get(key);
      if (!path) {
        path = new Path2D();
        paths.set(key, path);
      }
      path.moveTo(cx + radius, cy);
      path.arc(cx, cy, radius, 0, Math.PI * 2);
    }
  }

  withRawContext(ctx, () => {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    for (const [key, path] of paths) {
      ctx.fillStyle = `rgb(${(key >> 16) & 255}, ${(key >> 8) & 255}, ${key & 255})`;
      ctx.fill(path);
    }
  });
}
