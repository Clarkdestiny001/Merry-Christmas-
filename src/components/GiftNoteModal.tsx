import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gift, Pencil, RotateCcw, Check, X } from 'lucide-react';

export interface GiftNoteData {
  id: number;
  label: string;
  title: string;
  message: string;
  signoff: string;
  accentHex: string;
  ribbonHex: string;
}

export const DEFAULT_GIFT_NOTES: GiftNoteData[] = [
  {
    id: 0,
    label: 'CRIMSON VELVET BOX',
    title: 'A Wish for Peace',
    message:
      'May your home be wrapped in gentle quiet moments, warm laughter around the table, and the kind of deep peace that stays long after the holiday lights dim.',
    signoff: 'With warmest wishes',
    accentHex: '#b83244',
    ribbonHex: '#ffd57a',
  },
  {
    id: 1,
    label: 'EMERALD PINE BOX',
    title: 'Warmth & Joy',
    message:
      'Like evergreens standing bright through winter, may joy stay rooted in your heart through every season—bringing comfort on cold days and smiles when you need them most.',
    signoff: 'Sending cozy cheer',
    accentHex: '#22754b',
    ribbonHex: '#ffe4a8',
  },
  {
    id: 2,
    label: 'IVORY SATIN BOX',
    title: 'Gratitude & Grace',
    message:
      'Thank you for being a light in the lives of everyone around you. May this Christmas gently remind you how deeply appreciated, valued, and loved you truly are.',
    signoff: 'Always grateful for you',
    accentHex: '#c92238',
    ribbonHex: '#f3e2c8',
  },
  {
    id: 3,
    label: 'MIDNIGHT BLUE BOX',
    title: 'Bright New Beginnings',
    message:
      'Here is to the year waiting just around the corner—may it bring open doors, exciting adventures, unexpected kindness, and dreams that unfold even better than you imagined.',
    signoff: 'Cheers to what is ahead',
    accentHex: '#2b5291',
    ribbonHex: '#ffcf6e',
  },
  {
    id: 4,
    label: 'BURGUNDY RIBBON BOX',
    title: 'Laughter & Togetherness',
    message:
      'May your holidays be filled with second helpings of joy, stories that make everyone laugh until they cry, and cherished memories with the people who mean the world to you.',
    signoff: 'To you & yours',
    accentHex: '#94223d',
    ribbonHex: '#ffd888',
  },
  {
    id: 5,
    label: 'EVERGREEN KEEPSAKE',
    title: 'Shining Light Ahead',
    message:
      'No matter how far apart the miles may feel, the same star shines over all of us tonight. May its glow guide you into a bright, hopeful, and unforgettable New Year.',
    signoff: 'Merry Christmas',
    accentHex: '#2a754f',
    ribbonHex: '#ffe1a0',
  },
];

const STORAGE_KEY = 'christmas_gift_custom_notes_v1';

type CustomNotesMap = Record<number, { title: string; message: string; signoff: string }>;

function loadCustomNotes(): CustomNotesMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CustomNotesMap) : {};
  } catch {
    return {};
  }
}

interface GiftNoteModalProps {
  giftIndex: number | null;
  onClose: () => void;
}

