import { DEFAULT_PARTICIPANTS, STORAGE_KEY } from '../constants/gameData';
import { supabase, WHEEL_ROOM_ID, WHEEL_TABLE } from '../lib/supabaseClient';

function readLocalSummary() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const total = Array.isArray(parsed.participants)
        ? parsed.participants.length
        : DEFAULT_PARTICIPANTS.length;
      const assigned =
        parsed.assignments && typeof parsed.assignments === 'object'
          ? Object.values(parsed.assignments).filter(
              (v) =>
                v && typeof v === 'object' && typeof v.id === 'string' && v.id
            ).length
          : 0;
      return {
        ok: true,
        totalParticipants: total,
        assignedCount: assigned,
        remainingToSpin: Math.max(0, total - assigned),
        hostRevCount:
          typeof parsed.hostRevCount === 'number' ? parsed.hostRevCount : 0,
      };
    }
  } catch {
    // Ignore
  }
  return {
    ok: true,
    totalParticipants: DEFAULT_PARTICIPANTS.length,
    assignedCount: 0,
    remainingToSpin: DEFAULT_PARTICIPANTS.length,
    hostRevCount: 0,
  };
}

/**
 * Fetches live party participant count via GET /api/party-summary (without exposing names).
 * Falls back cleanly to Supabase RPC/count on localhost dev and localStorage when offline.
 */
export async function fetchPartySummary() {
  // 1. Try real GET /api/party-summary endpoint (active on Vercel Production & Preview)
  try {
    const res = await fetch(`/api/party-summary?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      if (data?.ok && typeof data.totalParticipants === 'number') {
        return data;
      }
    }
  } catch {
    // Continue to Supabase fallback (e.g. localhost Vite dev)
  }

  // 2. Fallback: Supabase safe RPC (localhost Vite dev)
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('get_party_summary', {
        p_room_id: WHEEL_ROOM_ID,
      });
      if (!error && data?.ok && typeof data.totalParticipants === 'number') {
        return data;
      }
    } catch {
      // Ignore and try table count fallback
    }

    try {
      const { data, error } = await supabase
        .from(WHEEL_TABLE)
        .select('state')
        .eq('id', WHEEL_ROOM_ID)
        .maybeSingle();
      if (!error && data?.state) {
        const total = Array.isArray(data.state.participants)
          ? data.state.participants.length
          : DEFAULT_PARTICIPANTS.length;
        const assigned =
          data.state.assignments && typeof data.state.assignments === 'object'
            ? Object.values(data.state.assignments).filter(
                (v) =>
                  v &&
                  typeof v === 'object' &&
                  typeof v.id === 'string' &&
                  v.id
              ).length
            : 0;
        return {
          ok: true,
          totalParticipants: total,
          assignedCount: assigned,
          remainingToSpin: Math.max(0, total - assigned),
          hostRevCount:
            typeof data.state.hostRevCount === 'number'
              ? data.state.hostRevCount
              : 0,
        };
      }
    } catch {
      // Ignore
    }
  }

  // 3. Offline localStorage fallback
  return readLocalSummary();
}
