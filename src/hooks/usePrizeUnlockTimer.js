import { useEffect, useState } from 'react';
import { PRIZE_UNLOCK_ISO } from '../constants/roastMessages';

function checkTestUnlockParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('unlockPrize') === '1';
  } catch {
    return false;
  }
}

function resolveUnlockTimestamp(unlockAtIso) {
  const parsed = unlockAtIso ? new Date(unlockAtIso).getTime() : NaN;
  return Number.isFinite(parsed) ? parsed : new Date(PRIZE_UNLOCK_ISO).getTime();
}

function getRemainingParts(nowMs, unlockTimestamp) {
  const diff = Math.max(0, unlockTimestamp - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { diff, days, hours, minutes, seconds };
}

export function usePrizeUnlockTimer({
  isAdmin = false,
  unlockAtIso = PRIZE_UNLOCK_ISO,
} = {}) {
  const [hasTestParam] = useState(checkTestUnlockParam);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const unlockTimestamp = resolveUnlockTimestamp(unlockAtIso);
  const remaining = getRemainingParts(nowMs, unlockTimestamp);
  const isTimeReached = remaining.diff <= 0;
  // Restrict ?unlockPrize=1 test bypass strictly to verified Admin
  const isTestUnlocked = Boolean(isAdmin && hasTestParam);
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