export function GiftNoteModal({ giftIndex, onClose }: GiftNoteModalProps) {
  const [customNotes, setCustomNotes] = useState<CustomNotesMap>(() => loadCustomNotes());
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [draftSignoff, setDraftSignoff] = useState('');

  const baseNote =
    giftIndex !== null && giftIndex >= 0 && giftIndex < DEFAULT_GIFT_NOTES.length
      ? DEFAULT_GIFT_NOTES[giftIndex]
      : null;

  const customOverride = giftIndex !== null ? customNotes[giftIndex] : undefined;
  const activeNote = baseNote
    ? {
        ...baseNote,
        title: customOverride?.title ?? baseNote.title,
        message: customOverride?.message ?? baseNote.message,
        signoff: customOverride?.signoff ?? baseNote.signoff,
      }
    : null;

  useEffect(() => {
    setIsEditing(false);
  }, [giftIndex]);

  useEffect(() => {
    if (giftIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditing) {
          setIsEditing(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [giftIndex, isEditing, onClose]);

  const persistNotes = (next: CustomNotesMap) => {
    setCustomNotes(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors; keep notes in session state
    }
  };

  const handleStartEdit = () => {
    if (!activeNote) return;
    setDraftTitle(activeNote.title);
    setDraftMessage(activeNote.message);
    setDraftSignoff(activeNote.signoff);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (giftIndex === null || !baseNote) return;
    const trimmedTitle = draftTitle.trim() || baseNote.title;
    const trimmedMessage = draftMessage.trim() || baseNote.message;
    const trimmedSignoff = draftSignoff.trim() || baseNote.signoff;
    persistNotes({
      ...customNotes,
      [giftIndex]: {
        title: trimmedTitle,
        message: trimmedMessage,
        signoff: trimmedSignoff,
      },
    });
    setIsEditing(false);
  };

  const handleReset = () => {
    if (giftIndex === null) return;
    const next = { ...customNotes };
    delete next[giftIndex];
    persistNotes(next);
    setIsEditing(false);
  };

  return (
    <AnimatePresence>
      {activeNote && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-note-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-black/72"
        >
          <motion.div
            key={activeNote.id}
            initial={{ opacity: 0, scale: 0.9, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="letter-card-surface relative w-full max-w-[490px] max-h-[86vh] rounded-[22px] px-7 py-7 sm:px-10 sm:py-9 flex flex-col"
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

            {/* Top-right circular close button matching .icon-btn */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close gift note"
              className="icon-btn absolute top-4 right-4 w-9 h-9"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>

            <div className="letter-scroll overflow-y-auto pr-1 text-center">
              {/* Gift Icon Crest & Box Label */}
              <div className="flex flex-col items-center gap-2 mb-3">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center border border-[#ffd68c]/55 shadow-[0_0_20px_rgba(255,206,112,0.28)]"
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${activeNote.accentHex}, #1a0d08)`,
                  }}
                >
                  <Gift
                    aria-hidden="true"
                    className="w-5 h-5"
                    style={{ color: activeNote.ribbonHex }}
                    strokeWidth={1.7}
                  />
                </div>
                <p className="text-[10.5px] sm:text-[11px] tracking-[0.26em] text-[#e7c589]/85 font-medium">
                  {activeNote.label}
                </p>
              </div>

              {isEditing ? (
                <div className="mt-2 space-y-3.5 text-left">
                  <label className="block">
                    <span className="block text-[11px] tracking-[0.18em] text-[#e7c589]/80 uppercase mb-1">
                      Note Title
                    </span>
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      maxLength={48}
                      placeholder="A sweet title..."
                      className="w-full rounded-xl px-3.5 py-2 text-[16px] text-[#fff1d6] bg-[#160d08]/90 border border-[#ffd68c]/35 focus:border-[#ffd68c]/85 focus:outline-none font-serif-letter"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] tracking-[0.18em] text-[#e7c589]/80 uppercase mb-1">
                      Your Message
                    </span>
                    <textarea
                      value={draftMessage}
                      onChange={(e) => setDraftMessage(e.target.value)}
                      rows={4}
                      maxLength={360}
                      placeholder="Write a warm Christmas note..."
                      className="w-full rounded-xl px-3.5 py-2.5 text-[16px] leading-[1.55] text-[#f6e8d2] bg-[#160d08]/90 border border-[#ffd68c]/35 focus:border-[#ffd68c]/85 focus:outline-none font-serif-letter resize-none"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] tracking-[0.18em] text-[#e7c589]/80 uppercase mb-1">
                      Sign-Off
                    </span>
                    <input
                      type="text"
                      value={draftSignoff}
                      onChange={(e) => setDraftSignoff(e.target.value)}
                      maxLength={40}
                      placeholder="With love,"
                      className="w-full rounded-xl px-3.5 py-2 text-[16px] text-[#fff1d6] bg-[#160d08]/90 border border-[#ffd68c]/35 focus:border-[#ffd68c]/85 focus:outline-none font-serif-letter"
                    />
                  </label>

                  <div className="pt-2 flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] tracking-[0.06em] text-[#1c1008] font-semibold bg-gradient-to-b from-[#ffe2a3] to-[#d99d43] hover:brightness-110 transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                      <span>Save Note</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12.5px] tracking-[0.06em] text-[#e7c589]/85 border border-[#ffd68c]/30 bg-[#1d120b]/90 hover:border-[#ffd68c]/65 hover:text-[#ffe7be] transition-colors cursor-pointer"
                    >
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Cursive Golden Title */}
                  <h2
                    id="gift-note-title"
                    className="font-script letter-title-glow text-[2.2rem] sm:text-[2.65rem] leading-tight mb-4"
                  >
                    {activeNote.title}
                  </h2>

                  {/* Delicate Divider */}
                  <div className="flex items-center justify-center gap-3 text-[#e2bc79]/55 text-[10px] mb-5">
                    <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#ffd68c]/45" />
                    <span aria-hidden="true">✦</span>
                    <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#ffd68c]/45" />
                  </div>

                  {/* Heartwarming Note Body */}
                  <p className="text-[17.5px] sm:text-[19px] leading-[1.72] italic text-[#f6ead6]/95 font-serif-letter max-w-[38ch] mx-auto">
                    &ldquo;{activeNote.message}&rdquo;
                  </p>

                  {/* Cursive Sign-Off */}
                  <p className="font-script letter-title-glow text-[1.95rem] sm:text-[2.2rem] mt-6 mb-4">
                    {activeNote.signoff}
                  </p>

                  {/* Footer + Subtle Personalize Action */}
                  <div className="flex items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleStartEdit}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] tracking-[0.06em] text-[#ffe2b3] border border-[#ffd68c]/38 bg-[#2a1b10]/90 hover:border-[#ffd68c]/80 hover:bg-[#3a2515] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                      <span>Personalize Note</span>
                    </button>

                    {customOverride && (
                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] tracking-[0.06em] text-[#e7c589]/85 border border-[#ffd68c]/25 bg-[#1d120b]/90 hover:border-[#ffd68c]/60 hover:text-[#ffe7be] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} />
                        <span>Default</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
