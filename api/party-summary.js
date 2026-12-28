const ROOM_ID = 'new_year_2026';

function getSupabaseRestConfig() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

export default async function handler(req, res) {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, reason: 'method_not_allowed' });
  }

  const config = getSupabaseRestConfig();
  if (!config) {
    return res.status(503).json({
      ok: false,
      reason: 'supabase_not_configured',
    });
  }

  try {
    // 1. Prefer safe aggregate RPC (never returns participant names to outsiders)
    const rpcRes = await fetch(
      `${config.url}/rest/v1/rpc/get_party_summary`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_room_id: ROOM_ID }),
      }
    );

    if (rpcRes.ok) {
      const summary = await rpcRes.json();
      if (summary && typeof summary.totalParticipants === 'number') {
        return res.status(200).json({
          ok: true,
          source: 'api_rpc',
          ...summary,
        });
      }
    }

    // 2. Fallback: read wheel_state server-side and strip ALL names before responding!
    const tableRes = await fetch(
      `${config.url}/rest/v1/wheel_state?id=eq.${ROOM_ID}&select=state`,
      {
        method: 'GET',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
        },
      }
    );

    if (!tableRes.ok) {
      return res.status(502).json({ ok: false, reason: 'upstream_error' });
    }

    const rows = await tableRes.json();
    const state = rows?.[0]?.state || {};
    const totalParticipants = Array.isArray(state.participants)
      ? state.participants.length
      : 9;
    const assignedCount =
      state.assignments && typeof state.assignments === 'object'
        ? Object.values(state.assignments).filter(
            (v) => v && typeof v === 'object' && typeof v.id === 'string' && v.id
          ).length
        : 0;
    const hostRevCount =
      typeof state.hostRevCount === 'number' ? state.hostRevCount : 0;

    return res.status(200).json({
      ok: true,
      source: 'api_table_count',
      totalParticipants,
      assignedCount,
      remainingToSpin: Math.max(0, totalParticipants - assignedCount),
      hostRevCount,
    });
  } catch (err) {
    console.error('[api/party-summary] Error:', err);
    return res.status(500).json({ ok: false, reason: 'server_error' });
  }
}
