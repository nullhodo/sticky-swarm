import { SparklesIcon } from "lucide-react";
import type React from "react";
import type { SwarmParameters, TransitionType } from "../../types/swarm";
import { AccordionSection } from "../ui/AccordionSection";
import { CheckboxField } from "../ui/CheckboxField";
import { SelectField } from "../ui/SelectField";
import { SliderField } from "../ui/SliderField";

type ParamChange = (
  key: keyof SwarmParameters,
  val: SwarmParameters[keyof SwarmParameters],
) => void;

interface EffectsSectionProps {
  params: SwarmParameters;
  isOpen: boolean;
  onToggle: () => void;
  onParamChange: ParamChange;
}

const TRANSITION_OPTIONS: { label: string; value: TransitionType }[] = [
  { label: "アニメーションなし", value: "none" },
  { label: "クロスフェード", value: "fade" },
  { label: "ズームアウト", value: "zoom" },
  { label: "円形ワイプ", value: "wipe" },
  { label: "スライド", value: "slide" },
  { label: "左右スワイプ", value: "swipeHorizontal" },
  { label: "上下スワイプ", value: "swipeVertical" },
  { label: "キューブ回転 (Y軸)", value: "cubeHorizontal" },
  { label: "キューブ回転 (X軸)", value: "cubeVertical" },
];

interface SliderSpec {
  key: keyof SwarmParameters;
  label: string;
  min: number;
  max: number;
  step: number;
  format?: (v: number) => string;
}

interface EffectSpec {
  toggleKey: keyof SwarmParameters;
  label: string;
  description: string;
  sliders: SliderSpec[];
}

const percent = (v: number) => `${Math.round(v * 100)}%`;
const px = (v: number) => `${v}px`;

const STABLE_EFFECTS: EffectSpec[] = [
  {
    toggleKey: "showGrain",
    label: "グレイン",
    description: "フィルムのような粒子のざらつきを重ねる",
    sliders: [
      {
        key: "grainIntensity",
        label: "グレイン強度",
        min: 0.05,
        max: 0.45,
        step: 0.01,
        format: percent,
      },
    ],
  },
  {
    toggleKey: "showVignette",
    label: "ビネット",
    description: "画面の外周に向かって暗くする",
    sliders: [
      {
        key: "vignetteIntensity",
        label: "減光強度",
        min: 0.1,
        max: 1.0,
        step: 0.01,
        format: percent,
      },
      {
        key: "vignetteRadius",
        label: "有効範囲",
        min: 0.1,
        max: 0.9,
        step: 0.01,
        format: percent,
      },
    ],
  },
  {
    toggleKey: "showPeripheralBlur",
    label: "周辺ぼかし",
    description: "中央はくっきり、周辺をぼかす",
    sliders: [
      {
        key: "peripheralBlurAmount",
        label: "ぼかし半径",
        min: 1,
        max: 20,
        step: 1,
        format: px,
      },
      {
        key: "peripheralBlurRadius",
        label: "鮮明な中心範囲",
        min: 0.1,
        max: 0.8,
        step: 0.01,
        format: percent,
      },
    ],
  },
  {
    toggleKey: "showHalftone",
    label: "ハーフトーン (網点)",
    description: "白い紙に色の網点で刷ったように描き直す",
    sliders: [
      {
        key: "halftoneSize",
        label: "ドット間隔",
        min: 2,
        max: 20,
        step: 1,
        format: px,
      },
      {
        key: "halftoneAngle",
        label: "スクリーン角度",
        min: 0,
        max: 90,
        step: 5,
        format: (v) => `${v}°`,
      },
    ],
  },
  {
    toggleKey: "showDithering",
    label: "ディザリング",
    description: "Bayer行列による減色ドット表現",
    sliders: [
      {
        key: "ditheringScale",
        label: "ピクセルサイズ",
        min: 1,
        max: 8,
        step: 1,
        format: px,
      },
      {
        key: "ditheringLevels",
        label: "階調数",
        min: 2,
        max: 16,
        step: 1,
      },
    ],
  },
];

