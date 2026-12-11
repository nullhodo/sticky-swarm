import { motion } from "framer-motion";
import { useAtom } from "jotai";
import {
  BotIcon,
  CheckSquareIcon,
  LinkIcon,
  PaletteIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import type React from "react";
import {
  isRandomTargetsDrawerOpenAtom,
  randomTargetsAtom,
} from "../state/swarmStore";
import type { RandomTargets } from "../types/swarm";

interface TargetGroup {
  title: string;
  icon: React.ReactNode;
  items: { key: keyof RandomTargets; label: string; desc: string }[];
}

const TARGET_GROUPS: TargetGroup[] = [
  {
    title: "エージェント",
    icon: <BotIcon className="w-3.5 h-3.5" />,
    items: [
      { key: "agentCount", label: "エージェント数", desc: "20〜119体" },
      {
        key: "motion",
        label: "移動・回転速度",
        desc: "movementSpeed / rotationSpeed",
      },
      {
        key: "agentShape",
        label: "体と腕のサイズ",
        desc: "体の半径・腕の長さ・腕の太さ",
      },
      {
        key: "armPattern",
        label: "腕の配置パターン",
        desc: "1本〜6本の配置",
      },
      {
        key: "population",
        label: "新規登場の設定",
        desc: "画面外からの登場 / 初期数の維持",
      },
    ],
  },
  {
    title: "接着",
    icon: <LinkIcon className="w-3.5 h-3.5" />,
    items: [
      {
        key: "targetRule",
        label: "接着ルール",
        desc: "どの部位同士が接着するか",
      },
      { key: "stiffness", label: "バネの硬さ", desc: "0.05〜0.5" },
      {
        key: "compoundOnAlign",
        label: "整列時の剛体結合",
        desc: "腕が揃ったら1つの剛体にする",
      },
    ],
  },
  {
    title: "カラー",
    icon: <PaletteIcon className="w-3.5 h-3.5" />,
    items: [
      {
        key: "palette",
        label: "パレット選択",
        desc: "プリセットから選び直す",
      },
      {
        key: "paletteShuffle",
        label: "パレット内の配色シャッフル",
        desc: "背景色とエージェント色をパレット内で選び直す",
      },
      {
        key: "colorMode",
        label: "色の統一 / 腕を暗く",
        desc: "uniformColor / darkerArmColor",
      },
    ],
  },
  {
    title: "エフェクト & 切り替え",
    icon: <SparklesIcon className="w-3.5 h-3.5" />,
    items: [
      {
        key: "transitionType",
        label: "切り替えアニメーション",
        desc: "種類",
      },
      { key: "grain", label: "グレイン", desc: "ON/OFF と強度" },
      { key: "vignette", label: "ビネット", desc: "ON/OFF と強度・範囲" },
      {
        key: "peripheralBlur",
        label: "周辺ぼかし",
        desc: "ON/OFF と半径・範囲",
      },
      {
        key: "halftone",
        label: "ハーフトーン",
        desc: "ON/OFF と間隔・角度",
      },
      {
        key: "dithering",
        label: "ディザリング",
        desc: "ON/OFF と粒度・階調",
      },
      { key: "cmyk", label: "CMYK版ずれ", desc: "ON/OFF と版ずれ・濃度" },
      {
        key: "riso",
        label: "リソグラフ",
        desc: "ON/OFF と版ずれ・インク粒",
      },
      {
        key: "inkBleed",
        label: "インクのにじみ",
        desc: "ON/OFF と広がり・濃さ",
      },
      {
        key: "paperTexture",
        label: "紙の質感",
        desc: "ON/OFF と荒さ・陰影",
      },
    ],
  },
];

/**
 * Drawer next to the control panel for choosing which parameter groups
 * "ランダム実行" may change.
 */
export const RandomTargetsDrawer: React.FC = () => {
  const [, setIsOpen] = useAtom(isRandomTargetsDrawerOpenAtom);
  const [targets, setTargets] = useAtom(randomTargetsAtom);

  const setKeys = (keys: (keyof RandomTargets)[], enable: boolean) => {
    setTargets((prev) => {
      const next = { ...prev };
      for (const k of keys) next[k] = enable;
      return next;
    });
  };

  const allKeys = Object.keys(targets) as (keyof RandomTargets)[];

  return (
    <motion.div
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -24, opacity: 0 }}
      transition={{ type: "spring", damping: 26, stiffness: 260 }}
      onWheel={(e) => e.stopPropagation()}
      className="absolute top-4 bottom-4 left-[26rem] w-72 z-40 bg-white/95 text-gray-900 rounded-md shadow-2xl border border-gray-200 backdrop-blur-md flex flex-col overflow-hidden text-xs"
    >
      <div className="p-3 border-b border-gray-200 flex items-center justify-between bg-gray-50/90 flex-shrink-0">
        <div className="flex items-center gap-2 font-bold">
          <CheckSquareIcon className="w-4 h-4 text-emerald-600" />
          ランダム化する項目
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="text-gray-500 hover:text-gray-900 p-1 rounded hover:bg-gray-200/60 transition cursor-pointer"
          title="閉じる"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-2 border-b border-gray-200 flex gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => setKeys(allKeys, true)}
          className="flex-1 bg-white hover:bg-gray-50 border border-gray-300 rounded py-1 cursor-pointer"
        >
          すべて選択
        </button>
        <button
          type="button"
          onClick={() => setKeys(allKeys, false)}
          className="flex-1 bg-white hover:bg-gray-50 border border-gray-300 rounded py-1 cursor-pointer"
        >
          すべて解除
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3">
        {TARGET_GROUPS.map((group) => {
          const keys = group.items.map((i) => i.key);
          const allOn = keys.every((k) => targets[k]);
          return (
            <div key={group.title} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-gray-800">
                  {group.icon}
                  {group.title}
                </span>
                <button
                  type="button"
                  onClick={() => setKeys(keys, !allOn)}
                  className="text-[10px] text-indigo-600 hover:underline cursor-pointer"
                >
                  {allOn ? "グループ解除" : "グループ選択"}
                </button>
              </div>
              <div className="border border-gray-200 rounded divide-y divide-gray-100 bg-white">
                {group.items.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-2 px-2 py-1.5 cursor-pointer hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={targets[item.key]}
                      onChange={(e) =>
                        setKeys([item.key], e.target.checked)
                      }
                      className="mt-0.5 rounded text-indigo-600 focus:ring-0 cursor-pointer"
                    />
                    <span>
                      <span className="block text-gray-800">
                        {item.label}
                      </span>
                      <span className="block text-[10px] text-gray-400">
                        {item.desc}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <p className="p-2.5 border-t border-gray-200 text-[10px] text-gray-400 flex-shrink-0">
        エフェクト系だけを選んだ場合、シミュレーションはリセットされません。
      </p>
    </motion.div>
  );
};
