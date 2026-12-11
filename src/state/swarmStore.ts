import { type PrimitiveAtom, atom } from "jotai";
import {
  DEFAULT_RANDOM_TARGETS,
  DEFAULT_SWARM_PARAMETERS,
} from "../constants/palettes";
import type { RandomTargets, SwarmParameters } from "../types/swarm";

export interface RecordingState {
  isRecording: boolean;
  elapsedSeconds: number;
  isLoopMode?: boolean;
  currentLoop?: number;
  totalLoops?: number;
  loopIntervalMs?: number;
}

export const swarmParamsAtom: PrimitiveAtom<SwarmParameters> = atom(
  DEFAULT_SWARM_PARAMETERS,
);

export const historyStackAtom: PrimitiveAtom<SwarmParameters[]> = atom([
  DEFAULT_SWARM_PARAMETERS,
]);

export const historyPointerAtom: PrimitiveAtom<number> = atom(0);

export const isPanelOpenAtom: PrimitiveAtom<boolean> = atom(true);

export const recordingStateAtom: PrimitiveAtom<RecordingState> =
  atom<RecordingState>({
    isRecording: false,
    elapsedSeconds: 0,
  });

// Randomizer
export const randomTargetsAtom: PrimitiveAtom<RandomTargets> = atom(
  DEFAULT_RANDOM_TARGETS,
);
export const isRandomTargetsDrawerOpenAtom: PrimitiveAtom<boolean> =
  atom(false);

// Auto randomize
export const autoRandomIntervalMsAtom: PrimitiveAtom<number> = atom(5000);
export const isAutoRandomActiveAtom: PrimitiveAtom<boolean> = atom(false);

// N-loop recording
export const targetLoopsCountAtom: PrimitiveAtom<number> = atom(5);
export const isLoopRecordingActiveAtom: PrimitiveAtom<boolean> =
  atom(false);
