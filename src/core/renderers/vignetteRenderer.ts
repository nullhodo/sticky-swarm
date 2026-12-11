import { type Surface, withRawContext } from "./surface";

/**
 * Vignette: radial darkening toward the edges and corners.
 */
export function renderVignetteOverlay(
  surface: Surface,
  intensity: number,
  radius: number,
): void {
  if (intensity <= 0.001 || radius <= 0) return;

  const { width, height } = surface;
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(cx, cy);
  const clampedRadius = Math.max(0.05, Math.min(0.95, radius));
  const innerR = maxR * clampedRadius * 0.7;
  const a = Math.max(0, Math.min(1.0, intensity));

  withRawContext(surface.ctx, () => {
    const ctx = surface.ctx;
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, maxR);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.5, `rgba(0, 0, 0, ${(a * 0.28).toFixed(3)})`);
    grad.addColorStop(1, `rgba(0, 0, 0, ${a.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  });
}
