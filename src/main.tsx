import { useAtom } from "jotai";
import p5 from "p5";
import p5Svg from "p5.js-svg";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import { ControlPanel } from "./components/ControlPanel";
import { RecordingOverlay } from "./components/RecordingOverlay";
import { PREDEFINED_PALETTES } from "./constants/palettes";
import {
  exportHighResolutionImage,
  exportJsoncFile,
  exportSvgVector,
  parseJsoncContent,
} from "./core/exporter";
import { VideoRecorderManager } from "./core/recorder";
import {
  applyPostEffects,
  hasActivePostEffects,
} from "./core/renderers/postEffects";
import { getSurface } from "./core/renderers/surface";
import { renderTransition } from "./core/renderers/transitionRenderer";
import {
  LOGICAL_SPACE_HEIGHT,
  LOGICAL_SPACE_WIDTH,
  SwarmEngine,
} from "./core/swarmEngine";
import { renderSwarmHud, renderSwarmScene } from "./core/swarmRenderer";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import "./index.css";
import {
  autoRandomIntervalMsAtom,
  historyPointerAtom,
  historyStackAtom,
  isAutoRandomActiveAtom,
  isLoopRecordingActiveAtom,
  isPanelOpenAtom,
  randomTargetsAtom,
  recordingStateAtom,
  swarmParamsAtom,
  targetLoopsCountAtom,
} from "./state/swarmStore";
import type { SwarmParameters } from "./types/swarm";
import { generateGradientTheme, shuffled } from "./utils/colorUtils";
import { getFormattedDate } from "./utils/date";
import { buildRandomizedParameters } from "./utils/randomizerUtils";

// Initialize p5 SVG plugin
p5Svg(p5);

// Set [DEV] title prefix in local development mode
if (import.meta.env.DEV && !document.title.startsWith("[DEV]")) {
  document.title = `[DEV] ${document.title}`;
}

