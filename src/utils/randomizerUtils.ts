import { PREDEFINED_PALETTES } from "../constants/palettes";
import type {
  ArmPattern,
  RandomTargets,
  SwarmParameters,
  TargetRule,
  TransitionType,
} from "../types/swarm";

const ARM_PATTERNS: ArmPattern[] = [
  "one_right",
  "left_right",
  "right_top",
  "right_two",
  "three_120",
  "four_90",
  "six_60",
  "two_random_cardinal",
];

const TARGET_RULES: TargetRule[] = [
  "any",
  "body_body",
  "arm_arm",
  "arm_tip_any_angle",
  "arm_body",
];

const TRANSITIONS: TransitionType[] = [
  "none",
  "fade",
  "slide",
  "zoom",
  "wipe",
  "swipeHorizontal",
  "swipeVertical",
  "cubeHorizontal",
  "cubeVertical",
];

/** Targets that only affect post-processing; changing them alone needs no simulation reset. */
const VISUAL_ONLY_TARGETS: (keyof RandomTargets)[] = [
  "transitionType",
  "grain",
  "vignette",
  "peripheralBlur",
  "halftone",
  "dithering",
  "cmyk",
  "riso",
  "inkBleed",
  "paperTexture",
];

const randRange = (min: number, max: number) =>
  min + Math.random() * (max - min);
const randInt = (min: number, max: number) =>
  Math.floor(randRange(min, max + 1));
const randChoice = <T>(arr: readonly T[]): T =>
  arr[Math.floor(Math.random() * arr.length)];
const round = (v: number, digits: number) => Number(v.toFixed(digits));
const coin = (pTrue = 0.5) => Math.random() < pTrue;

/**
 * Build randomized parameters, changing only the groups enabled in `targets`.
 * `needsRestart` is true when a simulation-affecting group was changed.
 */
export function buildRandomizedParameters(
  prev: SwarmParameters,
  targets: RandomTargets,
): { nextParams: SwarmParameters; needsRestart: boolean } {
  const next: SwarmParameters = { ...prev };

  if (targets.agentCount) {
    next.agentCount = randInt(20, 119);
  }
  if (targets.motion) {
    next.movementSpeed = round(randRange(0.5, 3.0), 1);
    next.rotationSpeed = round(randRange(0, 1.0), 2);
  }
  if (targets.agentShape) {
    next.baseRadius = randInt(10, 34);
    next.armLength = randInt(15, 54);
    next.armThickness = randInt(3, 12);
  }
  if (targets.armPattern) {
    next.armPattern = randChoice(ARM_PATTERNS);
  }
  if (targets.targetRule) {
    next.targetRule = randChoice(TARGET_RULES);
  }
  if (targets.stiffness) {
    next.stiffness = round(randRange(0.05, 0.5), 2);
  }
  if (targets.compoundOnAlign) {
    next.compoundOnAlign = coin(0.7);
  }
  if (targets.population) {
    next.spawnNewAgents = coin();
    next.maintainPopulation = coin();
  }

  // Palette: pick a palette and/or re-pick background & agent colors within it
  if (targets.palette || targets.paletteShuffle) {
    if (targets.palette) {
      next.paletteIndex = randInt(0, PREDEFINED_PALETTES.length - 1);
    }
    const palette =
      PREDEFINED_PALETTES[next.paletteIndex] ?? PREDEFINED_PALETTES[0];
    const bg = targets.paletteShuffle
      ? randChoice(palette.colors)
      : palette.colors[0];
    const rest = palette.colors.filter(
      (c) => c.toUpperCase() !== bg.toUpperCase(),
    );
    next.backgroundColor = bg;
    next.availableObjectColors =
      rest.length > 0 ? rest : ["#FFFFFF", "#000000"];
    next.uniformColorHex = randChoice(next.availableObjectColors);
  }
  if (targets.colorMode) {
    next.uniformColor = coin();
    next.darkerArmColor = coin();
  }

  if (targets.transitionType) {
    next.transitionType = randChoice(TRANSITIONS);
  }

  // Effect ranges follow p5-react-template's randomizer
  if (targets.grain) {
    next.showGrain = coin();
    next.grainIntensity = round(randRange(0.05, 0.35), 2);
  }
  if (targets.vignette) {
    next.showVignette = coin();
    next.vignetteIntensity = round(randRange(0.2, 0.75), 2);
    next.vignetteRadius = round(randRange(0.3, 0.7), 2);
  }
  if (targets.peripheralBlur) {
    next.showPeripheralBlur = coin();
    next.peripheralBlurAmount = randInt(3, 13);
    next.peripheralBlurRadius = round(randRange(0.2, 0.6), 2);
  }
  if (targets.halftone) {
    next.showHalftone = coin();
    next.halftoneSize = randInt(3, 11);
    next.halftoneAngle = randInt(0, 89);
  }
  if (targets.dithering) {
    next.showDithering = coin();
    next.ditheringScale = randInt(1, 3);
    next.ditheringLevels = randInt(2, 5);
  }
  if (targets.cmyk) {
    next.showCmyk = coin();
    next.cmykOffsetFactor = round(randRange(0.1, 1.0), 2);
    next.cmykIntensity = round(randRange(0.4, 0.9), 2);
  }
  if (targets.riso) {
    next.showRiso = coin();
    next.risoOffsetPx = randInt(1, 7);
    next.risoIntensity = round(randRange(0.1, 0.6), 2);
  }
  if (targets.inkBleed) {
    next.showInkBleed = coin();
    next.inkBleedAmount = randInt(1, 5);
    next.inkBleedRoughness = round(randRange(0.2, 0.8), 2);
  }
  if (targets.paperTexture) {
    next.showPaperTexture = coin();
    next.paperRoughness = round(randRange(0.1, 0.5), 2);
    next.paperColorDensity = round(randRange(0.05, 0.3), 2);
  }

  const needsRestart = (
    Object.keys(targets) as (keyof RandomTargets)[]
  ).some((k) => targets[k] && !VISUAL_ONLY_TARGETS.includes(k));

  return { nextParams: next, needsRestart };
}
