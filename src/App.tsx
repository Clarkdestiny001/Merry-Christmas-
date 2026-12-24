/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Lightbulb,
  LightbulbOff,
  Mail,
  RotateCcw,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChristmasSceneCanvas } from './components/ChristmasSceneCanvas';
import { LetterModal } from './components/LetterModal';
import { PhotoMemoryModal } from './components/PhotoMemoryModal';
import { GiftNoteModal } from './components/GiftNoteModal';
import { FairyGlowPopover } from './components/FairyGlowPopover';
import { SnowPopover } from './components/SnowPopover';
import { ChristmasMusicEngine } from './audio/christmasMusic';
import { FireplaceAudioEngine } from './audio/fireplaceAudio';
import { KEEPSAKE_MEMORIES } from './data/keepsakeMemories';
import {
  deleteCustomMemory,
  loadAllCustomMemories,
  preloadHolidayImages,
  saveCustomMemory,
} from './utils/photoStorage';
import type { CustomMemoriesMap } from './utils/photoStorage';

export default function App() {
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isHearthActive, setIsHearthActive] = useState(false);
  const [areBulbsOn, setAreBulbsOn] = useState(true);
  const [isFairyPanelOpen, setIsFairyPanelOpen] = useState(false);
  const [fairyGlowEnabled, setFairyGlowEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('christmas_fairy_glow_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [fairyGlowIntensity, setFairyGlowIntensity] = useState<number>(() => {
    try {
      const saved = parseFloat(window.localStorage.getItem('christmas_fairy_glow_intensity') || '');
      return Number.isFinite(saved) ? Math.min(1.6, Math.max(0.15, saved)) : 1.05;
    } catch {
      return 1.05;
    }
  });
  const [fairyGlowColor, setFairyGlowColor] = useState<string>(() => {
    try {
      return window.localStorage.getItem('christmas_fairy_glow_color') || '#ffc966';
    } catch {
      return '#ffc966';
    }
  });
  const [isSnowPanelOpen, setIsSnowPanelOpen] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('christmas_snow_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [snowDensity, setSnowDensity] = useState<number>(() => {
    try {
      const saved = parseFloat(window.localStorage.getItem('christmas_snow_density') || '');
      return Number.isFinite(saved) ? Math.min(1.0, Math.max(0.1, saved)) : 0.55;
    } catch {
      return 0.55;
    }
  });
  const [isLetterOpen, setIsLetterOpen] = useState(false);
  const [activeMemoryId, setActiveMemoryId] = useState<string | null>(null);
  const [customMemories, setCustomMemories] = useState<CustomMemoriesMap>({});
  const [activeGiftIndex, setActiveGiftIndex] = useState<number | null>(null);
  const [introTitleVisible, setIntroTitleVisible] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const musicEngineRef = useRef<ChristmasMusicEngine | null>(null);
  const fireplaceEngineRef = useRef<FireplaceAudioEngine | null>(null);
  const musicBtnRef = useRef<HTMLButtonElement | null>(null);
  const fairyBtnRef = useRef<HTMLButtonElement | null>(null);
  const snowBtnRef = useRef<HTMLButtonElement | null>(null);
  const userMutedRef = useRef(false);
  const giftOpenTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('christmas_fairy_glow_enabled', String(fairyGlowEnabled));
      window.localStorage.setItem('christmas_fairy_glow_intensity', String(fairyGlowIntensity));
      window.localStorage.setItem('christmas_fairy_glow_color', fairyGlowColor);
      window.localStorage.setItem('christmas_snow_enabled', String(snowEnabled));
      window.localStorage.setItem('christmas_snow_density', String(snowDensity));
    } catch {
      // Ignore storage errors
    }
  }, [fairyGlowEnabled, fairyGlowIntensity, fairyGlowColor, snowEnabled, snowDensity]);

  useEffect(() => {
    preloadHolidayImages(KEEPSAKE_MEMORIES.map((m) => m.defaultPhoto));
    let cancelled = false;
    void loadAllCustomMemories().then((entries) => {
      if (cancelled) return;
      setCustomMemories(entries);
      const customUrls = Object.values(entries)
        .map((e) => e.photo)
        .filter((u): u is string => Boolean(u));
      if (customUrls.length > 0) preloadHolidayImages(customUrls);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const memoryPhotos = useMemo(() => {
    const map: Record<string, string> = {};
    for (const mem of KEEPSAKE_MEMORIES) {
      map[mem.id] = customMemories[mem.id]?.photo || mem.defaultPhoto;
    }
    return map;
  }, [customMemories]);

  useEffect(() => {
    const musicEngine = new ChristmasMusicEngine();
    const fireplaceEngine = new FireplaceAudioEngine();
    musicEngineRef.current = musicEngine;
    fireplaceEngineRef.current = fireplaceEngine;

    let cancelled = false;

    const removeGestureListeners = () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };

    const unlockOnGesture = (e: Event) => {
      if (cancelled || userMutedRef.current || musicEngine.isPlaying()) {
        removeGestureListeners();
        return;
      }
      const target = e.target as Node | null;
      if (musicBtnRef.current && target && musicBtnRef.current.contains(target)) {
        return;
      }
      void musicEngine.play().then((started) => {
        if (!cancelled && started) {
          setIsMusicPlaying(true);
          removeGestureListeners();
        }
      });
    };

    void musicEngine.play().then((started) => {
      if (cancelled) return;
      if (started) {
        setIsMusicPlaying(true);
      } else {
        window.addEventListener('pointerdown', unlockOnGesture);
        window.addEventListener('keydown', unlockOnGesture);
      }
    });

    return () => {
      cancelled = true;
      if (giftOpenTimerRef.current !== null) {
        window.clearTimeout(giftOpenTimerRef.current);
        giftOpenTimerRef.current = null;
      }
      removeGestureListeners();
      musicEngine.dispose();
      fireplaceEngine.dispose();
      musicEngineRef.current = null;
      fireplaceEngineRef.current = null;
    };
  }, []);

  const handleToggleMusic = useCallback(async () => {
    const engine = musicEngineRef.current;
    if (!engine) return;
    const playing = await engine.toggle();
    userMutedRef.current = !playing;
    setIsMusicPlaying(playing);
  }, []);

  const handleToggleHearth = useCallback(async () => {
    const engine = fireplaceEngineRef.current;
    if (!engine) return;
    const playing = await engine.toggle();
    setIsHearthActive(playing);
  }, []);

  const handleButterflyClick = useCallback(() => {
    musicEngineRef.current?.playSparkleChime();
  }, []);

  const handleGiftToggle = useCallback((giftIndex: number, isOpen: boolean) => {
    if (giftOpenTimerRef.current !== null) {
      window.clearTimeout(giftOpenTimerRef.current);
      giftOpenTimerRef.current = null;
    }
    if (isOpen) {
      musicEngineRef.current?.playSparkleChime();
      // Let the 3D lid spring open with golden sparkles right before revealing the note card
      giftOpenTimerRef.current = window.setTimeout(() => {
        setActiveGiftIndex(giftIndex);
        giftOpenTimerRef.current = null;
      }, 220);
    } else {
      setActiveGiftIndex((prev) => (prev === giftIndex ? null : prev));
    }
  }, []);

  const handleMemoryClick = useCallback((memoryId: string) => {
    musicEngineRef.current?.playSparkleChime();
    setActiveMemoryId(memoryId);
  }, []);

  const handleSaveMemoryPhoto = useCallback((id: string, dataUrl: string) => {
    setCustomMemories((prev) => {
      const nextEntry = { ...(prev[id] || {}), photo: dataUrl };
      void saveCustomMemory(id, nextEntry);
      return { ...prev, [id]: nextEntry };
    });
  }, []);

  const handleSaveMemoryText = useCallback(
    (id: string, text: { title: string; plaque: string; quote: string }) => {
      setCustomMemories((prev) => {
        const nextEntry = { ...(prev[id] || {}), ...text };
        void saveCustomMemory(id, nextEntry);
        return { ...prev, [id]: nextEntry };
      });
    },
    []
  );

  const handleResetMemory = useCallback((id: string) => {
    void deleteCustomMemory(id);
    setCustomMemories((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#1c0f09]">
      {/* Full-Viewport 3D Christmas Tree, Falling Snow, Hanging Keepsakes & Glowing Butterflies */}
      <ChristmasSceneCanvas
        hearthEnabled={isHearthActive}
        bulbsEnabled={areBulbsOn}
        fairyGlowEnabled={fairyGlowEnabled}
        fairyGlowIntensity={fairyGlowIntensity}
        fairyGlowColor={fairyGlowColor}
        snowEnabled={snowEnabled}
        snowDensity={snowDensity}
        activeMemoryId={activeMemoryId}
        memoryPhotos={memoryPhotos}
        replayKey={replayKey}
        onButterflyClick={handleButterflyClick}
        onGiftToggle={handleGiftToggle}
        onMemoryClick={handleMemoryClick}
        onStarExplode={handleButterflyClick}
        onTitleVisibleChange={setIntroTitleVisible}
      />

      {/* Top Center Script Title (blooms in gracefully right as the star explodes) */}
      <header
        className={`pointer-events-none fixed inset-x-0 top-5 sm:top-8 z-10 flex justify-center px-6 transition-all duration-[950ms] ease-out ${
          introTitleVisible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 -translate-y-3 scale-95'
        }`}
      >
        <h1 className="font-script title-christmas-glow text-center text-[clamp(2.35rem,5.5vw,4.35rem)] leading-tight tracking-wide text-balance">
          Merry Christmas
          <span className="block">To You &amp; Yours</span>
        </h1>
      </header>

      {/* Fairy Light Glow Popover */}
      <FairyGlowPopover
        open={isFairyPanelOpen}
        enabled={fairyGlowEnabled}
        intensity={fairyGlowIntensity}
        colorHex={fairyGlowColor}
        onToggleEnabled={() => setFairyGlowEnabled((prev) => !prev)}
        onChangeIntensity={(val) => {
          if (!fairyGlowEnabled) setFairyGlowEnabled(true);
          setFairyGlowIntensity(val);
        }}
        onChangeColor={(hex) => {
          if (!fairyGlowEnabled) setFairyGlowEnabled(true);
          setFairyGlowColor(hex);
        }}
        onClose={() => setIsFairyPanelOpen(false)}
        anchorRef={fairyBtnRef}
      />

      {/* Falling Snow Popover */}
      <SnowPopover
        open={isSnowPanelOpen}
        enabled={snowEnabled}
        density={snowDensity}
        onToggleEnabled={() => setSnowEnabled((prev) => !prev)}
        onChangeDensity={(val) => {
          if (!snowEnabled) setSnowEnabled(true);
          setSnowDensity(val);
        }}
        onClose={() => setIsSnowPanelOpen(false)}
        anchorRef={snowBtnRef}
      />

      {/* Bottom-Right Circular Glassmorphic Action Buttons */}
      <div className="fixed bottom-5 right-3 sm:bottom-7 sm:right-7 z-20 flex items-center gap-1.5 sm:gap-2.5">

        <button
          type="button"
          onClick={() => {
            setIntroTitleVisible(false);
            setReplayKey((k) => k + 1);
          }}
          aria-label="Replay tree opening animation"
          title="Replay opening animation"
          className="icon-btn w-10 h-10 sm:w-12 sm:h-12"
        >
          <RotateCcw className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
        </button>

        <button
          ref={snowBtnRef}
          type="button"
          onClick={() => {
            setIsFairyPanelOpen(false);
            setIsSnowPanelOpen((prev) => !prev);
          }}
          aria-label="Adjust falling snow"
          aria-expanded={isSnowPanelOpen}
          title="Falling snow & flake density"
          className={`icon-btn w-10 h-10 sm:w-12 sm:h-12 ${snowEnabled || isSnowPanelOpen ? 'icon-btn-snow-active' : ''}`}
        >
          <Snowflake className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
        </button>

        <button
          ref={fairyBtnRef}
          type="button"
          onClick={() => {
            setIsSnowPanelOpen(false);
            setIsFairyPanelOpen((prev) => !prev);
          }}
          aria-label="Adjust fairy light glow mode"
          aria-expanded={isFairyPanelOpen}
          title="Fairy light glow & color"
          className={`icon-btn w-10 h-10 sm:w-12 sm:h-12 ${fairyGlowEnabled || isFairyPanelOpen ? 'icon-btn-active' : ''}`}
        >
          <Sparkles
            className="w-[17px] h-[17px] sm:w-5 sm:h-5"
            strokeWidth={1.8}
            style={fairyGlowEnabled ? { color: fairyGlowColor } : undefined}
          />
        </button>

        <button
          type="button"
          onClick={() => setAreBulbsOn((prev) => !prev)}
          aria-label={areBulbsOn ? 'Turn off tree light bulbs' : 'Turn on tree light bulbs'}
          aria-pressed={areBulbsOn}
          title={areBulbsOn ? 'Turn off tree bulbs' : 'Turn on tree bulbs'}
          className={`icon-btn w-10 h-10 sm:w-12 sm:h-12 ${areBulbsOn ? 'icon-btn-active' : ''}`}
        >
          {areBulbsOn ? (
            <Lightbulb className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          ) : (
            <LightbulbOff className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          )}
        </button>

        <button
          type="button"
          onClick={handleToggleHearth}
          aria-label={isHearthActive ? 'Turn off cozy fireplace' : 'Turn on cozy fireplace'}
          aria-pressed={isHearthActive}
          title={isHearthActive ? 'Extinguish hearth glow & crackle' : 'Cozy fireplace audio & hearth glow'}
          className={`icon-btn w-10 h-10 sm:w-12 sm:h-12 ${isHearthActive ? 'icon-btn-hearth-active' : ''}`}
        >
          <Flame className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
        </button>

        <button
          ref={musicBtnRef}
          type="button"
          onClick={handleToggleMusic}
          aria-label={isMusicPlaying ? 'Mute Christmas music' : 'Play Christmas music'}
          aria-pressed={isMusicPlaying}
          title={isMusicPlaying ? 'Mute music' : 'Play music'}
          className={`icon-btn w-10 h-10 sm:w-12 sm:h-12 ${isMusicPlaying ? 'icon-btn-active' : ''}`}
        >
          {isMusicPlaying ? (
            <Volume2 className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          ) : (
            <VolumeX className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsLetterOpen(true)}
          aria-label="Open Christmas letter"
          aria-expanded={isLetterOpen}
          title="Open Christmas letter"
          className={`icon-btn w-10 h-10 sm:w-12 sm:h-12 ${isLetterOpen ? 'icon-btn-active' : ''}`}
        >
          <Mail className="w-[17px] h-[17px] sm:w-5 sm:h-5" strokeWidth={1.8} />
        </button>
      </div>

      {/* Romantic Christmas Letter Modal */}
      <LetterModal open={isLetterOpen} onClose={() => setIsLetterOpen(false)} />

      {/* Keepsake Lockets & Hanging Tree Photos Modal */}
      <PhotoMemoryModal
        activeMemoryId={activeMemoryId}
        memories={KEEPSAKE_MEMORIES}
        customEntries={customMemories}
        onSelectMemory={setActiveMemoryId}
        onSavePhoto={handleSaveMemoryPhoto}
        onSaveText={handleSaveMemoryText}
        onResetMemory={handleResetMemory}
        onClose={() => setActiveMemoryId(null)}
      />

      {/* Gift Box Christmas Note Modal */}
      <GiftNoteModal giftIndex={activeGiftIndex} onClose={() => setActiveGiftIndex(null)} />
    </main>
  );
}
