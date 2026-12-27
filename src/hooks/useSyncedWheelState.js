import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CHANNEL_NAME,
  DEFAULT_PARTICIPANTS,
  getColorPaletteForCount,
  SESSION_IDENTITY_KEY,
  STORAGE_KEY,
} from '../constants/gameData';

const DEFAULT_SHARED_STATE = {
  participants: DEFAULT_PARTICIPANTS,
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
      participants:
        Array.isArray(parsed.participants) && parsed.participants.length > 0
          ? parsed.participants
          : DEFAULT_PARTICIPANTS,
      assignments:
        parsed.assignments && typeof parsed.assignments === 'object'
          ? parsed.assignments
          : {},
      prizeHistory: Array.isArray(parsed.prizeHistory)
        ? parsed.prizeHistory
        : [],
      removeWinnerOnNext: Boolean(parsed.removeWinnerOnNext),
    };
  } catch {
    return DEFAULT_SHARED_STATE;
  }
}

function readTabIdentity(participants) {
  try {
    const saved = sessionStorage.getItem(SESSION_IDENTITY_KEY);
    if (saved && participants.includes(saved)) {
      return saved;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function useSyncedWheelState() {
  const [sharedState, setSharedState] = useState(readSharedState);
  const [myIdentity, setMyIdentityState] = useState(() =>
    readTabIdentity(readSharedState().participants)
  );
  const channelRef = useRef(null);

  const broadcastSync = useCallback((nextState) => {
    try {
      if (channelRef.current) {
        channelRef.current.postMessage({
          type: 'STATE_UPDATE',
          payload: nextState,
        });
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

  // Clear tab identity if that person was deleted in another tab
  useEffect(() => {
    if (myIdentity && !sharedState.participants.includes(myIdentity)) {
      try {
        sessionStorage.removeItem(SESSION_IDENTITY_KEY);
      } catch {
        // Ignore
      }
      setMyIdentityState(null);
    }
  }, [myIdentity, sharedState.participants]);

  const setMyIdentity = useCallback(
    (name) => {
      if (!name || !sharedState.participants.includes(name)) {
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
    },
    [sharedState.participants]
  );

  const addParticipant = useCallback(
    (rawName) => {
      const name = rawName.trim();
      if (!name) return { ok: false, reason: 'empty' };

      const latest = readSharedState();
      if (latest.participants.includes(name)) {
        return { ok: false, reason: 'duplicate' };
      }

      const nextState = {
        ...latest,
        participants: [...latest.participants, name],
      };
      persistSharedState(nextState);
      return { ok: true, name };
    },
    [persistSharedState]
  );

  const removeParticipant = useCallback(
    (name) => {
      const latest = readSharedState();
      const nextParticipants = latest.participants.filter((p) => p !== name);
      const nextAssignments = { ...latest.assignments };
      delete nextAssignments[name];

      const nextState = {
        ...latest,
        participants: nextParticipants,
        assignments: nextAssignments,
      };
      persistSharedState(nextState);

      if (myIdentity === name) {
        try {
          sessionStorage.removeItem(SESSION_IDENTITY_KEY);
        } catch {
          // Ignore
        }
        setMyIdentityState(null);
      }
      return { ok: true };
    },
    [persistSharedState, myIdentity]
  );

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

      const palette = getColorPaletteForCount(latest.participants.length);
      const usedIds = new Set(
        Object.values(latest.assignments).map((c) => c.id)
      );
      let finalColor = preferredColor;
      if (usedIds.has(preferredColor.id)) {
        const remaining = palette.filter((c) => !usedIds.has(c.id));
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

  const canPersonSpinColor = useCallback((person) => {
    if (!person) return false;
    const latest = readSharedState();
    return !latest.assignments[person];
  }, []);

  return {
    participants: sharedState.participants,
    assignments: sharedState.assignments,
    prizeHistory: sharedState.prizeHistory,
    removeWinnerOnNext: sharedState.removeWinnerOnNext,
    myIdentity,
    setMyIdentity,
    addParticipant,
    removeParticipant,
    commitColorAssignment,
    addPrizeWinner,
    toggleRemoveWinner,
    canPersonSpinColor,
  };
}
