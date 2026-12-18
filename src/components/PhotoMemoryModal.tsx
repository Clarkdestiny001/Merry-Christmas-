import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ImagePlus,
  Pencil,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import type { KeepsakeMemoryConfig } from '../data/keepsakeMemories';
import { compressImageFile } from '../utils/photoStorage';
import type { CustomMemoriesMap } from '../utils/photoStorage';

interface PhotoMemoryModalProps {
  activeMemoryId: string | null;
  memories: KeepsakeMemoryConfig[];
  customEntries: CustomMemoriesMap;
  onSelectMemory: (id: string) => void;
  onSavePhoto: (id: string, dataUrl: string) => void;
  onSaveText: (id: string, text: { title: string; plaque: string; quote: string }) => void;
  onResetMemory: (id: string) => void;
  onClose: () => void;
}

export function PhotoMemoryModal({
  activeMemoryId,
  memories,
  customEntries,
  onSelectMemory,
  onSavePhoto,
  onSaveText,
  onResetMemory,
  onClose,
}: PhotoMemoryModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPlaque, setDraftPlaque] = useState('');
  const [draftQuote, setDraftQuote] = useState('');

  const currentIdx = activeMemoryId ? memories.findIndex((m) => m.id === activeMemoryId) : -1;
  const baseMemory = currentIdx >= 0 ? memories[currentIdx] : null;
  const custom = baseMemory ? customEntries[baseMemory.id] : undefined;

  const activePhotoSrc = custom?.photo || baseMemory?.defaultPhoto || '';
  const activeTitle = custom?.title || baseMemory?.title || '';
  const activePlaque = custom?.plaque || baseMemory?.plaque || '';
  const activeQuote = custom?.quote || baseMemory?.quote || '';
  const hasCustomization = Boolean(custom && (custom.photo || custom.title || custom.plaque || custom.quote));

  useEffect(() => {
    setIsEditing(false);
    setHasError(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [activeMemoryId, activePhotoSrc]);

  useEffect(() => {
    if (!activeMemoryId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditing) setIsEditing(false);
        else onClose();
      } else if (!isEditing && e.key === 'ArrowRight' && memories.length > 1) {
        onSelectMemory(memories[(currentIdx + 1) % memories.length].id);
      } else if (!isEditing && e.key === 'ArrowLeft' && memories.length > 1) {
        onSelectMemory(memories[(currentIdx - 1 + memories.length) % memories.length].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMemoryId, isEditing, currentIdx, memories, onSelectMemory, onClose]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !baseMemory) return;

    setIsCompressing(true);
    try {
      const compressed = await compressImageFile(file, 1080, 0.8);
      onSavePhoto(baseMemory.id, compressed);
    } catch {
      // Fallback: try raw DataURL if canvas compression isn't supported for this format
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onSavePhoto(baseMemory.id, reader.result);
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleStartEdit = () => {
    setDraftTitle(activeTitle);
    setDraftPlaque(activePlaque);
    setDraftQuote(activeQuote);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!baseMemory) return;
    onSaveText(baseMemory.id, {
      title: draftTitle.trim() || baseMemory.title,
      plaque: draftPlaque.trim() || baseMemory.plaque,
      quote: draftQuote.trim() || baseMemory.quote,
    });
    setIsEditing(false);
  };

  const goPrev = () => {
    if (memories.length <= 1 || currentIdx < 0) return;
    onSelectMemory(memories[(currentIdx - 1 + memories.length) % memories.length].id);
  };

  const goNext = () => {
    if (memories.length <= 1 || currentIdx < 0) return;
    onSelectMemory(memories[(currentIdx + 1) % memories.length].id);
  };

  return (
    <AnimatePresence>
      {baseMemory && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="locket-memory-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-black/74"
        >
          <motion.div
            key={baseMemory.id}
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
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
              aria-label="Close keepsake frame"
              className="icon-btn absolute top-4 right-4 w-9 h-9"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>

            <div className="letter-scroll overflow-y-auto pr-1 text-center">
              {/* Top Emblem & Eyebrow */}
              <div className="flex flex-col items-center gap-1.5 mb-1.5">
                {baseMemory.kind === 'locket' ? (
                  <Star
                    aria-hidden="true"
                    className="w-5 h-5 text-[#ffd98a] fill-[#ffc864]/80 drop-shadow-[0_0_10px_rgba(255,204,108,0.65)]"
                    strokeWidth={1.6}
                  />
                ) : (
                  <ImageIcon
                    aria-hidden="true"
                    className="w-5 h-5 text-[#ffd98a] drop-shadow-[0_0_8px_rgba(255,204,108,0.5)]"
                    strokeWidth={1.6}
                  />
                )}
                <p className="text-[10.5px] sm:text-[11px] tracking-[0.26em] text-[#e7c589]/85 font-medium">
                  {baseMemory.eyebrow}
                </p>
              </div>

              <h2
                id="locket-memory-title"
                className="font-script letter-title-glow text-[2.05rem] sm:text-[2.45rem] leading-tight mb-3.5"
              >
                {activeTitle}
              </h2>

              {/* Ornate Vintage Double-Matted Photo Frame with Previous/Next browsing */}
              <div className="relative mx-auto max-w-[410px]">
                <div className="relative rounded-[14px] p-2.5 sm:p-3 bg-gradient-to-br from-[#5e4120] via-[#362211] to-[#1e1209] border border-[#ffd68c]/55 shadow-[0_14px_38px_rgba(0,0,0,0.82),inset_0_1px_1px_rgba(255,236,190,0.35)]">
                  <div className="relative rounded-[9px] p-2 sm:p-2.5 bg-[#f4e8d4] shadow-[inset_0_2px_10px_rgba(28,15,6,0.35)]">
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[5px] bg-[#24150d] shadow-[inset_0_0_22px_rgba(0,0,0,0.45)]">
                      {/* Soft warm placeholder shown only until image finishes decoding */}
                      {!isLoaded && !hasError && (
                        <div className="absolute inset-0 bg-gradient-to-br from-[#3a2315] via-[#26160d] to-[#1c1009] animate-pulse" />
                      )}

                      {hasError ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-[#e7c589]/80">
                          <ImageIcon className="w-8 h-8 opacity-60" strokeWidth={1.5} />
                          <span className="text-xs tracking-wide">
                            Could not load this image—tap below to pick another photo.
                          </span>
                        </div>
                      ) : (
                        <img
                          ref={imgRef}
                          src={activePhotoSrc}
                          alt={baseMemory.alt}
                          decoding="async"
                          fetchPriority="high"
                          referrerPolicy="no-referrer"
                          onLoad={() => setIsLoaded(true)}
                          onError={() => {
                            if (activePhotoSrc !== baseMemory.defaultPhoto) {
                              // Fallback cleanly to bundled default if a stored custom photo fails
                              onResetMemory(baseMemory.id);
                            } else {
                              setHasError(true);
                            }
                          }}
                          className={`w-full h-full object-cover transition-opacity duration-200 ${
                            isLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      )}

                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_26px_rgba(20,10,5,0.42)]"
                      />
                    </div>

                    {/* Subtle framed brass plaque caption on lower mat */}
                    <div className="pt-2 pb-0.5 flex items-center justify-center gap-2 text-[10.5px] tracking-[0.22em] text-[#5c3d22]/85 font-semibold">
                      <span aria-hidden="true">✦</span>
                      <span>{activePlaque.toUpperCase()}</span>
                      <span aria-hidden="true">✦</span>
                    </div>
                  </div>
                </div>

                {memories.length > 1 && !isEditing && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Previous keepsake photo"
                      className="icon-btn absolute left-0 top-1/2 -translate-y-1/2 -translate-x-2.5 sm:-translate-x-5 w-8 h-8 sm:w-9 sm:h-9"
                    >
                      <ChevronLeft className="w-4 h-4" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Next keepsake photo"
                      className="icon-btn absolute right-0 top-1/2 -translate-y-1/2 translate-x-2.5 sm:translate-x-5 w-8 h-8 sm:w-9 sm:h-9"
                    >
                      <ChevronRight className="w-4 h-4" strokeWidth={2} />
                    </button>
                  </>
                )}
              </div>

              {isEditing ? (
                <div className="mt-4 space-y-2.5 text-left max-w-[410px] mx-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="block text-[10.5px] tracking-[0.16em] text-[#e7c589]/80 uppercase mb-1">
                        Title
                      </span>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        maxLength={42}
                        className="w-full rounded-xl px-3 py-1.5 text-[15px] text-[#fff1d6] bg-[#160d08]/90 border border-[#ffd68c]/35 focus:border-[#ffd68c]/85 focus:outline-none font-serif-letter"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10.5px] tracking-[0.16em] text-[#e7c589]/80 uppercase mb-1">
                        Frame Label
                      </span>
                      <input
                        type="text"
                        value={draftPlaque}
                        onChange={(e) => setDraftPlaque(e.target.value)}
                        maxLength={24}
                        className="w-full rounded-xl px-3 py-1.5 text-[15px] text-[#fff1d6] bg-[#160d08]/90 border border-[#ffd68c]/35 focus:border-[#ffd68c]/85 focus:outline-none font-serif-letter"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-[10.5px] tracking-[0.16em] text-[#e7c589]/80 uppercase mb-1">
                      Caption
                    </span>
                    <textarea
                      value={draftQuote}
                      onChange={(e) => setDraftQuote(e.target.value)}
                      rows={2}
                      maxLength={200}
                      className="w-full rounded-xl px-3 py-2 text-[15px] leading-[1.45] text-[#f6e8d2] bg-[#160d08]/90 border border-[#ffd68c]/35 focus:border-[#ffd68c]/85 focus:outline-none font-serif-letter resize-none"
                    />
                  </label>

                  <div className="pt-1 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] tracking-[0.06em] text-[#1c1008] font-semibold bg-gradient-to-b from-[#ffe2a3] to-[#d99d43] hover:brightness-110 transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                      <span>Save Caption</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12px] tracking-[0.06em] text-[#e7c589]/85 border border-[#ffd68c]/30 bg-[#1d120b]/90 hover:border-[#ffd68c]/65 hover:text-[#ffe7be] transition-colors cursor-pointer"
                    >
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Warm Holiday Sentiment */}
                  <p className="mt-4 text-[15.5px] sm:text-[17px] leading-[1.6] italic text-[#f3e2c8]/92 font-serif-letter max-w-[38ch] mx-auto">
                    &ldquo;{activeQuote}&rdquo;
                  </p>

                  {/* Customize Photo, Caption, or Reset */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      aria-label="Upload custom photo for keepsake frame"
                    />
                    <button
                      type="button"
                      disabled={isCompressing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] tracking-[0.06em] text-[#ffe2b3] border border-[#ffd68c]/40 bg-[#2a1b10]/90 hover:border-[#ffd68c]/80 hover:bg-[#3a2515] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.8} />
                      <span>
                        {isCompressing
                          ? 'Optimizing…'
                          : custom?.photo
                            ? 'Change Photo'
                            : 'Use Your Photo'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartEdit}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] tracking-[0.06em] text-[#ffe2b3] border border-[#ffd68c]/32 bg-[#23160d]/90 hover:border-[#ffd68c]/70 hover:bg-[#332013] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                      <span>Edit Caption</span>
                    </button>

                    {hasCustomization && (
                      <button
                        type="button"
                        onClick={() => onResetMemory(baseMemory.id)}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] tracking-[0.06em] text-[#e7c589]/85 border border-[#ffd68c]/25 bg-[#1d120b]/90 hover:border-[#ffd68c]/60 hover:text-[#ffe7be] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} />
                        <span>Default</span>
                      </button>
                    )}
                  </div>

                  {/* Subtle progress indicator dots for the 5 hanging keepsakes */}
                  <div className="mt-4 flex items-center justify-center gap-1.5" aria-label="Keepsake selector">
                    {memories.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMemory(m.id)}
                        aria-label={`View ${m.title}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          m.id === baseMemory.id
                            ? 'w-5 bg-[#ffd68c]'
                            : 'w-1.5 bg-[#ffd68c]/30 hover:bg-[#ffd68c]/65'
                        }`}
                      />
                    ))}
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
