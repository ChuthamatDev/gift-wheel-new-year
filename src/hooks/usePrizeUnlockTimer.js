import { useEffect, useState } from 'react';
import { PRIZE_UNLOCK_TIMESTAMP } from '../constants/roastMessages';

function checkTestUnlock() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('unlockPrize') === '1';
  } catch {
    return false;
  }
}

function getRemainingParts(nowMs) {
  const diff = Math.max(0, PRIZE_UNLOCK_TIMESTAMP - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { diff, days, hours, minutes, seconds };
}

export function usePrizeUnlockTimer() {
  const [isTestUnlocked] = useState(checkTestUnlock);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const remaining = getRemainingParts(nowMs);
  const isTimeReached = remaining.diff <= 0;
  const isUnlocked = isTimeReached || isTestUnlocked;

  useEffect(() => {
    if (isTimeReached) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isTimeReached]);

  return {
    isUnlocked,
    isTimeReached,
    isTestUnlocked,
    remaining,
  };
}
