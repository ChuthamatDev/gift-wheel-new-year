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

const API_ENDPOINT = '/api/state';
const POLL_INTERVAL_MS = 2500;

const DEFAULT_SHARED_STATE = {
  participants: DEFAULT_PARTICIPANTS,
  assignments: {},
  prizeEliminated: [],
  prizeWinner: null,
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

function normalizeSharedState(parsed) {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SHARED_STATE;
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
}

function readLocalSharedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SHARED_STATE;
    return normalizeSharedState(JSON.parse(raw));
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

async function parseJsonSafe(response) {
  const ct = response.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export function useSyncedWheelState() {
  const [sharedState, setSharedState] = useState(readLocalSharedState);
  const [myIdentity, setMyIdentityState] = useState(() =>
    readTabIdentity(readLocalSharedState().participants)
  );
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting' | 'cloud' | 'local'

  const channelRef = useRef(null);
  const cloudAvailableRef = useRef(null); // null (unknown) | true | false
  const mutationVersionRef = useRef(0);
  const sharedStateRef = useRef(sharedState);

  useEffect(() => {
    sharedStateRef.current = sharedState;
  }, [sharedState]);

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

  const cacheLocally = useCallback(
    (nextState) => {
      const normalized = normalizeSharedState(nextState);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // Ignore storage quota errors
      }
      setSharedState(normalized);
      broadcastSync(normalized);
    },
    [broadcastSync]
  );

  // Pull authoritative state from Upstash Redis via /api/state
  const fetchCloudState = useCallback(async () => {
    const requestVersion = mutationVersionRef.current;
    try {
      const res = await fetch(`${API_ENDPOINT}?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data?.ok && data.storage === 'redis' && data.state) {
        cloudAvailableRef.current = true;
        setSyncStatus('cloud');
        // Ignore stale GET if a mutation ran while this GET was in flight
        if (requestVersion === mutationVersionRef.current) {
          cacheLocally(data.state);
        }
        return true;
      }

      if (res.status === 404 || res.status === 503 || !data) {
        cloudAvailableRef.current = false;
        setSyncStatus('local');
        return false;
      }
    } catch {
      if (cloudAvailableRef.current === null) {
        cloudAvailableRef.current = false;
        setSyncStatus('local');
      }
    }
    return false;
  }, [cacheLocally]);

  // Initial load + polling + focus/visibility sync + same-browser storage/BroadcastChannel sync
  useEffect(() => {
    let active = true;

    fetchCloudState();

    const pollTimer = setInterval(() => {
      if (!active) return;
      if (document.visibilityState !== 'visible') return;
      if (cloudAvailableRef.current === false) return;
      fetchCloudState();
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && cloudAvailableRef.current !== false) {
        fetchCloudState();
      }
    };

    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current.onmessage = (event) => {
        if (event.data?.type === 'STATE_UPDATE' && event.data.payload) {
          setSharedState(normalizeSharedState(event.data.payload));
        }
      };
    }

    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY) {
        setSharedState(readLocalSharedState());
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      active = false;
      clearInterval(pollTimer);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [fetchCloudState]);

  // Clear tab identity if that participant was deleted on any device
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

  // Helper to send atomic action to /api/state when cloud is enabled
  const postCloudAction = useCallback(
    async (payload) => {
      if (cloudAvailableRef.current === false) return null;
      mutationVersionRef.current += 1;
      try {
        const res = await fetch(API_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await parseJsonSafe(res);
        if (res.ok && data) {
          cloudAvailableRef.current = true;
          setSyncStatus('cloud');
          if (data.state) {
            cacheLocally(data.state);
          }
          return data;
        }
        if (res.status === 404 || res.status === 503 || !data) {
          cloudAvailableRef.current = false;
          setSyncStatus('local');
          return null;
        }
        return { ok: false, reason: 'server_error' };
      } catch {
        if (cloudAvailableRef.current === true) {
          return { ok: false, reason: 'network_error' };
        }
        cloudAvailableRef.current = false;
        setSyncStatus('local');
        return null;
      }
    },
    [cacheLocally]
  );

  const addParticipant = useCallback(
    async (rawName) => {
      const name = rawName.trim();
      if (!name) return { ok: false, reason: 'empty' };

      const cloudRes = await postCloudAction({ action: 'addParticipant', name });
      if (cloudRes !== null) return cloudRes;

      // Local fallback
      const latest = readLocalSharedState();
      if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
        setSharedState(latest);
        return { ok: false, reason: 'prize_started' };
      }
      if (latest.participants.includes(name)) {
        return { ok: false, reason: 'duplicate' };
      }
      cacheLocally({
        ...latest,
        participants: [...latest.participants, name],
      });
      return { ok: true, name };
    },
    [postCloudAction, cacheLocally]
  );

  const removeParticipant = useCallback(
    async (name) => {
      const cloudRes = await postCloudAction({
        action: 'removeParticipant',
        name,
      });
      if (cloudRes !== null) {
        if (cloudRes.ok && myIdentity === name) {
          try {
            sessionStorage.removeItem(SESSION_IDENTITY_KEY);
          } catch {
            // Ignore
          }
          setMyIdentityState(null);
        }
        return cloudRes;
      }

      // Local fallback
      const latest = readLocalSharedState();
      if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
        setSharedState(latest);
        return { ok: false, reason: 'prize_started' };
      }
      if (latest.participants.length <= 2) {
        setSharedState(latest);
        return { ok: false, reason: 'min_participants' };
      }
      const nextAssignments = { ...latest.assignments };
      delete nextAssignments[name];
      cacheLocally({
        ...latest,
        participants: latest.participants.filter((p) => p !== name),
        assignments: nextAssignments,
      });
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
    [postCloudAction, cacheLocally, myIdentity]
  );

  const commitColorAssignment = useCallback(
    async (person, preferredColor) => {
      const cloudRes = await postCloudAction({
        action: 'commitColor',
        person,
        preferredColor,
      });
      if (cloudRes !== null) return cloudRes;

      // Local fallback
      const latest = readLocalSharedState();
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
      const preferredId = resolveColorId(preferredColor);
      const matchedPreferred = available.find((c) => c.id === preferredId);
      const finalColor =
        matchedPreferred ||
        available[Math.floor(Math.random() * available.length)];

      cacheLocally({
        ...latest,
        assignments: {
          ...latest.assignments,
          [person]: finalColor,
        },
      });
      return { ok: true, assignedColor: finalColor };
    },
    [postCloudAction, cacheLocally]
  );

  const eliminatePrizeParticipant = useCallback(
    async (eliminatedName) => {
      const cloudRes = await postCloudAction({
        action: 'eliminatePrize',
        eliminatedName,
      });
      if (cloudRes !== null) return cloudRes;

      // Local fallback
      const latest = readLocalSharedState();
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
        ? { name: survivorsAfter[0], time }
        : null;

      cacheLocally({
        ...latest,
        prizeEliminated: [entry, ...latest.prizeEliminated],
        prizeWinner: finalWinner,
      });
      return {
        ok: true,
        entry,
        finalWinner,
        survivorsLeft: survivorsAfter.length,
      };
    },
    [postCloudAction, cacheLocally]
  );

  const incrementHostRev = useCallback(async () => {
    // Optimistic UI bump so revving feels instantaneous
    setSharedState((prev) => ({
      ...prev,
      hostRevCount: (prev.hostRevCount || 0) + 1,
    }));

    const cloudRes = await postCloudAction({ action: 'revHost' });
    if (cloudRes !== null) return cloudRes.hostRevCount ?? sharedStateRef.current.hostRevCount;

    // Local fallback
    const latest = readLocalSharedState();
    const nextCount = (latest.hostRevCount || 0) + 1;
    cacheLocally({
      ...latest,
      hostRevCount: nextCount,
    });
    return nextCount;
  }, [postCloudAction, cacheLocally]);

  const canPersonSpinColor = useCallback((person) => {
    if (!person) return false;
    const current = sharedStateRef.current;
    return current.participants.includes(person) && !current.assignments[person];
  }, []);

  const canSpinPrize = useCallback(() => {
    const current = sharedStateRef.current;
    if (current.prizeWinner) return false;
    const eliminatedNames = new Set(current.prizeEliminated.map((e) => e.name));
    const survivors = current.participants.filter(
      (p) => !eliminatedNames.has(p)
    );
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
    syncStatus,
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
