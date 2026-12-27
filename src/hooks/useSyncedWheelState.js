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
import {
  isSupabaseConfigured,
  supabase,
  WHEEL_ROOM_ID,
  WHEEL_TABLE,
} from '../lib/supabaseClient';

const BACKUP_POLL_MS = 5000;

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

function formatThaiTime() {
  return new Date().toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Bangkok',
  });
}

export function useSyncedWheelState() {
  // When Supabase is configured, start clean and hydrate directly from Supabase (no stale localStorage ghost data)
  const [sharedState, setSharedState] = useState(() =>
    isSupabaseConfigured ? DEFAULT_SHARED_STATE : readLocalSharedState()
  );
  const [myIdentity, setMyIdentityState] = useState(() =>
    readTabIdentity(
      (isSupabaseConfigured ? DEFAULT_SHARED_STATE : readLocalSharedState())
        .participants
    )
  );
  const [syncStatus, setSyncStatus] = useState(() =>
    isSupabaseConfigured ? 'connecting' : 'local'
  ); // 'connecting' | 'cloud' | 'local' | 'error'

  const channelRef = useRef(null);
  const sharedStateRef = useRef(sharedState);
  const mutationVersionRef = useRef(0);

  useEffect(() => {
    sharedStateRef.current = sharedState;
  }, [sharedState]);

  const broadcastLocalSync = useCallback((nextState) => {
    try {
      if (channelRef.current) {
        channelRef.current.postMessage({
          type: 'STATE_UPDATE',
          payload: nextState,
        });
      }
    } catch {
      // Ignore
    }
  }, []);

  const applyAndCacheState = useCallback(
    (nextState) => {
      const normalized = normalizeSharedState(nextState);
      setSharedState(normalized);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // Ignore
      }
      broadcastLocalSync(normalized);
      return normalized;
    },
    [broadcastLocalSync]
  );

  // Read authoritative state from Supabase (creates initial row if missing)
  const fetchSupabaseState = useCallback(async () => {
    if (!supabase) return null;
    const reqVersion = mutationVersionRef.current;

    const { data, error } = await supabase
      .from(WHEEL_TABLE)
      .select('state')
      .eq('id', WHEEL_ROOM_ID)
      .maybeSingle();

    if (error) {
      console.error('[Supabase] Failed to fetch wheel_state:', error);
      setSyncStatus('error');
      return null;
    }

    if (!data) {
      // Seed initial room row cleanly
      const { data: inserted, error: insertError } = await supabase
        .from(WHEEL_TABLE)
        .upsert(
          {
            id: WHEEL_ROOM_ID,
            state: DEFAULT_SHARED_STATE,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .select('state')
        .single();

      if (insertError) {
        console.error('[Supabase] Failed to seed wheel_state:', insertError);
        setSyncStatus('error');
        return null;
      }

      setSyncStatus('cloud');
      if (reqVersion === mutationVersionRef.current && inserted?.state) {
        return applyAndCacheState(inserted.state);
      }
      return normalizeSharedState(inserted?.state);
    }

    setSyncStatus('cloud');
    const normalized = normalizeSharedState(data.state);
    if (reqVersion === mutationVersionRef.current) {
      applyAndCacheState(normalized);
    }
    return normalized;
  }, [applyAndCacheState]);

  // Write authoritative state to Supabase
  const writeSupabaseState = useCallback(
    async (nextState) => {
      if (!supabase) return { ok: false, reason: 'not_configured' };
      const normalized = normalizeSharedState(nextState);
      const { error } = await supabase.from(WHEEL_TABLE).upsert(
        {
          id: WHEEL_ROOM_ID,
          state: normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) {
        console.error('[Supabase] Failed to save wheel_state:', error);
        setSyncStatus('error');
        return { ok: false, reason: 'network_error' };
      }

      setSyncStatus('cloud');
      applyAndCacheState(normalized);
      return { ok: true, state: normalized };
    },
    [applyAndCacheState]
  );

  // Subscribe to Supabase Realtime + backup polling + focus refetch + local tab BroadcastChannel
  useEffect(() => {
    let active = true;
    let realtimeChannel = null;
    let backupTimer = null;

    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current.onmessage = (event) => {
        if (event.data?.type === 'STATE_UPDATE' && event.data.payload) {
          setSharedState(normalizeSharedState(event.data.payload));
        }
      };
    }

    const handleStorage = (event) => {
      if (!isSupabaseConfigured && event.key === STORAGE_KEY) {
        setSharedState(readLocalSharedState());
      }
    };
    window.addEventListener('storage', handleStorage);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && supabase) {
        fetchSupabaseState();
      }
    };

    if (supabase) {
      fetchSupabaseState();

      realtimeChannel = supabase
        .channel(`wheel_state:${WHEEL_ROOM_ID}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: WHEEL_TABLE,
            filter: `id=eq.${WHEEL_ROOM_ID}`,
          },
          (payload) => {
            if (!active) return;
            const incoming = payload.new?.state;
            if (incoming) {
              setSyncStatus('cloud');
              applyAndCacheState(incoming);
            }
          }
        )
        .subscribe((status) => {
          if (!active) return;
          if (status === 'SUBSCRIBED') {
            setSyncStatus('cloud');
          }
        });

      // Lightweight backup sync for mobile browsers that suspend WebSockets in background
      backupTimer = setInterval(() => {
        if (!active || document.visibilityState !== 'visible') return;
        fetchSupabaseState();
      }, BACKUP_POLL_MS);

      window.addEventListener('focus', handleVisibilityOrFocus);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }

    return () => {
      active = false;
      if (backupTimer) clearInterval(backupTimer);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (realtimeChannel && supabase) {
        supabase.removeChannel(realtimeChannel);
      }
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [fetchSupabaseState, applyAndCacheState]);

  // Re-validate tab identity whenever participants list updates from Supabase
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

  // Restore saved tab identity once Supabase finishes loading custom participants
  useEffect(() => {
    if (!myIdentity) {
      const saved = readTabIdentity(sharedState.participants);
      if (saved) setMyIdentityState(saved);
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

  // Reads the freshest state (from Supabase if configured, else localStorage) before mutating
  const readLatestBeforeMutate = useCallback(async () => {
    if (!supabase) return readLocalSharedState();
    const { data, error } = await supabase
      .from(WHEEL_TABLE)
      .select('state')
      .eq('id', WHEEL_ROOM_ID)
      .maybeSingle();

    if (error) {
      console.error('[Supabase] Pre-mutate read failed:', error);
      return null;
    }
    return data?.state ? normalizeSharedState(data.state) : DEFAULT_SHARED_STATE;
  }, []);

  const addParticipant = useCallback(
    async (rawName) => {
      const name = rawName.trim();
      if (!name) return { ok: false, reason: 'empty' };

      mutationVersionRef.current += 1;
      const latest = await readLatestBeforeMutate();
      if (!latest) return { ok: false, reason: 'network_error' };

      if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'prize_started' };
      }
      if (latest.participants.includes(name)) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'duplicate' };
      }

      const nextState = {
        ...latest,
        participants: [...latest.participants, name],
      };

      if (supabase) {
        const res = await writeSupabaseState(nextState);
        return res.ok ? { ok: true, name } : res;
      }

      applyAndCacheState(nextState);
      return { ok: true, name };
    },
    [readLatestBeforeMutate, applyAndCacheState, writeSupabaseState]
  );

  const removeParticipant = useCallback(
    async (name) => {
      mutationVersionRef.current += 1;
      const latest = await readLatestBeforeMutate();
      if (!latest) return { ok: false, reason: 'network_error' };

      if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'prize_started' };
      }
      if (latest.participants.length <= 2) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'min_participants' };
      }

      const nextAssignments = { ...latest.assignments };
      delete nextAssignments[name];
      const nextState = {
        ...latest,
        participants: latest.participants.filter((p) => p !== name),
        assignments: nextAssignments,
      };

      if (supabase) {
        const res = await writeSupabaseState(nextState);
        if (!res.ok) return res;
      } else {
        applyAndCacheState(nextState);
      }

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
    [readLatestBeforeMutate, applyAndCacheState, writeSupabaseState, myIdentity]
  );

  const commitColorAssignment = useCallback(
    async (person, preferredColor) => {
      mutationVersionRef.current += 1;
      const latest = await readLatestBeforeMutate();
      if (!latest) return { ok: false, reason: 'network_error' };

      if (!latest.participants.includes(person)) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'removed_participant' };
      }
      if (latest.assignments[person]) {
        applyAndCacheState(latest);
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

      const nextState = {
        ...latest,
        assignments: {
          ...latest.assignments,
          [person]: finalColor,
        },
      };

      if (supabase) {
        const res = await writeSupabaseState(nextState);
        if (!res.ok) return res;
      } else {
        applyAndCacheState(nextState);
      }

      return { ok: true, assignedColor: finalColor };
    },
    [readLatestBeforeMutate, applyAndCacheState, writeSupabaseState]
  );

  const eliminatePrizeParticipant = useCallback(
    async (eliminatedName) => {
      mutationVersionRef.current += 1;
      const latest = await readLatestBeforeMutate();
      if (!latest) return { ok: false, reason: 'network_error' };

      if (latest.prizeWinner) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'already_finished' };
      }

      const eliminatedNames = new Set(latest.prizeEliminated.map((e) => e.name));
      const survivorsBefore = latest.participants.filter(
        (p) => !eliminatedNames.has(p)
      );
      if (survivorsBefore.length <= 1) {
        applyAndCacheState(latest);
        return { ok: false, reason: 'already_finished' };
      }
      if (!survivorsBefore.includes(eliminatedName)) {
        applyAndCacheState(latest);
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
      const time = formatThaiTime();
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

      const nextState = {
        ...latest,
        prizeEliminated: [entry, ...latest.prizeEliminated],
        prizeWinner: finalWinner,
      };

      if (supabase) {
        const res = await writeSupabaseState(nextState);
        if (!res.ok) return res;
      } else {
        applyAndCacheState(nextState);
      }

      return {
        ok: true,
        entry,
        finalWinner,
        survivorsLeft: survivorsAfter.length,
      };
    },
    [readLatestBeforeMutate, applyAndCacheState, writeSupabaseState]
  );

  const incrementHostRev = useCallback(async () => {
    mutationVersionRef.current += 1;
    // Optimistic bump for snappy UX
    setSharedState((prev) => ({
      ...prev,
      hostRevCount: (prev.hostRevCount || 0) + 1,
    }));

    const latest = await readLatestBeforeMutate();
    if (!latest) return sharedStateRef.current.hostRevCount;

    const nextCount = (latest.hostRevCount || 0) + 1;
    const nextState = {
      ...latest,
      hostRevCount: nextCount,
    };

    if (supabase) {
      await writeSupabaseState(nextState);
    } else {
      applyAndCacheState(nextState);
    }
    return nextCount;
  }, [readLatestBeforeMutate, applyAndCacheState, writeSupabaseState]);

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
