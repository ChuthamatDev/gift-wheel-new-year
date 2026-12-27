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

  // Comedic "wah-wah-wah-waaaah" sad trombone for eliminated participants
  const playEliminateSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      initAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [
        { freq: 311.13, start: 0, dur: 0.22, slideTo: null }, // Eb4
        { freq: 293.66, start: 0.24, dur: 0.22, slideTo: null }, // D4
        { freq: 277.18, start: 0.48, dur: 0.22, slideTo: null }, // Db4
        { freq: 261.63, start: 0.72, dur: 0.65, slideTo: 233.08 }, // C4 -> Bb3
      ];

      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        if (n.slideTo) {
          osc.frequency.exponentialRampToValueAtTime(
            n.slideTo,
            now + n.start + n.dur
          );
        }

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, now + n.start);
        filter.frequency.exponentialRampToValueAtTime(
          520,
          now + n.start + n.dur
        );

        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(0.16, now + n.start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.03);
      });
    } catch {
      // Ignore
    }
  }, [soundEnabled, initAudio]);

  // Playful motorcycle engine double-rev ("บรื้น-บรื้น!")
  const playRevSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      initAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;

      const now = ctx.currentTime;
      const bursts = [
        { start: 0, peak: 0.08, end: 0.17, baseFreq: 68, peakFreq: 165 },
        { start: 0.19, peak: 0.31, end: 0.48, baseFreq: 75, peakFreq: 210 },
      ];

      bursts.forEach((b) => {
        const osc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        subOsc.type = 'square';

        osc.frequency.setValueAtTime(b.baseFreq, now + b.start);
        osc.frequency.exponentialRampToValueAtTime(b.peakFreq, now + b.peak);
        osc.frequency.exponentialRampToValueAtTime(b.baseFreq * 0.9, now + b.end);

        subOsc.frequency.setValueAtTime(b.baseFreq * 0.5, now + b.start);
        subOsc.frequency.exponentialRampToValueAtTime(b.peakFreq * 0.5, now + b.peak);
        subOsc.frequency.exponentialRampToValueAtTime(
          b.baseFreq * 0.45,
          now + b.end
        );

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(280, now + b.start);
        filter.frequency.exponentialRampToValueAtTime(920, now + b.peak);
        filter.frequency.exponentialRampToValueAtTime(320, now + b.end);
        filter.Q.setValueAtTime(2.2, now + b.start);

        gain.gain.setValueAtTime(0.001, now + b.start);
        gain.gain.linearRampToValueAtTime(0.18, now + b.start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + b.end);

        osc.connect(filter);
        subOsc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + b.start);
        subOsc.start(now + b.start);
        osc.stop(now + b.end + 0.02);
        subOsc.stop(now + b.end + 0.02);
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
    playEliminateSound,
    playRevSound,
  };
}
