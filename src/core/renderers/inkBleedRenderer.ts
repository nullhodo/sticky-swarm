import { getStaticNoise } from "../../utils/noiseUtils";
import { type Surface, getScratchCanvas, withRawContext } from "./surface";

/**
 * Ink bleed: a blurred copy of the image multiplied in 8 slightly jittered
 * directions, so edges look like ink soaking into paper.
 * `bleedAmount` is in CSS px.
 */
export function renderInkBleedOverlay(
  surface: Surface,
  unitScale: number,
  bleedAmount: number,
  roughness: number,
): void {
  if (bleedAmount <= 0) return;

  const { width, height, ctx } = surface;
  const scratch = getScratchCanvas("inkBleed", width, height);
  if (!scratch) return;

  const blurPx = Math.max(1, bleedAmount * 0.8 * unitScale);
  scratch.ctx.save();
  scratch.ctx.clearRect(0, 0, width, height);
  scratch.ctx.filter = `blur(${blurPx}px)`;
  scratch.ctx.drawImage(surface.canvas, 0, 0);
  scratch.ctx.restore();

  const steps = 8;
  const radius = Math.max(1, bleedAmount * 1.2) * unitScale;
  const seed = Math.floor(roughness * 100);

  withRawContext(ctx, () => {
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = Math.min(0.75, 0.25 + roughness * 0.5);
    for (let i = 0; i < steps; i++) {
      const angle = (i * Math.PI * 2) / steps;
      const dist = radius * (0.4 + getStaticNoise(i * 10, seed) * 0.8);
      ctx.drawImage(
        scratch.canvas,
        Math.cos(angle) * dist,
        Math.sin(angle) * dist,
      );
    }
  });
}