const EXPERIMENTAL_EFFECTS: EffectSpec[] = [
  {
    toggleKey: "showCmyk",
    label: "CMYK版ずれ",
    description:
      "CMYKの版を少しずらして背景色に掛け合わせる (明るい背景向け)",
    sliders: [
      {
        key: "cmykOffsetFactor",
        label: "版ずれの大きさ",
        min: 0,
        max: 1,
        step: 0.05,
        format: percent,
      },
      {
        key: "cmykIntensity",
        label: "インク濃度",
        min: 0.2,
        max: 1,
        step: 0.05,
        format: percent,
      },
    ],
  },
  {
    toggleKey: "showRiso",
    label: "リソグラフ",
    description: "赤・青の版ずれとインク粒を重ねる",
    sliders: [
      {
        key: "risoOffsetPx",
        label: "版ずれ量",
        min: 1,
        max: 15,
        step: 1,
        format: px,
      },
      {
        key: "risoIntensity",
        label: "インク粒の量",
        min: 0.05,
        max: 0.8,
        step: 0.05,
        format: percent,
      },
    ],
  },
  {
    toggleKey: "showInkBleed",
    label: "インクのにじみ",
    description: "輪郭がにじんだように広げる",
    sliders: [
      {
        key: "inkBleedAmount",
        label: "にじみの広がり",
        min: 1,
        max: 15,
        step: 1,
        format: px,
      },
      {
        key: "inkBleedRoughness",
        label: "にじみの濃さ",
        min: 0.1,
        max: 1,
        step: 0.05,
        format: percent,
      },
    ],
  },
  {
    toggleKey: "showPaperTexture",
    label: "紙の質感",
    description: "紙の繊維と陰影を掛け合わせる",
    sliders: [
      {
        key: "paperRoughness",
        label: "繊維の荒さ",
        min: 0.05,
        max: 0.8,
        step: 0.05,
        format: percent,
      },
      {
        key: "paperColorDensity",
        label: "陰影の濃さ",
        min: 0.05,
        max: 0.6,
        step: 0.05,
        format: percent,
      },
    ],
  },
];

const EffectControl: React.FC<{
  spec: EffectSpec;
  params: SwarmParameters;
  onParamChange: ParamChange;
}> = ({ spec, params, onParamChange }) => {
  const enabled = Boolean(params[spec.toggleKey]);
  return (
    <div className="space-y-1.5">
      <CheckboxField
        label={spec.label}
        checked={enabled}
        onChange={(checked) => onParamChange(spec.toggleKey, checked)}
        description={spec.description}
      />
      {enabled && (
        <div className="pl-3.5 pr-1 py-1.5 space-y-2 border-l-2 border-violet-300 bg-violet-50/40 rounded-r text-[11px]">
          {spec.sliders.map((s) => {
            const value = Number(params[s.key]);
            return (
              <SliderField
                key={s.key}
                label={s.label}
                value={value}
                displayValue={s.format ? s.format(value) : value}
                min={s.min}
                max={s.max}
                step={s.step}
                onChange={(v) => onParamChange(s.key, v)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export const EffectsSection: React.FC<EffectsSectionProps> = ({
  params,
  isOpen,
  onToggle,
  onParamChange,
}) => {
  const activeCount = [...STABLE_EFFECTS, ...EXPERIMENTAL_EFFECTS].filter(
    (e) => params[e.toggleKey],
  ).length;

  return (
    <AccordionSection
      id="effects"
      title={
        activeCount > 0
          ? `エフェクト & 切り替え (${activeCount} ON)`
          : "エフェクト & 切り替え"
      }
      icon={<SparklesIcon className="w-4 h-4 text-violet-600" />}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <div className="space-y-2">
        <SelectField
          label="リセット時の切り替えアニメーション"
          value={params.transitionType}
          options={TRANSITION_OPTIONS}
          onChange={(val) =>
            onParamChange("transitionType", val as TransitionType)
          }
          description="ランダム実行・パレット変更・Undo などでシミュレーションが作り直されたときに再生"
        />
        {params.transitionType !== "none" && (
          <SliderField
            label="再生時間"
            value={params.transitionDurationMs}
            displayValue={`${params.transitionDurationMs}ms`}
            min={100}
            max={2000}
            step={50}
            onChange={(v) => onParamChange("transitionDurationMs", v)}
          />
        )}
      </div>

      <div className="space-y-2.5 pt-2 border-t border-gray-100">
        {STABLE_EFFECTS.map((spec) => (
          <EffectControl
            key={spec.toggleKey}
            spec={spec}
            params={params}
            onParamChange={onParamChange}
          />
        ))}
      </div>

      <div className="space-y-2.5 pt-2 border-t border-dashed border-amber-300/80">
        <div className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded inline-block border border-amber-200">
          🚧 開発途中 (重いので録画時は注意)
        </div>
        {EXPERIMENTAL_EFFECTS.map((spec) => (
          <EffectControl
            key={spec.toggleKey}
            spec={spec}
            params={params}
            onParamChange={onParamChange}
          />
        ))}
      </div>

      <p className="text-[10px] text-gray-400">
        エフェクトは画面表示・MP4録画・JPG書き出しに反映されます
        (SVGには反映されません)。
      </p>
    </AccordionSection>
  );
};
