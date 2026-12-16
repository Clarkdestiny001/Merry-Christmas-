import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, ImagePlus, RotateCcw, X } from 'lucide-react';
import defaultMemoryPhoto from '../assets/images/christmas_memory_photo_1797349745630.jpg';

interface PhotoMemoryModalProps {
  open: boolean;
  onClose: () => void;
}

const STORAGE_KEY = 'christmas_locket_memory_photo_v1';

export function PhotoMemoryModal({ open, onClose }: PhotoMemoryModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customPhoto, setCustomPhoto] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) return;
      setCustomPhoto(result);
      try {
        window.localStorage.setItem(STORAGE_KEY, result);
      } catch {
        // Ignore storage quota errors for large photos; keep in session state
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetPhoto = () => {
    setCustomPhoto(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  };

  const activePhotoSrc = customPhoto || defaultMemoryPhoto;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="locket-memory-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-black/74"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="letter-card-surface relative w-full max-w-[520px] max-h-[88vh] rounded-[22px] px-6 py-6 sm:px-9 sm:py-8 flex flex-col"
          >
            {/* Delicate antique gold corner flourishes */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 left-3.5 w-4 h-4 border-t border-l border-[#ffd68c]/45 rounded-tl-md"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 right-3.5 w-4 h-4 border-t border-r border-[#ffd68c]/45 rounded-tr-md"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3.5 left-3.5 w-4 h-4 border-b border-l border-[#ffd68c]/45 rounded-bl-md"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3.5 right-3.5 w-4 h-4 border-b border-r border-[#ffd68c]/45 rounded-br-md"
            />

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close memory frame"
              className="icon-btn absolute top-4 right-4 w-9 h-9"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>

            <div className="letter-scroll overflow-y-auto pr-1 text-center">
              {/* Top Heart Emblem & Eyebrow */}
              <div className="flex flex-col items-center gap-1.5 mb-2">
                <Heart
                  aria-hidden="true"
                  className="w-5 h-5 text-[#ff8ea0] fill-[#ff6b85]/80 drop-shadow-[0_0_10px_rgba(255,120,145,0.6)]"
                  strokeWidth={1.6}
                />
                <p className="text-[11px] tracking-[0.26em] text-[#e7c589]/85 font-medium">
                  KEEPSAKE LOCKET MEMORY
                </p>
              </div>

              <h2
                id="locket-memory-title"
                className="font-script letter-title-glow text-[2.1rem] sm:text-[2.5rem] leading-tight mb-4"
              >
                Locked in My Heart
              </h2>

              {/* Ornate Vintage Double-Matted Photo Frame */}
              <div className="relative mx-auto max-w-[410px] rounded-[14px] p-2.5 sm:p-3 bg-gradient-to-br from-[#5e4120] via-[#362211] to-[#1e1209] border border-[#ffd68c]/55 shadow-[0_14px_38px_rgba(0,0,0,0.82),inset_0_1px_1px_rgba(255,236,190,0.35)]">
                {/* Inner archival parchment mat */}
                <div className="relative rounded-[9px] p-2 sm:p-2.5 bg-[#f4e8d4] shadow-[inset_0_2px_10px_rgba(28,15,6,0.35)]">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[5px] bg-[#1a0e08] shadow-[inset_0_0_22px_rgba(0,0,0,0.45)]">
                    <img
                      src={activePhotoSrc}
                      alt="Cozy Christmas memory framed inside the heart locket"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 shadow-[inset_0_0_26px_rgba(20,10,5,0.42)]"
                    />
                  </div>

                  {/* Subtle framed brass plaque caption on lower mat */}
                  <div className="pt-2 pb-0.5 flex items-center justify-center gap-2 text-[10.5px] tracking-[0.22em] text-[#5c3d22]/85 font-semibold">
                    <span aria-hidden="true">✦</span>
                    <span>WINTER WITH YOU</span>
                    <span aria-hidden="true">✦</span>
                  </div>
                </div>
              </div>

              {/* Sweet Handwritten Sentiment */}
              <p className="mt-4 text-[16px] sm:text-[17.5px] leading-[1.6] italic text-[#f3e2c8]/92 font-serif-letter max-w-[38ch] mx-auto">
                &ldquo;Every snowy December night with you becomes a memory I keep tucked closest
                to my heart.&rdquo;
              </p>

              {/* Subtle option to personalize the locket with a favorite photo */}
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                  aria-label="Upload custom photo for locket frame"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] tracking-[0.06em] text-[#ffe2b3] border border-[#ffd68c]/40 bg-[#2a1b10]/90 hover:border-[#ffd68c]/80 hover:bg-[#3a2515] transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>{customPhoto ? 'Change Photo' : 'Use Your Photo'}</span>
                </button>

                {customPhoto && (
                  <button
                    type="button"
                    onClick={handleResetPhoto}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] tracking-[0.06em] text-[#e7c589]/85 border border-[#ffd68c]/25 bg-[#1d120b]/90 hover:border-[#ffd68c]/60 hover:text-[#ffe7be] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} />
                    <span>Default</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
