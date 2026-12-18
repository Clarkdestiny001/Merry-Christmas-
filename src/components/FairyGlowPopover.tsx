import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';

export interface FairyGlowPreset {
  name: string;
  hex: string;
}

export const FAIRY_GLOW_PRESETS: FairyGlowPreset[] = [
  { name: 'Candle', hex: '#fff2cc' },
  { name: 'Champagne', hex: '#ffe199' },
  { name: 'Honey', hex: '#ffc966' },
  { name: 'Amber', hex: '#ff9d3b' },
  { name: 'Ember', hex: '#ff6f26' },
];

interface FairyGlowPopoverProps {
  open: boolean;
  enabled: boolean;
  intensity: number; // 0.15 to 1.6
  colorHex: string;
  onToggleEnabled: () => void;
  onChangeIntensity: (value: number) => void;
  onChangeColor: (hex: string) => void;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLElement | null>;
}

export function FairyGlowPopover({
  open,
  enabled,
  intensity,
  colorHex,
  onToggleEnabled,
  onChangeIntensity,
  onChangeColor,
  onClose,
  anchorRef,
}: FairyGlowPopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef?.current?.contains(target)) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, onClose, anchorRef]);

  const percent = Math.round(((intensity - 0.15) / (1.6 - 0.15)) * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-label="Fairy light glow settings"
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="letter-card-surface fixed bottom-[76px] right-5 sm:bottom-[86px] sm:right-7 z-30 w-[268px] rounded-[20px] p-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles
                aria-hidden="true"
                className="w-4 h-4"
                style={{ color: colorHex }}
                strokeWidth={1.8}
              />
              <span className="text-[11px] tracking-[0.22em] text-[#f5dfa8] font-semibold uppercase">
                Fairy Glow
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleEnabled}
                aria-pressed={enabled}
                className={`rounded-full px-2.5 py-0.5 text-[10px] tracking-[0.14em] font-semibold uppercase border transition-colors cursor-pointer ${
                  enabled
                    ? 'border-[#ffd98c]/80 bg-[#ffd06e]/20 text-[#fff0c8]'
                    : 'border-[#ffd68c]/25 bg-[#1b110b] text-[#e7c589]/55'
                }`}
              >
                {enabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close fairy glow controls"
                className="w-6 h-6 rounded-full flex items-center justify-center text-[#e7c589]/70 hover:text-[#fff3d6] hover:bg-[#ffd68c]/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Sparkle Glow Intensity Slider */}
          <div className={`transition-opacity ${enabled ? 'opacity-100' : 'opacity-45'}`}>
            <div className="flex items-center justify-between text-[11px] tracking-[0.1em] text-[#e7c589]/85 mb-1.5">
              <span>Sparkle Intensity</span>
              <span className="tabular-nums text-[#ffe9b8]">{enabled ? `${percent}%` : '0%'}</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={1.6}
              step={0.05}
              value={intensity}
              disabled={!enabled}
              onChange={(e) => onChangeIntensity(parseFloat(e.target.value))}
              aria-label="Fairy light glow intensity"
              className="glow-slider w-full"
              style={{
                background: `linear-gradient(to right, ${colorHex} 0%, ${colorHex} ${percent}%, rgba(255,214,140,0.18) ${percent}%, rgba(255,214,140,0.18) 100%)`,
              }}
            />
          </div>

          {/* Cozy Warm-to-Amber Color Picker */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] tracking-[0.1em] text-[#e7c589]/85 mb-2">
              <span>Warm-to-Amber Tone</span>
              <label className="relative inline-flex items-center gap-1.5 cursor-pointer">
                <span
                  className="w-4 h-4 rounded-full border border-[#fff2cf]/75 shadow-[0_0_8px_rgba(255,204,112,0.5)]"
                  style={{ backgroundColor: colorHex }}
                />
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => onChangeColor(e.target.value)}
                  aria-label="Pick custom fairy light color"
                  className="sr-only"
                />
                <span className="text-[10px] uppercase tracking-[0.1em] text-[#f3dfb0]/80 hover:text-[#fff3d6]">
                  Custom
                </span>
              </label>
            </div>

            {/* Warm-to-Amber Gradient Bar Preview + Preset Swatches */}
            <div
              className="h-2.5 w-full rounded-full border border-[#ffd68c]/30 mb-2.5"
              style={{
                background:
                  'linear-gradient(to right, #fff2cc 0%, #ffe199 25%, #ffc966 50%, #ff9d3b 75%, #ff6f26 100%)',
              }}
            />

            <div className="flex items-center justify-between gap-1.5">
              {FAIRY_GLOW_PRESETS.map((preset) => {
                const isSelected = colorHex.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => onChangeColor(preset.hex)}
                    title={preset.name}
                    aria-label={`${preset.name} fairy glow tone`}
                    aria-pressed={isSelected}
                    className={`flex-1 flex flex-col items-center gap-1 py-1 rounded-lg transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#ffd68c]/14' : 'hover:bg-[#ffd68c]/8'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full border transition-transform ${
                        isSelected
                          ? 'scale-110 border-[#fff6dd] shadow-[0_0_12px_rgba(255,212,120,0.85)]'
                          : 'border-[#ffd68c]/45'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="text-[9px] tracking-[0.04em] text-[#e7c589]/80 leading-none">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
