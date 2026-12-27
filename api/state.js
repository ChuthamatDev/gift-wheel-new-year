import {
  ALL_COLORS,
  DEFAULT_PARTICIPANTS,
  getAvailableColors,
  resolveColorId,
} from '../src/constants/gameData.js';
import { pickEliminationRoast } from '../src/constants/roastMessages.js';

const REDIS_STATE_KEY = 'ny_gift_wheel:shared_state_v2';

const DEFAULT_SHARED_STATE = {
  participants: DEFAULT_PARTICIPANTS,
  assignments: {},
  prizeEliminated: [],
  prizeWinner: null,
  hostRevCount: 0,
  updatedAt: 0,
};

function getRedisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisCommand(config, commandArgs) {
  const response = await fetch(config.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commandArgs),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Upstash Redis error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(`Upstash Redis command error: ${data.error}`);
  }
  return data.result;
}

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

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SHARED_STATE, participants: [...DEFAULT_PARTICIPANTS] };
  }
  return {
    participants:
      Array.isArray(raw.participants) && raw.participants.length > 0
        ? raw.participants
        : [...DEFAULT_PARTICIPANTS],
    assignments: normalizeAssignments(raw.assignments),
    prizeEliminated: Array.isArray(raw.prizeEliminated)
      ? raw.prizeEliminated
      : [],
    prizeWinner:
      raw.prizeWinner && typeof raw.prizeWinner === 'object'
        ? {
            name: raw.prizeWinner.name,
            time: raw.prizeWinner.time,
          }
        : null,
    hostRevCount:
      typeof raw.hostRevCount === 'number' &&
      Number.isFinite(raw.hostRevCount) &&
      raw.hostRevCount >= 0
        ? Math.floor(raw.hostRevCount)
        : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

async function readStateFromRedis(config) {
  const rawStr = await redisCommand(config, ['GET', REDIS_STATE_KEY]);
  if (!rawStr) {
    return { ...DEFAULT_SHARED_STATE, participants: [...DEFAULT_PARTICIPANTS] };
  }
  try {
    return normalizeState(JSON.parse(rawStr));
  } catch {
    return { ...DEFAULT_SHARED_STATE, participants: [...DEFAULT_PARTICIPANTS] };
  }
}

async function writeStateToRedis(config, state) {
  const next = { ...state, updatedAt: Date.now() };
  await redisCommand(config, ['SET', REDIS_STATE_KEY, JSON.stringify(next)]);
  return next;
}

function formatThaiTime() {
  return new Date().toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Bangkok',
  });
}

function setNoCacheHeaders(res) {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

export default async function handler(req, res) {
  setNoCacheHeaders(res);

  const config = getRedisConfig();
  if (!config) {
    return res.status(503).json({
      ok: false,
      reason: 'redis_not_configured',
      message:
        'Upstash Redis is not configured yet. Connect Upstash Redis in Vercel Storage.',
    });
  }

  try {
    if (req.method === 'GET') {
      const state = await readStateFromRedis(config);
      return res.status(200).json({ ok: true, storage: 'redis', state });
    }

    if (req.method === 'POST') {
      const body =
        typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const { action } = body;

      const latest = await readStateFromRedis(config);

      if (action === 'addParticipant') {
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name || name.length > 24) {
          return res.status(200).json({ ok: false, reason: 'empty', state: latest });
        }
        if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
          return res
            .status(200)
            .json({ ok: false, reason: 'prize_started', state: latest });
        }
        if (latest.participants.includes(name)) {
          return res
            .status(200)
            .json({ ok: false, reason: 'duplicate', state: latest });
        }

        const saved = await writeStateToRedis(config, {
          ...latest,
          participants: [...latest.participants, name],
        });
        return res.status(200).json({ ok: true, name, state: saved });
      }

      if (action === 'removeParticipant') {
        const name = typeof body.name === 'string' ? body.name : '';
        if (latest.prizeEliminated.length > 0 || latest.prizeWinner) {
          return res
            .status(200)
            .json({ ok: false, reason: 'prize_started', state: latest });
        }
        if (latest.participants.length <= 2) {
          return res
            .status(200)
            .json({ ok: false, reason: 'min_participants', state: latest });
        }
        if (!latest.participants.includes(name)) {
          return res
            .status(200)
            .json({ ok: false, reason: 'not_found', state: latest });
        }

        const nextAssignments = { ...latest.assignments };
        delete nextAssignments[name];

        const saved = await writeStateToRedis(config, {
          ...latest,
          participants: latest.participants.filter((p) => p !== name),
          assignments: nextAssignments,
        });
        return res.status(200).json({ ok: true, state: saved });
      }

      if (action === 'commitColor') {
        const { person, preferredColor } = body;
        if (!person || !latest.participants.includes(person)) {
          return res
            .status(200)
            .json({ ok: false, reason: 'removed_participant', state: latest });
        }
        if (latest.assignments[person]) {
          return res.status(200).json({
            ok: false,
            reason: 'already_spun',
            assignedColor: latest.assignments[person],
            state: latest,
          });
        }

        const available = getAvailableColors(latest.assignments);
        const preferredId = resolveColorId(preferredColor);
        const matchedPreferred = available.find((c) => c.id === preferredId);
        const finalColor =
          matchedPreferred ||
          available[Math.floor(Math.random() * available.length)];

        const saved = await writeStateToRedis(config, {
          ...latest,
          assignments: {
            ...latest.assignments,
            [person]: finalColor,
          },
        });
        return res
          .status(200)
          .json({ ok: true, assignedColor: finalColor, state: saved });
      }

      if (action === 'eliminatePrize') {
        const { eliminatedName } = body;
        if (latest.prizeWinner) {
          return res
            .status(200)
            .json({ ok: false, reason: 'already_finished', state: latest });
        }

        const eliminatedSet = new Set(latest.prizeEliminated.map((e) => e.name));
        const survivorsBefore = latest.participants.filter(
          (p) => !eliminatedSet.has(p)
        );
        if (survivorsBefore.length <= 1) {
          return res
            .status(200)
            .json({ ok: false, reason: 'already_finished', state: latest });
        }
        if (!survivorsBefore.includes(eliminatedName)) {
          return res
            .status(200)
            .json({ ok: false, reason: 'already_eliminated', state: latest });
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

        const saved = await writeStateToRedis(config, {
          ...latest,
          prizeEliminated: [entry, ...latest.prizeEliminated],
          prizeWinner: finalWinner,
        });

        return res.status(200).json({
          ok: true,
          entry,
          finalWinner,
          survivorsLeft: survivorsAfter.length,
          state: saved,
        });
      }

      if (action === 'revHost') {
        const nextCount = (latest.hostRevCount || 0) + 1;
        const saved = await writeStateToRedis(config, {
          ...latest,
          hostRevCount: nextCount,
        });
        return res
          .status(200)
          .json({ ok: true, hostRevCount: nextCount, state: saved });
      }

      return res.status(400).json({ ok: false, reason: 'unknown_action' });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, reason: 'method_not_allowed' });
  } catch (err) {
    console.error('[api/state] Error:', err);
    return res.status(500).json({
      ok: false,
      reason: 'server_error',
      message: err?.message || 'Internal server error',
    });
  }
}
