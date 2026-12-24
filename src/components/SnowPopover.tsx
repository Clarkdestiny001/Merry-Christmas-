import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Snowflake, X } from 'lucide-react';

export interface SnowPreset {
  label: string;
  density: number;
}

export const SNOW_PRESETS: SnowPreset[] = [
  { label: 'Light', density: 0.25 },
  { label: 'Cozy', density: 0.55 },
  { label: 'Flurry', density: 0.8 },
  { label: 'Blizzard', density: 1.0 },
];

interface SnowPopoverProps {
  open: boolean;
  enabled: boolean;
  density: number; // 0.1 to 1.0
  onToggleEnabled: () => void;
  onChangeDensity: (value: number) => void;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLElement | null>;
}

export function SnowPopover({
  open,
  enabled,
  density,
  onToggleEnabled,
  onChangeDensity,
  onClose,
  anchorRef,
}: SnowPopoverProps) {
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

  const percent = Math.round(density * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-label="Falling snow settings"
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="letter-card-surface fixed bottom-[76px] right-4 sm:bottom-[86px] sm:right-7 z-30 w-[264px] rounded-[20px] p-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Snowflake
                aria-hidden="true"
                className="w-4 h-4 text-[#d6ebff]"
                strokeWidth={1.8}
              />
              <span className="text-[11px] tracking-[0.22em] text-[#eef6ff] font-semibold uppercase">
                Falling Snow
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleEnabled}
                aria-pressed={enabled}
                className={`rounded-full px-2.5 py-0.5 text-[10px] tracking-[0.14em] font-semibold uppercase border transition-colors cursor-pointer ${
                  enabled
                    ? 'border-[#cfe8ff]/85 bg-[#bde0ff]/20 text-[#f2f9ff]'
                    : 'border-[#ffd68c]/25 bg-[#1b110b] text-[#e7c589]/55'
                }`}
              >
                {enabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close falling snow controls"
                className="w-6 h-6 rounded-full flex items-center justify-center text-[#e7c589]/70 hover:text-[#fff3d6] hover:bg-[#ffd68c]/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Flake Density Slider */}
          <div className={`transition-opacity ${enabled ? 'opacity-100' : 'opacity-45'}`}>
            <div className="flex items-center justify-between text-[11px] tracking-[0.1em] text-[#e4d9c8]/90 mb-1.5">
              <span>Flake Density</span>
              <span className="tabular-nums text-[#e6f3ff]">{enabled ? `${percent}%` : '0%'}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={density}
              disabled={!enabled}
              onChange={(e) => onChangeDensity(parseFloat(e.target.value))}
              aria-label="Snowflake density"
              className="glow-slider w-full"
              style={{
                background: `linear-gradient(to right, #cce6ff 0%, #cce6ff ${percent}%, rgba(204,230,255,0.18) ${percent}%, rgba(204,230,255,0.18) 100%)`,
              }}
            />
          </div>

          {/* Quick Density Presets */}
          <div className="mt-3.5 grid grid-cols-4 gap-1.5">
            {SNOW_PRESETS.map((preset) => {
              const isSelected = enabled && Math.abs(density - preset.density) < 0.03;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeDensity(preset.density)}
                  aria-pressed={isSelected}
                  className={`rounded-lg py-1.5 text-[10px] tracking-[0.06em] font-medium border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#d6ebff]/85 bg-[#bde0ff]/20 text-[#f5faff]'
                      : 'border-[#ffd68c]/22 bg-[#1c120c]/70 text-[#e7d4b8]/80 hover:border-[#d6ebff]/50 hover:text-[#f5faff]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
