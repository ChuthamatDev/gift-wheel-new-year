import { useCallback, useRef, useState } from 'react';
import { SOUND_STORAGE_KEY } from '../constants/gameData';

function readInitialSound() {
  try {
    const raw = localStorage.getItem(SOUND_STORAGE_KEY);
    return raw === null ? true : JSON.parse(raw);
  } catch {
    return true;
  }
}

export function useSound() {
  const [soundEnabled, setSoundEnabled] = useState(readInitialSound);
  const audioCtxRef = useRef(null);

  const initAudio = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          audioCtxRef.current = new AudioContextClass();
        }
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
    } catch {
      // Ignore audio context errors on restricted browsers
    }
  }, []);

  const playTickSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      initAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.045);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.055);
    } catch {
      // Ignore
    }
  }, [soundEnabled, initAudio]);

  const playWinSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      initAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.11, 0.22, 0.34, 0.5, 0.62];
      const durations = [0.14, 0.14, 0.14, 0.22, 0.14, 0.55];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + times[idx]);

        gain.gain.setValueAtTime(0.001, now + times[idx]);
        gain.gain.linearRampToValueAtTime(0.2, now + times[idx] + 0.02);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          now + times[idx] + durations[idx]
        );

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + times[idx]);
        osc.stop(now + times[idx] + durations[idx] + 0.02);
      });
    } catch {
      // Ignore
    }
  }, [soundEnabled, initAudio]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  return {
    soundEnabled,
    toggleSound,
    initAudio,
    playTickSound,
    playWinSound,
  };
}
