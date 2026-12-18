/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Lightbulb, LightbulbOff, Mail, Volume2, VolumeX } from 'lucide-react';
import { ChristmasSceneCanvas } from './components/ChristmasSceneCanvas';
import { LetterModal } from './components/LetterModal';
import { PhotoMemoryModal } from './components/PhotoMemoryModal';
import { ChristmasMusicEngine } from './audio/christmasMusic';
import { FireplaceAudioEngine } from './audio/fireplaceAudio';

export default function App() {
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isHearthActive, setIsHearthActive] = useState(false);
  const [areBulbsOn, setAreBulbsOn] = useState(true);
  const [isLetterOpen, setIsLetterOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const musicEngineRef = useRef<ChristmasMusicEngine | null>(null);
  const fireplaceEngineRef = useRef<FireplaceAudioEngine | null>(null);
  const musicBtnRef = useRef<HTMLButtonElement | null>(null);
  const userMutedRef = useRef(false);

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

  const handleGiftToggle = useCallback((isOpen: boolean) => {
    if (isOpen) {
      musicEngineRef.current?.playSparkleChime();
    }
  }, []);

  const handleLocketClick = useCallback(() => {
    musicEngineRef.current?.playSparkleChime();
    setIsMemoryOpen(true);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#1c0f09]">
      {/* Full-Viewport 3D Christmas Tree, Golden Spiral Aura & Glowing Butterflies */}
      <ChristmasSceneCanvas
        hearthEnabled={isHearthActive}
        bulbsEnabled={areBulbsOn}
        locketOpen={isMemoryOpen}
        onButterflyClick={handleButterflyClick}
        onGiftToggle={handleGiftToggle}
        onLocketClick={handleLocketClick}
      />

      {/* Top Center Romantic Script Title */}
      <header className="pointer-events-none fixed inset-x-0 top-5 sm:top-8 z-10 flex justify-center px-6">
        <h1 className="font-script title-christmas-glow text-center text-[clamp(2.35rem,5.5vw,4.35rem)] leading-tight tracking-wide text-balance">
          Merry Christmas My Love
        </h1>
      </header>

      {/* Bottom-Right Circular Glassmorphic Action Buttons */}
      <div className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-20 flex items-center gap-3">

        <button
          type="button"
          onClick={() => setAreBulbsOn((prev) => !prev)}
          aria-label={areBulbsOn ? 'Turn off tree light bulbs' : 'Turn on tree light bulbs'}
          aria-pressed={areBulbsOn}
          title={areBulbsOn ? 'Turn off tree bulbs' : 'Turn on tree bulbs'}
          className={`icon-btn w-12 h-12 ${areBulbsOn ? 'icon-btn-active' : ''}`}
        >
          {areBulbsOn ? (
            <Lightbulb className="w-5 h-5" strokeWidth={1.8} />
          ) : (
            <LightbulbOff className="w-5 h-5" strokeWidth={1.8} />
          )}
        </button>

        <button
          type="button"
          onClick={handleToggleHearth}
          aria-label={isHearthActive ? 'Turn off cozy fireplace' : 'Turn on cozy fireplace'}
          aria-pressed={isHearthActive}
          title={isHearthActive ? 'Extinguish hearth glow & crackle' : 'Cozy fireplace audio & hearth glow'}
          className={`icon-btn w-12 h-12 ${isHearthActive ? 'icon-btn-hearth-active' : ''}`}
        >
          <Flame className="w-5 h-5" strokeWidth={1.8} />
        </button>

        <button
          ref={musicBtnRef}
          type="button"
          onClick={handleToggleMusic}
          aria-label={isMusicPlaying ? 'Mute Christmas music' : 'Play Christmas music'}
          aria-pressed={isMusicPlaying}
          title={isMusicPlaying ? 'Mute music' : 'Play music'}
          className={`icon-btn w-12 h-12 ${isMusicPlaying ? 'icon-btn-active' : ''}`}
        >
          {isMusicPlaying ? (
            <Volume2 className="w-5 h-5" strokeWidth={1.8} />
          ) : (
            <VolumeX className="w-5 h-5" strokeWidth={1.8} />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsLetterOpen(true)}
          aria-label="Open Christmas letter"
          aria-expanded={isLetterOpen}
          title="Open Christmas letter"
          className={`icon-btn w-12 h-12 ${isLetterOpen ? 'icon-btn-active' : ''}`}
        >
          <Mail className="w-5 h-5" strokeWidth={1.8} />
        </button>
      </div>

      {/* Romantic Christmas Letter Modal */}
      <LetterModal open={isLetterOpen} onClose={() => setIsLetterOpen(false)} />

      {/* Keepsake Heart Locket Photo Memory Modal */}
      <PhotoMemoryModal open={isMemoryOpen} onClose={() => setIsMemoryOpen(false)} />
    </main>
  );
}
