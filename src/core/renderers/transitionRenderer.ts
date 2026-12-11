import type { TransitionType } from "../../types/swarm";
import { type Surface, withRawContext } from "./surface";

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * Composite `prev` → `next` onto `target` at the given progress (0–1).
 * All three canvases must share the same physical size.
 */
export function renderTransition(
  target: Surface,
  prev: HTMLCanvasElement,
  next: HTMLCanvasElement,
  progress: number,
  type: TransitionType,
  backdropColor = "#111827",
): void {
  const { ctx, width, height } = target;
  const t = Math.max(0, Math.min(1, progress));

  withRawContext(ctx, () => {
    if (type === "none" || t >= 1.0) {
      ctx.drawImage(next, 0, 0);
      return;
    }

    const e = easeInOutCubic(t);

    switch (type) {
      case "fade": {
        ctx.drawImage(next, 0, 0);
        ctx.globalAlpha = 1 - e;
        ctx.drawImage(prev, 0, 0);
        break;
      }

      case "slide": {
        const offsetX = width * e;
        ctx.drawImage(prev, -offsetX, 0);
        ctx.drawImage(next, width - offsetX, 0);
        break;
      }

      case "zoom": {
        ctx.drawImage(next, 0, 0);
        const s = 1 + e * 0.35;
        ctx.globalAlpha = 1 - e;
        ctx.translate(width / 2, height / 2);
        ctx.scale(s, s);
        ctx.drawImage(prev, -width / 2, -height / 2);
        break;
      }

      case "wipe": {
        ctx.drawImage(prev, 0, 0);
        const maxRadius = Math.hypot(width / 2, height / 2);
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, maxRadius * e, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(next, 0, 0);
        break;
      }

      case "swipeHorizontal": {
        ctx.drawImage(prev, 0, 0);
        ctx.beginPath();
        ctx.rect(0, 0, width * e, height);
        ctx.clip();
        ctx.drawImage(next, 0, 0);
        break;
      }

      case "swipeVertical": {
        ctx.drawImage(prev, 0, 0);
        ctx.beginPath();
        ctx.rect(0, 0, width, height * e);
        ctx.clip();
        ctx.drawImage(next, 0, 0);
        break;
      }

      case "cubeHorizontal": {
        ctx.fillStyle = backdropColor;
        ctx.fillRect(0, 0, width, height);
        const angle = e * (Math.PI / 2);
        const wOld = width * Math.cos(angle);
        const wNew = width * Math.sin(angle);
        ctx.drawImage(prev, 0, 0, width, height, 0, 0, wOld, height);
        ctx.fillStyle = `rgba(0,0,0,${e * 0.6})`;
        ctx.fillRect(0, 0, wOld, height);
        ctx.drawImage(next, 0, 0, width, height, wOld, 0, wNew, height);
        ctx.fillStyle = `rgba(0,0,0,${(1 - e) * 0.6})`;
        ctx.fillRect(wOld, 0, wNew, height);
        break;
      }

      case "cubeVertical": {
        ctx.fillStyle = backdropColor;
        ctx.fillRect(0, 0, width, height);
        const angle = e * (Math.PI / 2);
        const hOld = height * Math.cos(angle);
        const hNew = height * Math.sin(angle);
        ctx.drawImage(prev, 0, 0, width, height, 0, 0, width, hOld);
        ctx.fillStyle = `rgba(0,0,0,${e * 0.6})`;
        ctx.fillRect(0, 0, width, hOld);
        ctx.drawImage(next, 0, 0, width, height, 0, hOld, width, hNew);
        ctx.fillStyle = `rgba(0,0,0,${(1 - e) * 0.6})`;
        ctx.fillRect(0, hOld, width, hNew);
        break;
      }

      default:
        ctx.drawImage(next, 0, 0);
        break;
    }
  });
}
