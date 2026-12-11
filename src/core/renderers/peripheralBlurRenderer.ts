import { type Surface, getScratchCanvas, withRawContext } from "./surface";

/**
 * Peripheral blur: keeps the center sharp and blurs toward the edges.
 * `blurAmount` is in CSS px; `clearRadius` (0–1) is the sharp central area.
 */
export function renderPeripheralBlurOverlay(
  surface: Surface,
  unitScale: number,
  blurAmount: number,
  clearRadius: number,
): void {
  if (blurAmount <= 0.5 || clearRadius >= 0.98) return;

  const { width, height } = surface;
  const scratch = getScratchCanvas("peripheralBlur", width, height);
  if (!scratch) return;
  const blurCtx = scratch.ctx;

  const blurPx = Math.max(1, Math.round(blurAmount * unitScale));
  const overshoot = blurPx * 2;

  // 1. Blurred copy (drawn slightly oversized to avoid transparent edges)
  blurCtx.save();
  blurCtx.clearRect(0, 0, width, height);
  blurCtx.filter = `blur(${blurPx}px)`;
  blurCtx.drawImage(
    surface.canvas,
    -overshoot,
    -overshoot,
    width + overshoot * 2,
    height + overshoot * 2,
  );
  blurCtx.restore();

  // 2. Radial mask: transparent in the center, opaque at the edges
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(cx, cy);
  const clamped = Math.max(0.05, Math.min(0.95, clearRadius));
  const innerR = maxR * clamped * 0.7;

  blurCtx.save();
  blurCtx.globalCompositeOperation = "destination-in";
  const mask = blurCtx.createRadialGradient(cx, cy, innerR, cx, cy, maxR);
  mask.addColorStop(0, "rgba(0, 0, 0, 0)");
  mask.addColorStop(0.5, "rgba(0, 0, 0, 0.45)");
  mask.addColorStop(1, "rgba(0, 0, 0, 1)");
  blurCtx.fillStyle = mask;
  blurCtx.fillRect(0, 0, width, height);
  blurCtx.restore();

  // 3. Composite the masked blur over the original
  withRawContext(surface.ctx, () => {
    surface.ctx.drawImage(scratch.canvas, 0, 0);
  });
}