const App: React.FC = () => {
  const [params, setParams] = useAtom(swarmParamsAtom);
  const [, setRecordingState] = useAtom(recordingStateAtom);
  const [, setIsPanelOpen] = useAtom(isPanelOpenAtom);
  const [historyStack, setHistoryStack] = useAtom(historyStackAtom);
  const [historyPointer, setHistoryPointer] = useAtom(historyPointerAtom);
  const [randomTargets, setRandomTargets] = useAtom(randomTargetsAtom);
  const [isAutoRandomActive, setIsAutoRandomActive] = useAtom(
    isAutoRandomActiveAtom,
  );
  const [autoRandomIntervalMs] = useAtom(autoRandomIntervalMsAtom);
  const [, setIsLoopRecordingActive] = useAtom(isLoopRecordingActiveAtom);
  const [targetLoops] = useAtom(targetLoopsCountAtom);

  const p5ContainerRef = useRef<HTMLDivElement>(null);
  const p5InstanceRef = useRef<p5 | null>(null);
  const engineRef = useRef<SwarmEngine | null>(null);
  const recorderRef = useRef<VideoRecorderManager | null>(null);

  const paramsRef = useRef<SwarmParameters>(params);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRestoringHistoryRef = useRef(false);
  const randomTargetsRef = useRef(randomTargets);
  const autoRandomIntervalMsRef = useRef(autoRandomIntervalMs);
  const targetLoopsRef = useRef(targetLoops);
  // Set when the simulation is reset; the draw loop then starts a transition
  const transitionRequestRef = useRef(false);
  // Outgoing simulation, kept stepping while the transition fades it out
  const prevEngineRef = useRef<SwarmEngine | null>(null);
  // Set while a reset must swap scenes instantly (start of a loop recording)
  const skipTransitionRef = useRef(false);

  // N-loop recording timers
  const isLoopRecordingRef = useRef(false);
  const loopTimersRef = useRef<{
    timeouts: ReturnType<typeof setTimeout>[];
    intervalId?: ReturnType<typeof setInterval>;
  }>({ timeouts: [] });

  // Viewport Zoom & Pan State
  const zoomLevelRef = useRef(1.0);
  const panOffsetRef = useRef({ x: 0, y: 0 });
  const [zoomDisplay, setZoomDisplay] = useState(1.0);

  const handleResetZoom = useCallback(() => {
    zoomLevelRef.current = 1.0;
    panOffsetRef.current = { x: 0, y: 0 };
    setZoomDisplay(1.0);
  }, []);

  const handleZoomIn = useCallback(() => {
    zoomLevelRef.current = Math.min(5.0, zoomLevelRef.current * 1.2);
    setZoomDisplay(zoomLevelRef.current);
  }, []);

  const handleZoomOut = useCallback(() => {
    zoomLevelRef.current = Math.max(0.2, zoomLevelRef.current / 1.2);
    setZoomDisplay(zoomLevelRef.current);
  }, []);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    randomTargetsRef.current = randomTargets;
  }, [randomTargets]);

  useEffect(() => {
    autoRandomIntervalMsRef.current = autoRandomIntervalMs;
  }, [autoRandomIntervalMs]);

  useEffect(() => {
    targetLoopsRef.current = targetLoops;
  }, [targetLoops]);

  // Push new state to history stack
  const pushStateToHistory = useCallback(
    (newParams: SwarmParameters) => {
      if (isRestoringHistoryRef.current) return;
      setHistoryStack((prev) => {
        const sliced = prev.slice(0, historyPointer + 1);
        return [...sliced, JSON.parse(JSON.stringify(newParams))];
      });
      setHistoryPointer((prev) => prev + 1);
    },
    [historyPointer, setHistoryStack, setHistoryPointer],
  );

  const handleRestart = useCallback(() => {
    const current = engineRef.current;
    if (!current) return;
    const params = paramsRef.current;
    const wantsTransition =
      !skipTransitionRef.current &&
      params.transitionType !== "none" &&
      params.transitionDurationMs > 0;

    if (!wantsTransition) {
      current.reset(params);
      prevEngineRef.current = null;
      transitionRequestRef.current = false;
      return;
    }

    // Build the next scene in a fresh engine so the current one keeps moving
    // underneath the transition instead of freezing as a still frame
    const next = new SwarmEngine(params);
    next.setNoiseFunction(current.noiseFunction);
    next.reset(params);
    prevEngineRef.current = current;
    engineRef.current = next;
    transitionRequestRef.current = true;
  }, []);

  const handleParamChange = useCallback(
    (
      key: keyof SwarmParameters,
      val: SwarmParameters[keyof SwarmParameters],
    ) => {
      const updated: SwarmParameters = {
        ...paramsRef.current,
        [key]: val,
      };

      // If palette changed, ensure available colors and background match
      if (key === "paletteIndex") {
        const pal = PREDEFINED_PALETTES[val as number];
        const allColors = [...pal.colors];
        const bg = updated.backgroundColor.toUpperCase();
        updated.availableObjectColors = allColors.filter(
          (c) => c.toUpperCase() !== bg,
        );
        if (updated.availableObjectColors.length === 0) {
          updated.availableObjectColors = ["#FFFFFF", "#000000"];
        }
      }

      setParams(updated);
      paramsRef.current = updated;

      // Dynamic color updates without resetting simulation
      if (key === "uniformColorHex" && typeof val === "string") {
        if (engineRef.current) {
          engineRef.current.applyUniformColor(val, updated.darkerArmColor);
          engineRef.current.currentParams = updated;
        }
        pushStateToHistory(updated);
        return;
      }

      if (
        (key === "darkerArmColor" || key === "uniformColor") &&
        updated.uniformColor
      ) {
        if (engineRef.current) {
          const colorToUse =
            updated.uniformColorHex ||
            updated.availableObjectColors[0] ||
            "#A6171C";
          engineRef.current.applyUniformColor(
            colorToUse,
            updated.darkerArmColor,
          );
          engineRef.current.currentParams = updated;
        }
        pushStateToHistory(updated);
        return;
      }

      // Keys that require simulation regeneration
      const structuralKeys: (keyof SwarmParameters)[] = [
        "agentCount",
        "baseRadius",
        "armLength",
        "armThickness",
        "armPattern",
        "targetRule",
        "stiffness",
        "paletteIndex",
        "uniformColor",
      ];

      if (structuralKeys.includes(key)) {
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => {
          handleRestart();
          pushStateToHistory(updated);
        }, 150);
      } else {
        if (engineRef.current) {
          engineRef.current.currentParams = updated;
        }
        pushStateToHistory(updated);
      }
    },
    [setParams, handleRestart, pushStateToHistory],
  );

  const handleRandomizeAll = useCallback(() => {
    const { nextParams, needsRestart } = buildRandomizedParameters(
      paramsRef.current,
      randomTargetsRef.current,
    );

    setParams(nextParams);
    paramsRef.current = nextParams;
    if (needsRestart) {
      handleRestart();
    } else if (engineRef.current) {
      engineRef.current.currentParams = nextParams;
    }
    pushStateToHistory(nextParams);
  }, [setParams, handleRestart, pushStateToHistory]);

  // Latest randomizer for timers (auto random / N-loop recording)
  const randomizeRef = useRef(handleRandomizeAll);
  useEffect(() => {
    randomizeRef.current = handleRandomizeAll;
  }, [handleRandomizeAll]);

  const handleRandomizePalette = useCallback(() => {
    const randomPaletteIdx = Math.floor(
      Math.random() * PREDEFINED_PALETTES.length,
    );
    const selectedPalette = PREDEFINED_PALETTES[randomPaletteIdx];
    const bgIndex = Math.floor(
      Math.random() * selectedPalette.colors.length,
    );
    const randomBg = selectedPalette.colors[bgIndex];

    const availableColors = selectedPalette.colors.filter(
      (c) => c.toUpperCase() !== randomBg.toUpperCase(),
    );
    const candidateColors =
      availableColors.length > 0
        ? availableColors
        : selectedPalette.colors;

    const randomAgentColor =
      candidateColors[Math.floor(Math.random() * candidateColors.length)];

    const updated: SwarmParameters = {
      ...paramsRef.current,
      paletteIndex: randomPaletteIdx,
      backgroundColor: randomBg,
      availableObjectColors: candidateColors,
      uniformColorHex: randomAgentColor,
    };

    setParams(updated);
    paramsRef.current = updated;
    handleRestart();
    pushStateToHistory(updated);
  }, [setParams, handleRestart, pushStateToHistory]);

  const applyColorScheme = useCallback(
    (backgroundColor: string, objectColors: string[]) => {
      const colors = objectColors.length > 0 ? objectColors : ["#FFFFFF"];
      const updated: SwarmParameters = {
        ...paramsRef.current,
        backgroundColor,
        availableObjectColors: colors,
        uniformColorHex: colors[Math.floor(Math.random() * colors.length)],
      };
      setParams(updated);
      paramsRef.current = updated;
      handleRestart();
      pushStateToHistory(updated);
    },
    [setParams, handleRestart, pushStateToHistory],
  );

  /** Re-pick background and agent colors within the current palette. */
  const handleShufflePaletteColors = useCallback(() => {
    const palette =
      PREDEFINED_PALETTES[paramsRef.current.paletteIndex] ??
      PREDEFINED_PALETTES[0];
    const currentBg = paramsRef.current.backgroundColor.toUpperCase();
    const order = shuffled(palette.colors);
    // Prefer a background different from the current one
    const bg =
      order.find((c) => c.toUpperCase() !== currentBg) ?? order[0];
    const rest = order.filter((c) => c.toUpperCase() !== bg.toUpperCase());
    applyColorScheme(bg, rest.length > 0 ? rest : palette.colors);
  }, [applyColorScheme]);

  /** Build a background + agent color set from a single base color. */
  const handleGenerateGradientTheme = useCallback(
    (baseHex: string) => {
      const theme = generateGradientTheme(baseHex);
      applyColorScheme(theme.backgroundColor, theme.objectColors);
    },
    [applyColorScheme],
  );

  const handleUndo = useCallback(() => {
    if (historyPointer > 0) {
      const nextPointer = historyPointer - 1;
      const targetState = historyStack[nextPointer];
      isRestoringHistoryRef.current = true;
      setHistoryPointer(nextPointer);
      setParams(targetState);
      paramsRef.current = targetState;
      handleRestart();
      setTimeout(() => {
        isRestoringHistoryRef.current = false;
      }, 50);
    }
  }, [
    historyPointer,
    historyStack,
    setHistoryPointer,
    setParams,
    handleRestart,
  ]);

  const handleRedo = useCallback(() => {
    if (historyPointer < historyStack.length - 1) {
      const nextPointer = historyPointer + 1;
      const targetState = historyStack[nextPointer];
      isRestoringHistoryRef.current = true;
      setHistoryPointer(nextPointer);
      setParams(targetState);
      paramsRef.current = targetState;
      handleRestart();
      setTimeout(() => {
        isRestoringHistoryRef.current = false;
      }, 50);
    }
  }, [
    historyPointer,
    historyStack,
    setHistoryPointer,
    setParams,
    handleRestart,
  ]);

  const clearLoopTimers = useCallback(() => {
    for (const t of loopTimersRef.current.timeouts) clearTimeout(t);
    loopTimersRef.current.timeouts = [];
    if (loopTimersRef.current.intervalId) {
      clearInterval(loopTimersRef.current.intervalId);
      loopTimersRef.current.intervalId = undefined;
    }
  }, []);

  useEffect(() => clearLoopTimers, [clearLoopTimers]);

  const handleStopNLoopRecord = useCallback(async () => {
    if (!isLoopRecordingRef.current) return;
    isLoopRecordingRef.current = false;
    clearLoopTimers();
    setIsLoopRecordingActive(false);
    if (recorderRef.current) {
      const base = `sticky-swarm_${getFormattedDate()}_nloop_${targetLoopsRef.current}x${autoRandomIntervalMsRef.current}ms`;
      await recorderRef.current.stopRecording(`${base}.mp4`);
      exportJsoncFile(paramsRef.current, base, randomTargetsRef.current);
    }
  }, [clearLoopTimers, setIsLoopRecordingActive]);

  /** Record N randomize cycles (one every auto-random interval) into one MP4. */
  const handleStartNLoopRecord = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || isLoopRecordingRef.current) return;

    clearLoopTimers();
    setIsAutoRandomActive(false);

    const loops = targetLoopsRef.current;
    const intervalMs = autoRandomIntervalMsRef.current;

    isLoopRecordingRef.current = true;
    setIsLoopRecordingActive(true);
    setRecordingState({
      isRecording: true,
      elapsedSeconds: 0,
      isLoopMode: true,
      currentLoop: 1,
      totalLoops: loops,
      loopIntervalMs: intervalMs,
    });

    // Loop 1 is set up before the first captured frame, without a transition,
    // so the video opens on a complete loop rather than on a fade
    skipTransitionRef.current = true;
    randomizeRef.current();
    skipTransitionRef.current = false;

    const started = await recorder.startRecording();
    if (!started) {
      isLoopRecordingRef.current = false;
      setIsLoopRecordingActive(false);
      setRecordingState({ isRecording: false, elapsedSeconds: 0 });
      return;
    }

    const startTime = performance.now();

    loopTimersRef.current.intervalId = setInterval(() => {
      const elapsedMs = performance.now() - startTime;
      setRecordingState((prev) => ({
        ...prev,
        isRecording: true,
        elapsedSeconds: Math.floor(elapsedMs / 1000),
        isLoopMode: true,
        currentLoop: Math.min(
          loops,
          Math.floor(elapsedMs / intervalMs) + 1,
        ),
        totalLoops: loops,
        loopIntervalMs: intervalMs,
      }));
    }, 100);

    for (let k = 1; k < loops; k++) {
      loopTimersRef.current.timeouts.push(
        setTimeout(() => randomizeRef.current(), k * intervalMs),
      );
    }
    loopTimersRef.current.timeouts.push(
      setTimeout(() => {
        void handleStopNLoopRecord();
      }, loops * intervalMs),
    );
  }, [
    clearLoopTimers,
    handleStopNLoopRecord,
    setIsAutoRandomActive,
    setIsLoopRecordingActive,
    setRecordingState,
  ]);

  const handleStartRecord = useCallback(async () => {
    if (recorderRef.current && !isLoopRecordingRef.current) {
      await recorderRef.current.startRecording();
    }
  }, []);

  const handleStopRecord = useCallback(async () => {
    if (isLoopRecordingRef.current) {
      await handleStopNLoopRecord();
      return;
    }
    if (recorderRef.current) {
      await recorderRef.current.stopRecording();
    }
  }, [handleStopNLoopRecord]);

  // Auto randomize on an interval
  useEffect(() => {
    if (!isAutoRandomActive) return;
    const id = setInterval(
      () => randomizeRef.current(),
      autoRandomIntervalMs,
    );
    return () => clearInterval(id);
  }, [isAutoRandomActive, autoRandomIntervalMs]);

  const handleExportJpg = useCallback(() => {
    if (p5InstanceRef.current && engineRef.current) {
      exportHighResolutionImage(
        p5InstanceRef.current,
        engineRef.current,
        paramsRef.current,
        randomTargetsRef.current,
      );
    }
  }, []);

  const handleExportSvg = useCallback(() => {
    if (p5InstanceRef.current && engineRef.current) {
      exportSvgVector(
        p5InstanceRef.current,
        engineRef.current,
        paramsRef.current,
      );
    }
  }, []);

  const handleExportJsonc = useCallback(() => {
    exportJsoncFile(
      paramsRef.current,
      undefined,
      randomTargetsRef.current,
    );
  }, []);

  const handleImportJsonc = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (readEvent) => {
        try {
          const raw = readEvent.target?.result as string;
          const parsed = parseJsoncContent(raw);
          const merged: SwarmParameters = {
            ...paramsRef.current,
            ...parsed.params,
          };
          if (parsed.randomTargets) {
            setRandomTargets({
              ...randomTargetsRef.current,
              ...parsed.randomTargets,
            });
          }
          isRestoringHistoryRef.current = true;
          setParams(merged);
          paramsRef.current = merged;
          handleRestart();
          pushStateToHistory(merged);
          setTimeout(() => {
            isRestoringHistoryRef.current = false;
          }, 50);
        } catch (err) {
          console.error("Failed to parse JSONC:", err);
          alert(
            "設定ファイルの読み込みに失敗しました。フォーマットを確認してください。",
          );
        }
        e.target.value = "";
      };
      reader.readAsText(file);
    },
    [setParams, setRandomTargets, handleRestart, pushStateToHistory],
  );

  useKeyboardShortcuts({
    onRandomizeAll: handleRandomizeAll,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onTogglePanel: () => setIsPanelOpen((prev) => !prev),
    onStartRecord: handleStartRecord,
    onStopRecord: handleStopRecord,
    onExportImage: handleExportJpg,
    onRestart: handleRestart,
    onResetZoom: handleResetZoom,
  });

  // p5 Sketch Lifecycle
  useEffect(() => {
    if (!p5ContainerRef.current) return;

    // Offscreen buffers, used only while post effects or a transition are active
    let sceneBuffer: p5.Graphics | null = null;
    let prevBuffer: p5.Graphics | null = null;
    let transitionStartMs = 0;
    let isTransitioning = false;

    const sketch = (p: p5) => {
      const ensureBuffers = () => {
        if (!sceneBuffer)
          sceneBuffer = p.createGraphics(p.width, p.height);
        if (!prevBuffer) prevBuffer = p.createGraphics(p.width, p.height);
        return { scene: sceneBuffer, prev: prevBuffer };
      };

      p.setup = () => {
        const canvas = p.createCanvas(p.windowWidth, p.windowHeight);
        if (p5ContainerRef.current) {
          canvas.parent(p5ContainerRef.current);
        }
        p.pixelDensity(window.devicePixelRatio || 1);
        p.frameRate(60);

        const canvasEl = canvas.elt as HTMLCanvasElement;
        recorderRef.current = new VideoRecorderManager(
          canvasEl,
          (recording, elapsedSec) => {
            // Keep N-loop progress fields while recording
            setRecordingState((prev) =>
              recording
                ? {
                    ...prev,
                    isRecording: true,
                    elapsedSeconds: elapsedSec,
                  }
                : { isRecording: false, elapsedSeconds: 0 },
            );
          },
        );

        // Initialize Swarm Physics Engine
        const engine = new SwarmEngine(paramsRef.current);
        engine.setNoiseFunction((t) => p.noise(t));
        engine.reset(paramsRef.current);
        engineRef.current = engine;
      };

      p.windowResized = () => {
        p.resizeCanvas(p.windowWidth, p.windowHeight);
        sceneBuffer?.resizeCanvas(p.windowWidth, p.windowHeight);
        prevBuffer?.resizeCanvas(p.windowWidth, p.windowHeight);
        isTransitioning = false;
        const canvasEl = p5ContainerRef.current?.querySelector("canvas");
        if (recorderRef.current && canvasEl) {
          recorderRef.current.setCanvas(canvasEl);
        }
      };

      p.mouseWheel = (event: { deltaY: number; target?: EventTarget }) => {
        const canvasEl = p5ContainerRef.current?.querySelector("canvas");
        const targetEl = event?.target as HTMLElement | undefined;
        const hoveredEl = document.elementFromPoint(p.mouseX, p.mouseY);

        if (
          (targetEl && canvasEl && targetEl !== canvasEl) ||
          (hoveredEl && canvasEl && hoveredEl !== canvasEl)
        ) {
          return true;
        }

        const mx = p.mouseX;
        const my = p.mouseY;

        if (mx < 0 || mx > p.width || my < 0 || my > p.height) {
          return true;
        }

        const baseScale = Math.min(
          p.width / LOGICAL_SPACE_WIDTH,
          p.height / LOGICAL_SPACE_HEIGHT,
        );
        const baseOffsetX =
          (p.width - LOGICAL_SPACE_WIDTH * baseScale) / 2;
        const baseOffsetY =
          (p.height - LOGICAL_SPACE_HEIGHT * baseScale) / 2;

        const currentZoom = zoomLevelRef.current;
        const currentPan = panOffsetRef.current;

        const currentTotalScale = baseScale * currentZoom;
        const currentTotalOffsetX = baseOffsetX + currentPan.x;
        const currentTotalOffsetY = baseOffsetY + currentPan.y;

        const logicalX = (mx - currentTotalOffsetX) / currentTotalScale;
        const logicalY = (my - currentTotalOffsetY) / currentTotalScale;

        const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;
        const nextZoom = Math.min(
          5.0,
          Math.max(0.2, currentZoom * zoomFactor),
        );

        const nextTotalScale = baseScale * nextZoom;
        const nextPanX = mx - baseOffsetX - logicalX * nextTotalScale;
        const nextPanY = my - baseOffsetY - logicalY * nextTotalScale;

        zoomLevelRef.current = nextZoom;
        panOffsetRef.current = { x: nextPanX, y: nextPanY };
        setZoomDisplay(nextZoom);

        return false;
      };

      p.doubleClicked = () => {
        handleResetZoom();
      };

      p.draw = () => {
        const engine = engineRef.current;
        if (!engine) return;

        const currentParams = paramsRef.current;

        const baseScale = Math.min(
          p.width / LOGICAL_SPACE_WIDTH,
          p.height / LOGICAL_SPACE_HEIGHT,
        );
        const baseOffsetX =
          (p.width - LOGICAL_SPACE_WIDTH * baseScale) / 2;
        const baseOffsetY =
          (p.height - LOGICAL_SPACE_HEIGHT * baseScale) / 2;

        const zoom = zoomLevelRef.current;
        const pan = panOffsetRef.current;

        const totalScale = baseScale * zoom;
        const totalOffsetX = baseOffsetX + pan.x;
        const totalOffsetY = baseOffsetY + pan.y;

        // Apply mouse interaction if within canvas
        if (
          currentParams.interactionEnable &&
          p.mouseX >= 0 &&
          p.mouseX <= p.width &&
          p.mouseY >= 0 &&
          p.mouseY <= p.height
        ) {
          const logicalMouseX = (p.mouseX - totalOffsetX) / totalScale;
          const logicalMouseY = (p.mouseY - totalOffsetY) / totalScale;

          engine.applyMouseInteraction(logicalMouseX, logicalMouseY);
        }

        const currentFps = Math.round(p.frameRate());

        // Step physics simulation
        engine.step(currentParams, currentFps);

        const mainSurface = getSurface(p);

        if (transitionRequestRef.current) {
          transitionRequestRef.current = false;
          if (mainSurface && prevEngineRef.current) {
            ensureBuffers();
            transitionStartMs = p.millis();
            isTransitioning = true;
          }
        }

        const progress = isTransitioning
          ? (p.millis() - transitionStartMs) /
            Math.max(1, currentParams.transitionDurationMs)
          : 1;
        if (progress >= 1) isTransitioning = false;
        if (!isTransitioning) prevEngineRef.current = null;

        // The outgoing scene keeps simulating with its own parameters
        const prevEngine = prevEngineRef.current;
        if (prevEngine)
          prevEngine.step(prevEngine.currentParams, currentFps);

        const sceneOptions = {
          drawDebug: true,
          drawHud: false,
          zoomLevel: zoom,
          panOffset: pan,
          fps: currentFps,
        };

        const sceneSurface =
          mainSurface &&
          (isTransitioning || hasActivePostEffects(currentParams))
            ? getSurface(ensureBuffers().scene)
            : null;

        if (mainSurface && sceneSurface && sceneBuffer && prevBuffer) {
          // Buffered path: scene → effects → transition composite
          renderSwarmScene(
            sceneBuffer,
            engine,
            p.width,
            p.height,
            currentParams,
            sceneOptions,
          );
          applyPostEffects(sceneBuffer, currentParams, p.pixelDensity());
          if (prevEngine) {
            renderSwarmScene(
              prevBuffer,
              prevEngine,
              p.width,
              p.height,
              prevEngine.currentParams,
              sceneOptions,
            );
            applyPostEffects(
              prevBuffer,
              prevEngine.currentParams,
              p.pixelDensity(),
            );
          }
          const prevSurface = getSurface(prevBuffer);
          renderTransition(
            mainSurface,
            prevSurface?.canvas ?? sceneSurface.canvas,
            sceneSurface.canvas,
            isTransitioning ? progress : 1,
            currentParams.transitionType,
            currentParams.backgroundColor,
          );
        } else {
          // Direct path (no effects, no transition)
          renderSwarmScene(
            p,
            engine,
            p.width,
            p.height,
            currentParams,
            sceneOptions,
          );
        }

        // Screen-space HUD is drawn last so effects do not touch it
        renderSwarmHud(p, engine, p.width, p.height, currentParams, {
          drawDebug: true,
          zoomLevel: zoom,
          fps: currentFps,
        });

        recorderRef.current?.captureFrame();
      };
    };

    const instance = new p5(sketch);
    p5InstanceRef.current = instance;

    return () => {
      instance.remove();
      sceneBuffer = null;
      prevBuffer = null;
      p5InstanceRef.current = null;
      engineRef.current = null;
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [setRecordingState, handleResetZoom]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-gray-950 select-none">
      <div ref={p5ContainerRef} className="absolute inset-0" />

      <ControlPanel
        onParamChange={handleParamChange}
        onRestart={handleRestart}
        onRandomizeAll={handleRandomizeAll}
        onRandomizePalette={handleRandomizePalette}
        onShufflePaletteColors={handleShufflePaletteColors}
        onGenerateGradientTheme={handleGenerateGradientTheme}
        onStartNLoopRecord={handleStartNLoopRecord}
        onStopNLoopRecord={handleStopNLoopRecord}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onExportJpg={handleExportJpg}
        onExportSvg={handleExportSvg}
        onStartRecord={handleStartRecord}
        onStopRecord={handleStopRecord}
        onExportJsonc={handleExportJsonc}
        onImportJsonc={handleImportJsonc}
        zoomDisplay={zoomDisplay}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
      />

      <RecordingOverlay onStopRecord={handleStopRecord} />
    </div>
  );
};

export default App;

const rootElement = document.getElementById("root");
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(<App />);
}
