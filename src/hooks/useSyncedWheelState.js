import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_COLORS,
  CHANNEL_NAME,
  DEFAULT_PARTICIPANTS,
  getAvailableColors,
  resolveColorId,
  SESSION_IDENTITY_KEY,
  STORAGE_KEY,
} from '../constants/gameData';
import { pickEliminationRoast } from '../constants/roastMessages';

const DEFAULT_SHARED_STATE = {
  participants: DEFAULT_PARTICIPANTS,
  assignments: {}, // { [personName]: colorObj }
  prizeEliminated: [], // [{ round, name, time, roastBadge, roastTitle, roastBody }]
  prizeWinner: null, // { name, time } | null
  hostRevCount: 0,
};

function normalizeAssignments(rawAssignments) {
  if (!rawAssignments || typeof rawAssignments !== 'object') return {};
  const normalized = {};
  for (const [person, color] of Object.entries(rawAssignments)) {
    const resolvedId = resolveColorId(color);
    const matched = ALL_COLORS.find((c) => c.id === resolvedId);
    normalized[person] = matched || color;
  }
  return normalized;
}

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
      assignments: normalizeAssignments(parsed.assignments),
      prizeEliminated: Array.isArray(parsed.prizeEliminated)
        ? parsed.prizeEliminated
        : [],
      prizeWinner:
        parsed.prizeWinner && typeof parsed.prizeWinner === 'object'
          ? {
              name: parsed.prizeWinner.name,
              time: parsed.prizeWinner.time,
            }
          : null,
      hostRevCount:
        typeof parsed.hostRevCount === 'number' &&
        Number.isFinite(parsed.hostRevCount) &&
        parsed.hostRevCount >= 0
          ? Math.floor(parsed.hostRevCount)
          : 0,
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

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current.onmessage = (event) => {
        if (event.data?.type === 'STATE_UPDATE' && event.data.payload) {
          setSharedState({
            ...event.data.payload,
            assignments: normalizeAssignments(event.data.payload.assignments),
          });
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
      if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
        setSharedState(latest);
        return { ok: false, reason: 'prize_started' };
      }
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
      if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
        setSharedState(latest);
        return { ok: false, reason: 'prize_started' };
      }
      if (latest.participants.length <= 2) {
        setSharedState(latest);
        return { ok: false, reason: 'min_participants' };
      }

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

  const commitColorAssignment = useCallback(
    (person, preferredColor) => {
      const latest = readSharedState();
      if (!latest.participants.includes(person)) {
        setSharedState(latest);
        return { ok: false, reason: 'removed_participant' };
      }
      if (latest.assignments[person]) {
        setSharedState(latest);
        return {
          ok: false,
          reason: 'already_spun',
          assignedColor: latest.assignments[person],
        };
      }

      const available = getAvailableColors(latest.assignments);
      const isPreferredAvailable = available.some(
        (c) => c.id === preferredColor.id
      );
      const finalColor = isPreferredAvailable
        ? preferredColor
        : available[Math.floor(Math.random() * available.length)];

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

  const eliminatePrizeParticipant = useCallback(
    (eliminatedName) => {
      const latest = readSharedState();
      if (latest.prizeWinner) {
        setSharedState(latest);
        return { ok: false, reason: 'already_finished' };
      }

      const eliminatedNames = new Set(latest.prizeEliminated.map((e) => e.name));
      const survivorsBefore = latest.participants.filter(
        (p) => !eliminatedNames.has(p)
      );

      if (survivorsBefore.length <= 1) {
        setSharedState(latest);
        return { ok: false, reason: 'already_finished' };
      }

      if (!survivorsBefore.includes(eliminatedName)) {
        setSharedState(latest);
        return { ok: false, reason: 'already_eliminated' };
      }

      const round = latest.prizeEliminated.length + 1;
      const survivorsAfter = survivorsBefore.filter(
        (p) => p !== eliminatedName
      );
      const isLastElimination = survivorsAfter.length === 1;
      const usedTitles = latest.prizeEliminated.map((e) => e.roastTitle);

      const roast = pickEliminationRoast({
        round,
        isLastElimination,
        usedTitles,
      });

      const time = new Date().toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const entry = {
        round,
        name: eliminatedName,
        time,
        roastBadge: roast.badge,
        roastTitle: roast.title,
        roastBody: roast.body,
      };

      const finalWinner = isLastElimination
        ? {
            name: survivorsAfter[0],
            time,
          }
        : null;

      const nextState = {
        ...latest,
        prizeEliminated: [entry, ...latest.prizeEliminated],
        prizeWinner: finalWinner,
      };
      persistSharedState(nextState);

      return {
        ok: true,
        entry,
        finalWinner,
        survivorsLeft: survivorsAfter.length,
      };
    },
    [persistSharedState]
  );

  const incrementHostRev = useCallback(() => {
    const latest = readSharedState();
    const nextCount = (latest.hostRevCount || 0) + 1;
    const nextState = {
      ...latest,
      hostRevCount: nextCount,
    };
    persistSharedState(nextState);
    return nextCount;
  }, [persistSharedState]);

  const canPersonSpinColor = useCallback((person) => {
    if (!person) return false;
    const latest = readSharedState();
    return latest.participants.includes(person) && !latest.assignments[person];
  }, []);

  const canSpinPrize = useCallback(() => {
    const latest = readSharedState();
    if (latest.prizeWinner) return false;
    const eliminatedNames = new Set(latest.prizeEliminated.map((e) => e.name));
    const survivors = latest.participants.filter((p) => !eliminatedNames.has(p));
    return survivors.length >= 2;
  }, []);

  const isPrizeStarted =
    sharedState.prizeEliminated.length > 0 || Boolean(sharedState.prizeWinner);

  return {
    participants: sharedState.participants,
    assignments: sharedState.assignments,
    prizeEliminated: sharedState.prizeEliminated,
    prizeWinner: sharedState.prizeWinner,
    hostRevCount: sharedState.hostRevCount,
    isPrizeStarted,
    myIdentity,
    setMyIdentity,
    addParticipant,
    removeParticipant,
    commitColorAssignment,
    eliminatePrizeParticipant,
    incrementHostRev,
    canPersonSpinColor,
    canSpinPrize,
  };
}
