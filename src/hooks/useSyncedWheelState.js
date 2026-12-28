import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_COLORS,
  CHANNEL_NAME,
  DEFAULT_PARTICIPANTS,
  getAvailableColors,
  getValidGiftGivers,
  isGameInProgressForParticipants,
  normalizeParticipantName,
  resolveColorId,
  SESSION_IDENTITY_KEY,
  STORAGE_KEY,
} from '../constants/gameData';
import {
  enrichCareer,
  getAvailableCareers,
  resolveCareerId,
} from '../constants/careersData';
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
  careerAssignments: {}, // { [person]: canonicalCareerObj }
  giftDraws: {}, // { [receiverName]: { from, color, time } }
  prizeEliminated: [],
  prizeWinner: null,
  prizeUnlockAt: null,
  hostRevCount: 0,
};

function isMissingRpcError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

function normalizeGiftDraws(rawGiftDraws) {
  if (!rawGiftDraws || typeof rawGiftDraws !== 'object') return {};
  const normalized = {};
  for (const [receiver, draw] of Object.entries(rawGiftDraws)) {
    if (!draw || typeof draw !== 'object' || !draw.from) continue;
    const resolvedId = resolveColorId(draw.color);
    const matchedColor = resolvedId
      ? ALL_COLORS.find((c) => c.id === resolvedId) || draw.color
      : null;
    normalized[receiver] = {
      from: draw.from,
      color: matchedColor,
      time: draw.time || '',
    };
  }
  return normalized;
}

function normalizeAssignments(rawAssignments) {
  if (!rawAssignments || typeof rawAssignments !== 'object') return {};
  const normalized = {};
  for (const [person, entry] of Object.entries(rawAssignments)) {
    const resolvedId = resolveColorId(entry);
    if (!resolvedId) continue; // Ignore career-only entries with no color id
    const matched = ALL_COLORS.find((c) => c.id === resolvedId);
    if (matched) {
      normalized[person] = matched;
    }
  }
  return normalized;
}

