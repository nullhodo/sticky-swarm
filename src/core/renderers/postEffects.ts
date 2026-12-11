import type p5 from "p5";
import type { SwarmParameters } from "../../types/swarm";
import { parseHexColor } from "../../utils/colorUtils";
import { renderCmykPrintOverlay } from "./cmykRenderer";
import { renderDitheringOverlay } from "./ditheringRenderer";
import { renderGrainOverlay } from "./grainOverlay";
import { renderHalftoneScreenOverlay } from "./halftoneRenderer";
import { renderInkBleedOverlay } from "./inkBleedRenderer";
import { renderPaperTextureOverlay } from "./paperTextureRenderer";
import { renderPeripheralBlurOverlay } from "./peripheralBlurRenderer";
import { renderRisoPrintOverlay } from "./risoRenderer";
import { getSurface } from "./surface";
import { renderVignetteOverlay } from "./vignetteRenderer";

export function hasActivePostEffects(params: SwarmParameters): boolean {
  return (
    params.showGrain ||
    params.showRiso ||
    params.showCmyk ||
    params.showHalftone ||
    params.showDithering ||
    params.showInkBleed ||
    params.showPaperTexture ||
    params.showPeripheralBlur ||
    params.showVignette
  );
}

/**
 * Apply all enabled post effects to a rendered frame, in p5-react-template's order.
 * @param unitScale physical pixels per screen CSS pixel (pixelDensity on screen,
 *   exportScale × pixelDensity for high-res exports). Size parameters are scaled by it.
 */
export function applyPostEffects(
  target: p5 | p5.Graphics,
  params: SwarmParameters,
  unitScale: number,
): void {
  if (!hasActivePostEffects(params)) return;
  const surface = getSurface(target);
  if (!surface) return;

  const background = parseHexColor(params.backgroundColor) ?? [0, 0, 0];

  if (params.showGrain) {
    renderGrainOverlay(surface, unitScale, params.grainIntensity);
  }
  if (params.showRiso) {
    renderRisoPrintOverlay(
      surface,
      unitScale,
      params.risoOffsetPx,
      params.risoIntensity,
      background,
    );
  }
  if (params.showCmyk) {
    renderCmykPrintOverlay(
      surface,
      params.cmykOffsetFactor,
      params.cmykIntensity,
      background,
    );
  }
  if (params.showHalftone) {
    renderHalftoneScreenOverlay(
      surface,
      unitScale,
      params.halftoneSize,
      params.halftoneAngle,
    );
  }
  if (params.showDithering) {
    renderDitheringOverlay(
      surface,
      unitScale,
      params.ditheringScale,
      params.ditheringLevels,
    );
  }
  if (params.showInkBleed) {
    renderInkBleedOverlay(
      surface,
      unitScale,
      params.inkBleedAmount,
      params.inkBleedRoughness,
    );
  }
  if (params.showPaperTexture) {
    renderPaperTextureOverlay(
      surface,
      unitScale,
      params.paperRoughness,
      params.paperColorDensity,
    );
  }
  if (params.showPeripheralBlur) {
    renderPeripheralBlurOverlay(
      surface,
      unitScale,
      params.peripheralBlurAmount,
      params.peripheralBlurRadius,
    );
  }
  if (params.showVignette) {
    renderVignetteOverlay(
      surface,
      params.vignetteIntensity,
      params.vignetteRadius,
    );
  }
}
