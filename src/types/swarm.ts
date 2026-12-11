import type Matter from "matter-js";

export type ArmPattern =
  | "one_right"
  | "left_right"
  | "right_top"
  | "right_two"
  | "three_120"
  | "four_90"
  | "six_60"
  | "two_random_cardinal";

export type TargetRule =
  | "any"
  | "body_body"
  | "arm_arm"
  | "arm_tip_any_angle"
  | "arm_body";

export type InteractionMode = "attract" | "repel";

export type TransitionType =
  | "none"
  | "fade"
  | "slide"
  | "zoom"
  | "wipe"
  | "swipeHorizontal"
  | "swipeVertical"
  | "cubeHorizontal"
  | "cubeVertical";

export interface ColorPalette {
  title: string;
  colors: string[];
}

export interface SwarmParameters {
  // System
  agentCount: number;
  movementSpeed: number;
  rotationSpeed: number;
  spawnNewAgents: boolean;
  maintainPopulation: boolean;
  spawnRate: number;
  fpsSafetyLimit: number;
  debugMode: boolean;
  debugVectors: boolean;

  // Interaction
  interactionEnable: boolean;
  interactionMode: InteractionMode;
  interactionForce: number;

  // Agent Settings
  baseRadius: number;
  armLength: number;
  armThickness: number;
  armPattern: ArmPattern;

  // Connection Rules
  targetRule: TargetRule;
  stiffness: number;
  showConstraints: boolean;
  preventBodyOverlap: boolean;

  // Disconnection (Breakage by Age)
  disconnectionEnable: boolean;
  disconnectionMinAge: number;
  disconnectionChance: number;

  // Experimental
  compoundOnAlign: boolean;

  // Colors & Palette & Visuals
  paletteIndex: number;
  backgroundColor: string;
  availableObjectColors: string[];
  uniformColor: boolean;
  uniformColorHex?: string;
  darkerArmColor: boolean;
  shadowEnable: boolean;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowOpacity: number;

  // Transition (played when the simulation is reset)
  transitionType: TransitionType;
  transitionDurationMs: number;

  // Post Effects (size-like values are in screen CSS px)
  showGrain: boolean;
  grainIntensity: number;
  showVignette: boolean;
  vignetteIntensity: number;
  vignetteRadius: number;
  showPeripheralBlur: boolean;
  peripheralBlurAmount: number;
  peripheralBlurRadius: number;
  showHalftone: boolean;
  halftoneSize: number;
  halftoneAngle: number;
  showDithering: boolean;
  ditheringScale: number;
  ditheringLevels: number;
  showCmyk: boolean;
  cmykOffsetFactor: number;
  cmykIntensity: number;
  showRiso: boolean;
  risoOffsetPx: number;
  risoIntensity: number;
  showInkBleed: boolean;
  inkBleedAmount: number;
  inkBleedRoughness: number;
  showPaperTexture: boolean;
  paperRoughness: number;
  paperColorDensity: number;

  // Export
  exportScaleMultiplier: number;
}

/** Which parameter groups the randomizer is allowed to change. */
export interface RandomTargets {
  agentCount: boolean;
  motion: boolean;
  agentShape: boolean;
  armPattern: boolean;
  targetRule: boolean;
  stiffness: boolean;
  compoundOnAlign: boolean;
  population: boolean;
  palette: boolean;
  paletteShuffle: boolean;
  colorMode: boolean;
  transitionType: boolean;
  grain: boolean;
  vignette: boolean;
  peripheralBlur: boolean;
  halftone: boolean;
  dithering: boolean;
  cmyk: boolean;
  riso: boolean;
  inkBleed: boolean;
  paperTexture: boolean;
}

export interface RenderPart {
  type: "circle" | "rect";
  localX: number;
  localY: number;
  localAngle: number;
  radius?: number;
  width?: number;
  height?: number;
  color: string;
}

export interface SwarmAgent {
  id: string;
  physicsBody: Matter.Body;
  renderParts: RenderPart[];
  noiseOffsetX: number;
  noiseOffsetY: number;
  noiseOffsetTorque: number;
  lastAppliedForce: { x: number; y: number };
}

export interface ActiveConstraintWrapper {
  constraint: Matter.Constraint;
  pairId: string;
  agentAId: string;
  agentBId: string;
  originalLength: number;
  targetDistance: number;
  alignProgress: number;
  initialLocalAngleToB: number;
  targetLocalAngleToB: number;
  currentLocalAngleToB: number;
  initialAngleDiff: number;
  targetAngleDiff: number;
  currentAngleDiff: number;
  ageSeconds: number;
}