function normalizeCareerAssignments(rawCareerAssignments, rawAssignments) {
  const normalized = {};
  if (rawCareerAssignments && typeof rawCareerAssignments === 'object') {
    for (const [person, career] of Object.entries(rawCareerAssignments)) {
      const enriched = enrichCareer(career);
      if (enriched) {
        normalized[person] = enriched;
      }
    }
  }
  // Prefer nested assignments[person].career when present
  if (rawAssignments && typeof rawAssignments === 'object') {
    for (const [person, entry] of Object.entries(rawAssignments)) {
      if (entry && typeof entry === 'object' && entry.career) {
        const enriched = enrichCareer(entry.career);
        if (enriched) {
          normalized[person] = enriched;
        }
      }
    }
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
    careerAssignments: normalizeCareerAssignments(
      parsed.careerAssignments,
      parsed.assignments
    ),
    giftDraws: normalizeGiftDraws(parsed.giftDraws),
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
    prizeUnlockAt:
      typeof parsed.prizeUnlockAt === 'string' && parsed.prizeUnlockAt.trim()
        ? parsed.prizeUnlockAt.trim()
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

export function useSyncedWheelState({ enabled = true, adminToken = '' } = {}) {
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
  const [isInitialLoading, setIsInitialLoading] = useState(
    () => isSupabaseConfigured && enabled
  );
  const [initialLoadError, setInitialLoadError] = useState(false);
  const [apiLoadingText, setApiLoadingText] = useState('');

  const channelRef = useRef(null);
  const sharedStateRef = useRef(sharedState);
  const mutationVersionRef = useRef(0);
  const hasLoadedCloudRef = useRef(false);
  const pendingRevCallsRef = useRef(0);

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
      // Prevent stale out-of-order RPC/Realtime responses from rolling back rapid rev clicks
      if (pendingRevCallsRef.current > 0) {
        normalized.hostRevCount = Math.max(
          normalized.hostRevCount,
          sharedStateRef.current.hostRevCount || 0
        );
      }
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

  // Read authoritative state from Supabase (public SELECT only; all writes go through secure RPCs)
  const fetchSupabaseState = useCallback(async () => {
    if (!supabase) {
      setIsInitialLoading(false);
      setInitialLoadError(false);
      return null;
    }
    const reqVersion = mutationVersionRef.current;

    try {
      const { data, error } = await supabase
        .from(WHEEL_TABLE)
        .select('state')
        .eq('id', WHEEL_ROOM_ID)
        .maybeSingle();

      if (error) {
        console.error('[Supabase] Failed to fetch wheel_state:', error);
        setSyncStatus('error');
        if (!hasLoadedCloudRef.current) {
          setInitialLoadError(true);
        }
        return null;
      }

      hasLoadedCloudRef.current = true;
      setInitialLoadError(false);
      setSyncStatus('cloud');
      const normalized = data?.state
        ? normalizeSharedState(data.state)
        : DEFAULT_SHARED_STATE;

      if (reqVersion === mutationVersionRef.current) {
        applyAndCacheState(normalized);
      }
      return normalized;
    } catch (err) {
      console.error('[Supabase] Unexpected fetch error:', err);
      setSyncStatus('error');
      if (!hasLoadedCloudRef.current) {
        setInitialLoadError(true);
      }
      return null;
    } finally {
      setIsInitialLoading(false);
    }
  }, [applyAndCacheState]);

  const retryInitialLoad = useCallback(() => {
    setInitialLoadError(false);
    setIsInitialLoading(true);
    return fetchSupabaseState();
  }, [fetchSupabaseState]);

  // Subscribe to Supabase Realtime + backup polling + focus refetch ONLY after passing gate
  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let realtimeChannel = null;
    let backupTimer = null;

    if (isSupabaseConfigured) {
      setIsInitialLoading(true);
    }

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
  }, [enabled, fetchSupabaseState, applyAndCacheState]);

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

  // Admin-only RPC: Add participant (verified via p_admin_token in Postgres)
  const addParticipant = useCallback(
    async (rawName) => {
      const name = normalizeParticipantName(rawName);
      if (!name) return { ok: false, reason: 'empty' };

      mutationVersionRef.current += 1;

      if (supabase) {
        setApiLoadingText(`กำลังเพิ่มรายชื่อ "${name}"...`);
        try {
          const { data, error } = await supabase.rpc('admin_add_participant', {
            p_room_id: WHEEL_ROOM_ID,
            p_name: name,
            p_admin_token: adminToken,
          });

          if (error || !data) {
            console.error('[Supabase] admin_add_participant error:', error);
            const isPermError =
              error?.code === '42501' ||
              error?.message?.toLowerCase().includes('permission');
            return {
              ok: false,
              reason: isPermError ? 'unauthorized' : 'network_error',
            };
          }

          if (data.state) {
            applyAndCacheState(data.state);
          }
          return data;
        } finally {
          setApiLoadingText('');
        }
      }

      // Offline local fallback (only when Supabase is not configured)
      const latest = readLocalSharedState();
      if (isGameInProgressForParticipants(latest)) {
        return { ok: false, reason: 'game_in_progress' };
      }
      if (
        latest.participants.some(
          (p) =>
            normalizeParticipantName(p).toLowerCase() === name.toLowerCase()
        )
      ) {
        return { ok: false, reason: 'duplicate' };
      }
      applyAndCacheState({
        ...latest,
        participants: [...latest.participants, name],
      });
      return { ok: true, name };
    },
    [applyAndCacheState, adminToken]
  );

  // Admin-only RPC: Remove participant (verified via p_admin_token in Postgres)
  const removeParticipant = useCallback(
    async (name) => {
      mutationVersionRef.current += 1;

      if (supabase) {
        setApiLoadingText(`กำลังลบรายชื่อ "${name}"...`);
        try {
          const { data, error } = await supabase.rpc(
            'admin_remove_participant',
            {
              p_room_id: WHEEL_ROOM_ID,
              p_name: name,
              p_admin_token: adminToken,
            }
          );

          if (error || !data) {
            console.error('[Supabase] admin_remove_participant error:', error);
            const isPermError =
              error?.code === '42501' ||
              error?.message?.toLowerCase().includes('permission');
            return {
              ok: false,
              reason: isPermError ? 'unauthorized' : 'network_error',
            };
          }

          if (data.state) {
            applyAndCacheState(data.state);
          }
          if (data.ok && myIdentity === name) {
            try {
              sessionStorage.removeItem(SESSION_IDENTITY_KEY);
            } catch {
              // Ignore
            }
            setMyIdentityState(null);
          }
          return data;
        } finally {
          setApiLoadingText('');
        }
      }

      // Offline local fallback
      const latest = readLocalSharedState();
      if (isGameInProgressForParticipants(latest)) {
        return { ok: false, reason: 'game_in_progress' };
      }
      if (latest.participants.length <= 2) {
        return { ok: false, reason: 'min_participants' };
      }
      const nextAssignments = { ...latest.assignments };
      delete nextAssignments[name];
      const nextCareerAssignments = { ...(latest.careerAssignments || {}) };
      delete nextCareerAssignments[name];
      const nextGiftDraws = {};
      for (const [receiver, draw] of Object.entries(latest.giftDraws || {})) {
        if (receiver !== name && draw?.from !== name) {
          nextGiftDraws[receiver] = draw;
        }
      }
      const nextEliminated = latest.prizeEliminated.filter(
        (e) => e.name !== name
      );
      const nextWinner =
        latest.prizeWinner?.name === name ? null : latest.prizeWinner;

      applyAndCacheState({
        ...latest,
        participants: latest.participants.filter((p) => p !== name),
        assignments: nextAssignments,
        careerAssignments: nextCareerAssignments,
        giftDraws: nextGiftDraws,
        prizeEliminated: nextEliminated,
        prizeWinner: nextWinner,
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
    [applyAndCacheState, myIdentity, adminToken]
  );

  // Public RPC: Commit 1 color assignment per participant (atomic FOR UPDATE lock)
  const commitColorAssignment = useCallback(
    async (person, preferredColor) => {
      mutationVersionRef.current += 1;

      if (supabase) {
        setApiLoadingText(`กำลังบันทึกผลสุ่มสีของ "${person}"...`);
        try {
          const { data, error } = await supabase.rpc('commit_color_assignment', {
            p_room_id: WHEEL_ROOM_ID,
            p_person: person,
            p_preferred_color: preferredColor,
          });

          if (error || !data) {
            console.error('[Supabase] commit_color_assignment error:', error);
            return { ok: false, reason: 'network_error' };
          }

          if (data.state) {
            applyAndCacheState(data.state);
          }
          const wasFallbackColor = Boolean(
            data.ok &&
              preferredColor &&
              data.assignedColor &&
              resolveColorId(preferredColor) !==
                resolveColorId(data.assignedColor)
          );
          return { ...data, wasFallbackColor };
        } finally {
          setApiLoadingText('');
        }
      }

      // Offline local fallback
      const latest = readLocalSharedState();
      if (!latest.participants.includes(person)) {
        return { ok: false, reason: 'removed_participant' };
      }
      if (latest.assignments[person]) {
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

      applyAndCacheState({
        ...latest,
        assignments: {
          ...latest.assignments,
          [person]: finalColor,
        },
      });
      return {
        ok: true,
        assignedColor: finalColor,
        wasFallbackColor: Boolean(
          preferredColor &&
            resolveColorId(preferredColor) !== resolveColorId(finalColor)
        ),
      };
    },
    [applyAndCacheState]
  );

  // Public RPC: Commit 1 costume career per participant (atomic FOR UPDATE lock, 20-career unique pool)
  const commitCareerAssignment = useCallback(
    async (person, preferredCareer) => {
      mutationVersionRef.current += 1;

      if (supabase) {
        setApiLoadingText(`กำลังบันทึกผลสุ่มอาชีพของ "${person}"...`);
        try {
          const { data, error } = await supabase.rpc(
            'commit_career_assignment',
            {
              p_room_id: WHEEL_ROOM_ID,
              p_person: person,
              p_preferred_career: preferredCareer
                ? {
                    id: preferredCareer.id,
                    wheelLabel: preferredCareer.wheelLabel,
                    title: preferredCareer.title,
                  }
                : null,
            }
          );

          if (error || !data) {
            console.error('[Supabase] commit_career_assignment error:', error);
            return {
              ok: false,
              reason: isMissingRpcError(error)
                ? 'schema_outdated'
                : 'network_error',
            };
          }

          if (data.state) {
            applyAndCacheState(data.state);
          }
          const assignedCareer =
            enrichCareer(data.assignedCareer) || data.assignedCareer;
          const wasFallbackCareer = Boolean(
            data.ok &&
              preferredCareer &&
              assignedCareer &&
              resolveCareerId(preferredCareer) !==
                resolveCareerId(assignedCareer)
          );
          return { ...data, assignedCareer, wasFallbackCareer };
        } finally {
          setApiLoadingText('');
        }
      }

      // Offline local fallback
      const latest = readLocalSharedState();
      if (!latest.participants.includes(person)) {
        return { ok: false, reason: 'removed_participant' };
      }
      if (latest.careerAssignments?.[person]) {
        return {
          ok: false,
          reason: 'already_spun',
          assignedCareer: latest.careerAssignments[person],
        };
      }
      const available = getAvailableCareers(latest.careerAssignments);
      const preferredId = resolveCareerId(preferredCareer);
      const matchedPreferred = available.find((c) => c.id === preferredId);
      const finalCareer =
        matchedPreferred ||
        available[Math.floor(Math.random() * available.length)];

      const nextAssignments = { ...(latest.assignments || {}) };
      nextAssignments[person] = {
        ...(nextAssignments[person] || {}),
        career: {
          id: finalCareer.id,
          wheelLabel: finalCareer.wheelLabel,
          title: finalCareer.title,
        },
      };

      applyAndCacheState({
        ...latest,
        assignments: nextAssignments,
        careerAssignments: {
          ...(latest.careerAssignments || {}),
          [person]: finalCareer,
        },
      });
      return {
        ok: true,
        assignedCareer: finalCareer,
        wasFallbackCareer: Boolean(
          preferredCareer &&
            resolveCareerId(preferredCareer) !== resolveCareerId(finalCareer)
        ),
      };
    },
    [applyAndCacheState]
  );

  // Admin-only RPC: Reset all costume career assignments (for Admin testing)
  const resetCareers = useCallback(async () => {
    mutationVersionRef.current += 1;

    if (supabase) {
      setApiLoadingText('กำลังรีเซ็ตผลสุ่มอาชีพทั้งหมด...');
      try {
        const { data, error } = await supabase.rpc('admin_reset_careers', {
          p_room_id: WHEEL_ROOM_ID,
          p_admin_token: adminToken,
        });

        if (error || !data) {
          console.error('[Supabase] admin_reset_careers error:', error);
          if (isMissingRpcError(error)) {
            return { ok: false, reason: 'schema_outdated' };
          }
          const isPermError =
            error?.code === '42501' ||
            error?.message?.toLowerCase().includes('permission');
          return {
            ok: false,
            reason: isPermError ? 'unauthorized' : 'network_error',
          };
        }

        if (data.state) {
          applyAndCacheState(data.state);
        }
        return data;
      } finally {
        setApiLoadingText('');
      }
    }

    const latest = readLocalSharedState();
    applyAndCacheState({ ...latest, careerAssignments: {} });
    return { ok: true };
  }, [applyAndCacheState, adminToken]);

  // Admin-only RPC: Draw 1 gift for `receiver` (derangement-safe, zero deadlock)
  const commitGiftDraw = useCallback(
    async (receiver, preferredGiver) => {
      mutationVersionRef.current += 1;
      const time = formatThaiTime();

      if (supabase) {
        setApiLoadingText(`กำลังบันทึกผลจับของขวัญของ "${receiver}"...`);
        try {
          const { data, error } = await supabase.rpc(
            'admin_commit_gift_draw',
            {
              p_room_id: WHEEL_ROOM_ID,
              p_receiver: receiver,
              p_preferred_giver: preferredGiver || null,
              p_time: time,
              p_admin_token: adminToken,
            }
          );

          if (error || !data) {
            console.error('[Supabase] admin_commit_gift_draw error:', error);
            const isPermError =
              error?.code === '42501' ||
              error?.message?.toLowerCase().includes('permission');
            return {
              ok: false,
              reason: isPermError ? 'unauthorized' : 'network_error',
            };
          }

          if (data.state) {
            applyAndCacheState(data.state);
          }
          return data;
        } finally {
          setApiLoadingText('');
        }
      }

      // Offline local fallback
      const latest = readLocalSharedState();
      if (!latest.participants.includes(receiver)) {
        return { ok: false, reason: 'removed_participant' };
      }
      if (latest.giftDraws[receiver]) {
        return {
          ok: false,
          reason: 'already_drawn',
          draw: latest.giftDraws[receiver],
        };
      }
      const validGivers = getValidGiftGivers(
        latest.participants,
        latest.giftDraws,
        receiver
      );
      if (validGivers.length === 0) {
        return { ok: false, reason: 'no_gifts_left' };
      }
      const chosenGiver = validGivers.includes(preferredGiver)
        ? preferredGiver
        : validGivers[Math.floor(Math.random() * validGivers.length)];
      const draw = {
        from: chosenGiver,
        color: latest.assignments[chosenGiver] || null,
        time,
      };
      applyAndCacheState({
        ...latest,
        giftDraws: {
          ...latest.giftDraws,
          [receiver]: draw,
        },
      });
      return { ok: true, receiver, draw };
    },
    [applyAndCacheState, adminToken]
  );

  // Admin-only RPC: Reset all gift exchange draws (for Admin pre-party testing)
  const resetGiftDraws = useCallback(async () => {
    mutationVersionRef.current += 1;

    if (supabase) {
      setApiLoadingText('กำลังรีเซ็ตผลจับของขวัญทั้งหมด...');
      try {
        const { data, error } = await supabase.rpc('admin_reset_gift_draws', {
          p_room_id: WHEEL_ROOM_ID,
          p_admin_token: adminToken,
        });

        if (error || !data) {
          console.error('[Supabase] admin_reset_gift_draws error:', error);
          const isPermError =
            error?.code === '42501' ||
            error?.message?.toLowerCase().includes('permission');
          return {
            ok: false,
            reason: isPermError ? 'unauthorized' : 'network_error',
          };
        }

        if (data.state) {
          applyAndCacheState(data.state);
        }
        return data;
      } finally {
        setApiLoadingText('');
      }
    }

    const latest = readLocalSharedState();
    applyAndCacheState({ ...latest, giftDraws: {} });
    return { ok: true };
  }, [applyAndCacheState, adminToken]);

  // Admin-only RPC: Reset Grand Prize board (eliminated list & winner only)
  const resetPrize = useCallback(async () => {
    mutationVersionRef.current += 1;

    if (supabase) {
      setApiLoadingText('กำลังรีเซ็ตผลรางวัลใหญ่พิเศษ...');
      try {
        const { data, error } = await supabase.rpc('admin_reset_prize', {
          p_room_id: WHEEL_ROOM_ID,
          p_admin_token: adminToken,
        });

        if (error || !data) {
          console.error('[Supabase] admin_reset_prize error:', error);
          if (isMissingRpcError(error)) {
            return { ok: false, reason: 'schema_outdated' };
          }
          const isPermError =
            error?.code === '42501' ||
            error?.message?.toLowerCase().includes('permission');
          return {
            ok: false,
            reason: isPermError ? 'unauthorized' : 'network_error',
          };
        }

        if (data.state) {
          applyAndCacheState(data.state);
        }
        return data;
      } finally {
        setApiLoadingText('');
      }
    }

    const latest = readLocalSharedState();
    applyAndCacheState({ ...latest, prizeEliminated: [], prizeWinner: null });
    return { ok: true };
  }, [applyAndCacheState, adminToken]);

  // Public RPC: Eliminate 1 participant in Grand Prize mode (server time-lock + FOR UPDATE lock)
  const eliminatePrizeParticipant = useCallback(
    async (eliminatedName, { isTestUnlocked = false } = {}) => {
      mutationVersionRef.current += 1;

      const current = sharedStateRef.current;
      const eliminatedSet = new Set(current.prizeEliminated.map((e) => e.name));
      const survivorsBefore = current.participants.filter(
        (p) => !eliminatedSet.has(p)
      );
      const maxRound = current.prizeEliminated.reduce(
        (max, item) => Math.max(max, Number(item?.round) || 0),
        0
      );
      const round = maxRound + 1;
      const isLastElimination = survivorsBefore.length === 2;
      const usedTitles = current.prizeEliminated.map((e) => e.roastTitle);
      const roast = pickEliminationRoast({
        round,
        isLastElimination,
        usedTitles,
      });
      const time = formatThaiTime();

      if (supabase) {
        setApiLoadingText('กำลังบันทึกผลคัดออกรางวัลใหญ่พิเศษ...');
        try {
          const { data, error } = await supabase.rpc(
            'eliminate_prize_participant',
            {
              p_room_id: WHEEL_ROOM_ID,
              p_eliminated_name: eliminatedName,
              p_roast: roast,
              p_time: time,
              p_admin_token: adminToken || null,
              p_test_unlock: Boolean(isTestUnlocked),
            }
          );

          if (error || !data) {
            console.error(
              '[Supabase] eliminate_prize_participant error:',
              error
            );
            return {
              ok: false,
              reason: isMissingRpcError(error)
                ? 'schema_outdated'
                : 'network_error',
            };
          }

          if (data.state) {
            applyAndCacheState(data.state);
          }
          return data;
        } finally {
          setApiLoadingText('');
        }
      }

      // Offline local fallback
      const latest = readLocalSharedState();
      if (latest.prizeWinner) {
        return { ok: false, reason: 'already_finished' };
      }
      const latestElimSet = new Set(latest.prizeEliminated.map((e) => e.name));
      const latestSurvivors = latest.participants.filter(
        (p) => !latestElimSet.has(p)
      );
      if (latestSurvivors.length <= 1) {
        return { ok: false, reason: 'already_finished' };
      }
      if (!latestSurvivors.includes(eliminatedName)) {
        return { ok: false, reason: 'already_eliminated' };
      }

      const survivorsAfter = latestSurvivors.filter(
        (p) => p !== eliminatedName
      );
      const latestMaxRound = latest.prizeEliminated.reduce(
        (max, item) => Math.max(max, Number(item?.round) || 0),
        0
      );
      const entry = {
        round: latestMaxRound + 1,
        name: eliminatedName,
        time,
        roastBadge: roast.badge,
        roastTitle: roast.title,
        roastBody: roast.body,
      };
      const finalWinner =
        survivorsAfter.length === 1
          ? { name: survivorsAfter[0], time }
          : null;

      applyAndCacheState({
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
    [applyAndCacheState, adminToken]
  );

  // Public RPC: Increment host motorcycle rev counter atomically (monotonically safe during bursts)
  const incrementHostRev = useCallback(async () => {
    mutationVersionRef.current += 1;
    pendingRevCallsRef.current += 1;
    setSharedState((prev) => ({
      ...prev,
      hostRevCount: (prev.hostRevCount || 0) + 1,
    }));

    if (supabase) {
      try {
        const { data, error } = await supabase.rpc('increment_host_rev', {
          p_room_id: WHEEL_ROOM_ID,
        });
        pendingRevCallsRef.current = Math.max(
          0,
          pendingRevCallsRef.current - 1
        );
        if (!error && data?.state) {
          applyAndCacheState(data.state);
          return data.hostRevCount;
        }
        return sharedStateRef.current.hostRevCount;
      } catch {
        pendingRevCallsRef.current = Math.max(
          0,
          pendingRevCallsRef.current - 1
        );
        return sharedStateRef.current.hostRevCount;
      }
    }

    pendingRevCallsRef.current = Math.max(0, pendingRevCallsRef.current - 1);
    const latest = readLocalSharedState();
    const nextCount = (latest.hostRevCount || 0) + 1;
    applyAndCacheState({
      ...latest,
      hostRevCount: nextCount,
    });
    return nextCount;
  }, [applyAndCacheState]);

  const canPersonSpinColor = useCallback((person) => {
    if (!person) return false;
    const current = sharedStateRef.current;
    return current.participants.includes(person) && !current.assignments[person];
  }, []);

  const canPersonSpinCareer = useCallback((person) => {
    if (!person) return false;
    const current = sharedStateRef.current;
    return (
      current.participants.includes(person) &&
      !current.careerAssignments?.[person]
    );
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

  const isParticipantMutationLocked =
    isGameInProgressForParticipants(sharedState);

  return {
    participants: sharedState.participants,
    assignments: sharedState.assignments,
    careerAssignments: sharedState.careerAssignments,
    giftDraws: sharedState.giftDraws,
    prizeEliminated: sharedState.prizeEliminated,
    prizeWinner: sharedState.prizeWinner,
    prizeUnlockAt: sharedState.prizeUnlockAt,
    hostRevCount: sharedState.hostRevCount,
    syncStatus,
    isInitialLoading,
    initialLoadError,
    retryInitialLoad,
    apiLoadingText,
    isParticipantMutationLocked,
    myIdentity,
    setMyIdentity,
    addParticipant,
    removeParticipant,
    commitColorAssignment,
    commitCareerAssignment,
    resetCareers,
    commitGiftDraw,
    resetGiftDraws,
    resetPrize,
    eliminatePrizeParticipant,
    incrementHostRev,
    canPersonSpinColor,
    canPersonSpinCareer,
    canSpinPrize,
  };
}
