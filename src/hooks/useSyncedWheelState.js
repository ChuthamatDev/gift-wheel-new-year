import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_COLORS,
  CHANNEL_NAME,
  PARTICIPANTS,
  SESSION_IDENTITY_KEY,
  STORAGE_KEY,
} from '../constants/gameData';

const DEFAULT_SHARED_STATE = {
  assignments: {}, // { [personName]: colorObj }
  prizeHistory: [], // [{ round, name, time }]
  removeWinnerOnNext: false,
};

function readSharedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SHARED_STATE;
    const parsed = JSON.parse(raw);
    return {
      assignments: parsed.assignments && typeof parsed.assignments === 'object' ? parsed.assignments : {},
      prizeHistory: Array.isArray(parsed.prizeHistory) ? parsed.prizeHistory : [],
      removeWinnerOnNext: Boolean(parsed.removeWinnerOnNext),
    };
  } catch {
    return DEFAULT_SHARED_STATE;
  }
}

function readTabIdentity() {
  try {
    const saved = sessionStorage.getItem(SESSION_IDENTITY_KEY);
    if (saved && PARTICIPANTS.includes(saved)) {
      return saved;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function useSyncedWheelState() {
  const [sharedState, setSharedState] = useState(readSharedState);
  const [myIdentity, setMyIdentityState] = useState(readTabIdentity);
  const channelRef = useRef(null);

  const broadcastSync = useCallback((nextState) => {
    try {
      if (channelRef.current) {
        channelRef.current.postMessage({ type: 'STATE_UPDATE', payload: nextState });
      }
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const persistSharedState = useCallback(
    (nextState) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore storage quota errors
      }
      setSharedState(nextState);
      broadcastSync(nextState);
    },
    [broadcastSync]
  );

  // Sync across tabs via storage event + BroadcastChannel
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current.onmessage = (event) => {
        if (event.data?.type === 'STATE_UPDATE' && event.data.payload) {
          setSharedState(event.data.payload);
        }
      };
    }

    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY) {
        setSharedState(readSharedState());
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, []);

  const setMyIdentity = useCallback((name) => {
    if (!name || !PARTICIPANTS.includes(name)) {
      try {
        sessionStorage.removeItem(SESSION_IDENTITY_KEY);
      } catch {
        // Ignore
      }
      setMyIdentityState(null);
      return;
    }
    try {
      sessionStorage.setItem(SESSION_IDENTITY_KEY, name);
    } catch {
      // Ignore
    }
    setMyIdentityState(name);
  }, []);

  // Re-reads latest localStorage to prevent double-spins or duplicate colors across tabs
  const commitColorAssignment = useCallback(
    (person, preferredColor) => {
      const latest = readSharedState();
      if (latest.assignments[person]) {
        setSharedState(latest);
        return {
          ok: false,
          reason: 'already_spun',
          assignedColor: latest.assignments[person],
        };
      }

      const usedIds = new Set(Object.values(latest.assignments).map((c) => c.id));
      let finalColor = preferredColor;
      if (usedIds.has(preferredColor.id)) {
        const remaining = ALL_COLORS.filter((c) => !usedIds.has(c.id));
        if (remaining.length === 0) {
          return { ok: false, reason: 'no_colors_left' };
        }
        finalColor = remaining[Math.floor(Math.random() * remaining.length)];
      }

      const nextState = {
        ...latest,
        assignments: {
          ...latest.assignments,
          [person]: finalColor,
        },
      };
      persistSharedState(nextState);
      return { ok: true, assignedColor: finalColor };
    },
    [persistSharedState]
  );

  const addPrizeWinner = useCallback(
    (winnerName) => {
      const latest = readSharedState();
      const round = latest.prizeHistory.length + 1;
      const time = new Date().toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const entry = { round, name: winnerName, time };
      const nextState = {
        ...latest,
        prizeHistory: [entry, ...latest.prizeHistory],
      };
      persistSharedState(nextState);
      return entry;
    },
    [persistSharedState]
  );

  const toggleRemoveWinner = useCallback(() => {
    const latest = readSharedState();
    const nextState = {
      ...latest,
      removeWinnerOnNext: !latest.removeWinnerOnNext,
    };
    persistSharedState(nextState);
  }, [persistSharedState]);

  const canPersonSpinColor = useCallback(
    (person) => {
      if (!person) return false;
      const latest = readSharedState();
      return !latest.assignments[person];
    },
    []
  );

  return {
    assignments: sharedState.assignments,
    prizeHistory: sharedState.prizeHistory,
    removeWinnerOnNext: sharedState.removeWinnerOnNext,
    myIdentity,
    setMyIdentity,
    commitColorAssignment,
    addPrizeWinner,
    toggleRemoveWinner,
    canPersonSpinColor,
  };
}
