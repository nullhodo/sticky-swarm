import { AnimatePresence, motion } from "framer-motion";
import { useAtom } from "jotai";
import {
  DicesIcon,
  Redo2Icon,
  RotateCcwIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  Undo2Icon,
  XIcon,
  ZoomInIcon,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import {
  historyPointerAtom,
  historyStackAtom,
  isPanelOpenAtom,
  isRandomTargetsDrawerOpenAtom,
  recordingStateAtom,
  swarmParamsAtom,
} from "../state/swarmStore";
import type { SwarmParameters } from "../types/swarm";
import { RandomTargetsDrawer } from "./RandomTargetsDrawer";
import { AgentSection } from "./panel/AgentSection";
import { ColorSection } from "./panel/ColorSection";
import { ConnectionSection } from "./panel/ConnectionSection";
import { EffectsSection } from "./panel/EffectsSection";
import { ExportSection } from "./panel/ExportSection";
import { InteractionSection } from "./panel/InteractionSection";
import { RandomizeSection } from "./panel/RandomizeSection";
import { SystemSection } from "./panel/SystemSection";

interface Props {
  onParamChange: (
    key: keyof SwarmParameters,
    val: SwarmParameters[keyof SwarmParameters],
  ) => void;
  onRestart: () => void;
  onRandomizeAll: () => void;
  onRandomizePalette: () => void;
  onShufflePaletteColors: () => void;
  onGenerateGradientTheme: (baseHex: string) => void;
  onStartNLoopRecord: () => void;
  onStopNLoopRecord: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExportJpg: () => void;
  onExportSvg: () => void;
  onStartRecord: () => void;
  onStopRecord: () => void;
  onExportJsonc: () => void;
  onImportJsonc: (e: React.ChangeEvent<HTMLInputElement>) => void;
  zoomDisplay: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
}

export const ControlPanel: React.FC<Props> = ({
  onParamChange,
  onRestart,
  onRandomizeAll,
  onRandomizePalette,
  onShufflePaletteColors,
  onGenerateGradientTheme,
  onStartNLoopRecord,
  onStopNLoopRecord,
  onUndo,
  onRedo,
  onExportJpg,
  onExportSvg,
  onStartRecord,
  onStopRecord,
  onExportJsonc,
  onImportJsonc,
  zoomDisplay,
  onZoomIn,
  onZoomOut,
  onResetZoom,
}) => {
  const [params] = useAtom(swarmParamsAtom);
  const [isOpen, setIsOpen] = useAtom(isPanelOpenAtom);
  const [historyStack] = useAtom(historyStackAtom);
  const [historyPointer] = useAtom(historyPointerAtom);
  const [recordingState] = useAtom(recordingStateAtom);
  const [isDrawerOpen, setIsDrawerOpen] = useAtom(
    isRandomTargetsDrawerOpenAtom,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const canUndo = historyPointer > 0;
  const canRedo = historyPointer < historyStack.length - 1;

  // Accordion section states
  const [openSections, setOpenSections] = useState<
    Record<string, boolean>
  >({
    system: true,
    agent: true,
    connection: true,
    interaction: false,
    randomize: false,
    color: true,
    effects: false,
    export: true,
  });

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  // Close panel on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (!isOpen) return;
      const path = e.composedPath?.() || [];
      if (
        panelRef.current &&
        (path.includes(panelRef.current) ||
          panelRef.current.contains(e.target as Node))
      ) {
        return;
      }
      setIsOpen(false);
    };

    window.addEventListener("pointerdown", handleOutsideClick);
    return () => {
      window.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [isOpen, setIsOpen]);

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        onChange={onImportJsonc}
        accept=".jsonc,.json"
        className="hidden"
      />

      {/* Floating Toggle Button (Visible when closed) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="設定パネルの表示 (Hキー)"
          className="absolute top-4 left-4 z-40 bg-white/95 hover:bg-white text-gray-900 px-3.5 py-2 rounded-md shadow-md backdrop-blur-md border border-gray-200 transition flex items-center gap-2 cursor-pointer text-xs font-semibold"
        >
          <SettingsIcon className="w-4 h-4 text-gray-700" />
          <span>Sticky Swarm 設定</span>
          {import.meta.env.DEV && (
            <span className="bg-amber-100 text-amber-800 border border-amber-300 font-bold px-1.5 py-0.5 rounded text-[10px] leading-none">
              DEV
            </span>
          )}
        </button>
      )}

      {/* Sidebar Panel + Random Targets Drawer (one "inside" area for outside-click) */}
      <div ref={panelRef} className="contents">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="panel"
              initial={{ x: -420, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -420, opacity: 0 }}
              transition={{ type: "spring", damping: 26, stiffness: 220 }}
              onWheel={(e) => e.stopPropagation()}
              className="absolute top-4 left-4 bottom-4 w-96 z-40 bg-white/95 text-gray-900 rounded-md shadow-2xl border border-gray-200 backdrop-blur-md flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="p-3.5 border-b border-gray-200 flex items-center justify-between bg-gray-50/90 flex-shrink-0">
                <div className="flex items-center gap-2">
                  <SettingsIcon className="w-4 h-4 text-gray-800" />
                  <span className="text-xs font-bold tracking-wide text-gray-900">
                    Sticky Swarm コントロール
                  </span>
                  {import.meta.env.DEV && (
                    <span className="bg-amber-100 text-amber-800 border border-amber-300 font-bold px-1.5 py-0.5 rounded text-[10px] leading-none">
                      DEV
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="text-gray-500 hover:text-gray-900 p-1 rounded hover:bg-gray-200/60 transition cursor-pointer"
                  title="パネルを閉じる (Hキー)"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Action Bar */}
              <div className="p-3 bg-gray-50/70 border-b border-gray-200 space-y-2 flex-shrink-0">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onRestart}
                    title="シミュレーションを初期状態から再開"
                    className="bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 py-1.5 px-2.5 rounded font-medium transition flex items-center justify-center gap-1.5 text-xs cursor-pointer shadow-xs"
                  >
                    <RotateCcwIcon className="w-3.5 h-3.5 text-gray-700" />
                    <span>リセット</span>
                  </button>

                  <button
                    type="button"
                    onClick={onRandomizeAll}
                    title="全パラメータをランダム設定 (Spaceキー)"
                    className="flex-1 bg-gray-900 hover:bg-gray-800 active:scale-[0.99] text-white py-1.5 px-3 rounded font-bold transition flex items-center justify-center gap-1.5 text-xs cursor-pointer shadow-sm"
                  >
                    <DicesIcon className="w-4 h-4" />
                    <span>ランダム実行 (Space)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(!isDrawerOpen)}
                    title="ランダム化する項目を選択"
                    className={`border px-2 py-1.5 rounded transition flex items-center justify-center cursor-pointer text-xs shadow-xs ${
                      isDrawerOpen
                        ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                        : "bg-white hover:bg-gray-100 border-gray-300 text-gray-800"
                    }`}
                  >
                    <SlidersHorizontalIcon className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex gap-1 flex-shrink-0">
                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={onUndo}
                      title="元に戻す (Ctrl+Z)"
                      className="bg-white hover:bg-gray-100 disabled:opacity-40 text-gray-800 border border-gray-300 px-2 py-1.5 rounded transition flex items-center justify-center cursor-pointer disabled:cursor-not-allowed text-xs font-medium shadow-xs"
                    >
                      <Undo2Icon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canRedo}
                      onClick={onRedo}
                      title="やり直す (Ctrl+Y)"
                      className="bg-white hover:bg-gray-100 disabled:opacity-40 text-gray-800 border border-gray-300 px-2 py-1.5 rounded transition flex items-center justify-center cursor-pointer disabled:cursor-not-allowed text-xs font-medium shadow-xs"
                    >
                      <Redo2Icon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Scrollable Settings Sections */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2.5 text-xs">
                <SystemSection
                  params={params}
                  isOpen={openSections.system}
                  onToggle={() => toggleSection("system")}
                  onParamChange={onParamChange}
                />

                <AgentSection
                  params={params}
                  isOpen={openSections.agent}
                  onToggle={() => toggleSection("agent")}
                  onParamChange={onParamChange}
                />

                <ConnectionSection
                  params={params}
                  isOpen={openSections.connection}
                  onToggle={() => toggleSection("connection")}
                  onParamChange={onParamChange}
                />

                <InteractionSection
                  params={params}
                  isOpen={openSections.interaction}
                  onToggle={() => toggleSection("interaction")}
                  onParamChange={onParamChange}
                />

                <RandomizeSection
                  isOpen={openSections.randomize}
                  onToggle={() => toggleSection("randomize")}
                />

                <ColorSection
                  params={params}
                  isOpen={openSections.color}
                  onToggle={() => toggleSection("color")}
                  onParamChange={onParamChange}
                  onRandomizePalette={onRandomizePalette}
                  onShufflePaletteColors={onShufflePaletteColors}
                  onGenerateGradientTheme={onGenerateGradientTheme}
                />

                <EffectsSection
                  params={params}
                  isOpen={openSections.effects}
                  onToggle={() => toggleSection("effects")}
                  onParamChange={onParamChange}
                />

                <ExportSection
                  params={params}
                  isOpen={openSections.export}
                  onToggle={() => toggleSection("export")}
                  onParamChange={onParamChange}
                  onExportJpg={onExportJpg}
                  onExportSvg={onExportSvg}
                  onStartRecord={onStartRecord}
                  onStopRecord={onStopRecord}
                  isRecording={recordingState.isRecording}
                  onExportJsonc={onExportJsonc}
                  onTriggerImport={() => fileInputRef.current?.click()}
                  onStartNLoopRecord={onStartNLoopRecord}
                  onStopNLoopRecord={onStopNLoopRecord}
                />
              </div>

              {/* Panel Footer: Zoom & Display Controls */}
              <div className="p-2.5 bg-gray-50/95 border-t border-gray-200 flex items-center justify-between text-xs flex-shrink-0">
                <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                  <ZoomInIcon className="w-3.5 h-3.5 text-gray-500" />
                  <span>キャンバス拡大率</span>
                </div>
                <div className="flex items-center gap-1 bg-white border border-gray-300 rounded px-1.5 py-0.5 shadow-xs">
                  <button
                    type="button"
                    onClick={onZoomOut}
                    title="縮小 (ホイール下スクロール)"
                    className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 font-bold cursor-pointer text-gray-700 transition"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    onClick={onResetZoom}
                    title="ズーム倍率を等倍にリセット (0キー / ダブルクリック)"
                    className="px-1.5 py-0.5 font-mono text-[11px] text-gray-700 hover:text-black hover:bg-gray-100 rounded cursor-pointer font-semibold transition"
                  >
                    {Math.round(zoomDisplay * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={onZoomIn}
                    title="拡大 (ホイール上スクロール)"
                    className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 font-bold cursor-pointer text-gray-700 transition"
                  >
                    +
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {isOpen && isDrawerOpen && <RandomTargetsDrawer key="drawer" />}
        </AnimatePresence>
      </div>
    </>
  );
};
