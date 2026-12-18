import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

interface LetterModalProps {
  open: boolean;
  onClose: () => void;
}

export function LetterModal({ open, onClose }: LetterModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="christmas-letter-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-black/72"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="letter-card-surface relative w-full max-w-[560px] max-h-[86vh] rounded-[20px] px-7 py-7 sm:px-11 sm:py-9 flex flex-col"
          >
            {/* Delicate gold corner flourishes */}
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

            {/* Top-right circular close button matching .icon-btn */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close letter"
              className="icon-btn absolute top-4 right-4 w-9 h-9"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>

            <div className="letter-scroll overflow-y-auto pr-1 text-center">
              {/* Top golden emblem + eyebrow */}
              <div className="flex flex-col items-center gap-2 mb-3">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 36 24"
                  className="w-7 h-5 text-[#ffd993] drop-shadow-[0_0_8px_rgba(255,210,120,0.65)]"
                  fill="currentColor"
                >
                  <path d="M18 11c-2.6-5.4-8.8-9.2-13.2-7.8-3.6 1.2-3.4 6.1-.4 8.7 2.4 2.1 6.7 2 10.6 1.2-3.2 1.6-6.2 4.3-5.2 7.2.9 2.6 4.8 2.1 7.2-.8.5-.6.8-1.4 1-2.2.2.8.5 1.6 1 2.2 2.4 2.9 6.3 3.4 7.2.8 1-2.9-2-5.6-5.2-7.2 3.9.8 8.2.9 10.6-1.2 3-2.6 3.2-7.5-.4-8.7-4.4-1.4-10.6 2.4-13.2 7.8z" />
                </svg>
                <p className="text-[11px] sm:text-xs tracking-[0.26em] text-[#e7c589]/85 font-medium">
                  A LITTLE CHRISTMAS MESSAGE
                </p>
              </div>

              {/* Cursive Golden Title */}
              <h2
                id="christmas-letter-title"
                className="font-script letter-title-glow text-[2.25rem] sm:text-[2.75rem] leading-tight mb-5"
              >
                A Season of Love &amp; Joy
              </h2>

              {/* English Letter Body */}
              <div className="space-y-4 text-[16.5px] sm:text-[18px] leading-[1.68] text-[#f3e6d0]/92 font-serif-letter max-w-[44ch] mx-auto">
                <p>
                  As the Christmas lights sparkle and the world fills with warmth and wonder, I just
                  want to take a moment to wish you something truly special.
                </p>

                <p>
                  May this beautiful season bring happiness to your heart, peace to your home, and
                  countless reasons to smile. May you find joy in the little things, comfort in the
                  company of loved ones, and beautiful memories to carry with you.
                </p>

                <p>
                  Thank you for being part of this journey called life. Whether near or far, may
                  this Christmas remind you how special you are and how much the people around you
                  matter.
                </p>

                <p>
                  May the coming year open doors to new opportunities, bring unexpected blessings,
                  and give you more reasons to laugh, grow, and dream.
                </p>

                <p className="italic text-[#ffe7be] py-1">
                  May your Christmas shine as brightly as the star at the top of this tree, and may
                  that light follow you into the New Year.
                </p>

                <p>
                  Wishing you and everyone dear to you a wonderful Christmas filled with love,
                  laughter, and unforgettable moments.
                </p>
              </div>

              {/* Cursive Closing Signature */}
              <p className="font-script letter-title-glow text-[2rem] sm:text-[2.3rem] mt-6 mb-3">
                With warmest wishes,
              </p>

              {/* Bottom Divider + Footer */}
              <div className="flex items-center justify-center gap-3 text-[11px] tracking-[0.24em] text-[#e2bc79]/75 mt-2">
                <span aria-hidden="true">✦</span>
                <span>MERRY CHRISTMAS</span>
                <span aria-hidden="true">✦</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
