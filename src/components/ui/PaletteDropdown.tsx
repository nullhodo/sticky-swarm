import { CheckIcon, ChevronDownIcon } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { ColorPalette } from "../../types/swarm";
import { buildCssGradient } from "../../utils/colorUtils";

interface PaletteDropdownProps {
  label: string;
  palettes: ColorPalette[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

/** Palette picker whose button and options preview each palette as a gradient. */
export const PaletteDropdown: React.FC<PaletteDropdownProps> = ({
  label,
  palettes,
  selectedIndex,
  onSelect,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = palettes[selectedIndex] ?? palettes[0];

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className="relative">
      <span className="block font-medium text-gray-700 mb-1">{label}</span>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="w-full bg-gray-50 border border-gray-300 rounded px-2.5 py-1.5 text-xs text-gray-800 hover:border-gray-400 cursor-pointer flex items-center gap-2"
      >
        <span
          className="h-3.5 w-16 rounded-sm border border-black/10 shrink-0"
          style={{ background: buildCssGradient(current.colors) }}
        />
        <span className="flex-1 text-left truncate">{current.title}</span>
        <ChevronDownIcon
          className={`w-3.5 h-3.5 text-gray-500 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full max-h-72 overflow-y-auto custom-scrollbar bg-white border border-gray-200 rounded shadow-lg py-1">
          {palettes.map((pal, idx) => {
            const selected = idx === selectedIndex;
            return (
              <button
                key={pal.title}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  onSelect(idx);
                  setIsOpen(false);
                }}
                className={`w-full px-2.5 py-1.5 flex items-center gap-2 text-left text-xs cursor-pointer ${
                  selected ? "bg-indigo-50" : "hover:bg-gray-50"
                }`}
              >
                <span
                  className="h-4 w-20 rounded-sm border border-black/10 shrink-0"
                  style={{ background: buildCssGradient(pal.colors) }}
                />
                <span className="flex-1 truncate text-gray-800">
                  {pal.title}
                </span>
                {selected && (
                  <CheckIcon className="w-3.5 h-3.5 text-indigo-600" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
