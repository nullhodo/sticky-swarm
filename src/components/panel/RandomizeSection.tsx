import { useAtom } from "jotai";
import { ShuffleIcon, SlidersHorizontalIcon } from "lucide-react";
import type React from "react";
import {
  autoRandomIntervalMsAtom,
  isAutoRandomActiveAtom,
  isRandomTargetsDrawerOpenAtom,
  randomTargetsAtom,
} from "../../state/swarmStore";
import { AccordionSection } from "../ui/AccordionSection";
import { CheckboxField } from "../ui/CheckboxField";
import { SliderField } from "../ui/SliderField";

interface RandomizeSectionProps {
  isOpen: boolean;
  onToggle: () => void;
}

export const RandomizeSection: React.FC<RandomizeSectionProps> = ({
  isOpen,
  onToggle,
}) => {
  const [randomTargets] = useAtom(randomTargetsAtom);
  const [isDrawerOpen, setIsDrawerOpen] = useAtom(
    isRandomTargetsDrawerOpenAtom,
  );
  const [isAutoRandomActive, setIsAutoRandomActive] = useAtom(
    isAutoRandomActiveAtom,
  );
  const [intervalMs, setIntervalMs] = useAtom(autoRandomIntervalMsAtom);

  const values = Object.values(randomTargets);
  const enabledCount = values.filter(Boolean).length;

  return (
    <AccordionSection
      id="randomize"
      title="ランダム化"
      icon={<ShuffleIcon className="w-4 h-4 text-emerald-600" />}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <button
        type="button"
        onClick={() => setIsDrawerOpen(!isDrawerOpen)}
        className={`w-full border py-1.5 px-3 rounded font-medium transition flex items-center justify-between gap-1.5 text-xs cursor-pointer shadow-xs ${
          isDrawerOpen
            ? "bg-emerald-50 border-emerald-400 text-emerald-900"
            : "bg-white hover:bg-gray-50 border-gray-300 text-gray-800"
        }`}
        title="ランダム実行 (Space) で変化させる項目を選びます"
      >
        <span className="flex items-center gap-1.5">
          <SlidersHorizontalIcon className="w-3.5 h-3.5 text-emerald-700" />
          ランダム化する項目を選択
        </span>
        <span className="font-mono text-[11px] text-gray-500">
          {enabledCount} / {values.length}
        </span>
      </button>

      <div className="space-y-2 pt-1 border-t border-gray-100">
        <CheckboxField
          label="自動ランダム更新"
          checked={isAutoRandomActive}
          onChange={setIsAutoRandomActive}
          description="指定した間隔でランダム実行を繰り返す"
        />
        <SliderField
          label="更新間隔"
          value={intervalMs}
          displayValue={`${(intervalMs / 1000).toFixed(1)}s`}
          min={500}
          max={30000}
          step={500}
          onChange={(v) => setIntervalMs(Math.round(v))}
          description="自動ランダム更新の間隔"
        />
      </div>
    </AccordionSection>
  );
};
