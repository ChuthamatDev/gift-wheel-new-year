export const DEFAULT_PARTICIPANTS = [
  'ตี๋',
  'ฟิว',
  'ต่อ',
  'ไนท์',
  'แป๊บ',
  'ฟ้า',
  'แพรว',
  'ป๋อ',
  'โบ้',
];

export const EVENT_INFO = {
  venue: 'บ้านแปดอุ้ม ต.โดมประดิษฐ์ อ.น้ำยืน',
  hostLabel: '@minari01_',
  hostUrl: 'https://www.instagram.com/minari01_/',
};

export const ALL_COLORS = [
  { id: 'red', name: 'สีแดง', hex: '#DC2626', text: '#FFFFFF' },
  { id: 'blue_primary', name: 'สีน้ำเงิน', hex: '#1D4ED8', text: '#FFFFFF' },
  { id: 'yellow', name: 'สีเหลือง', hex: '#EAB308', text: '#18181B' },
  { id: 'green', name: 'สีเขียว', hex: '#16A34A', text: '#FFFFFF' },
  { id: 'orange', name: 'สีส้ม', hex: '#EA580C', text: '#FFFFFF' },
  { id: 'purple', name: 'สีม่วง', hex: '#9333EA', text: '#FFFFFF' },
  { id: 'pink', name: 'สีชมพู', hex: '#DB2777', text: '#FFFFFF' },
  { id: 'sky', name: 'สีฟ้า', hex: '#0284C7', text: '#FFFFFF' },
  { id: 'white', name: 'สีขาว', hex: '#FFFFFF', text: '#18181B' },
  { id: 'black', name: 'สีดำ', hex: '#18181B', text: '#FFFFFF' },
  { id: 'brown', name: 'สีน้ำตาล', hex: '#92400E', text: '#FFFFFF' },
  { id: 'gray', name: 'สีเทา', hex: '#64748B', text: '#FFFFFF' },
];

/**
 * Normalizes legacy color assignments (e.g. old id 'blue' for 'สีฟ้า') to current ALL_COLORS entries.
 */
export function resolveColorId(assigned) {
  if (!assigned) return null;
  if (ALL_COLORS.some((c) => c.id === assigned.id)) return assigned.id;
  const byName = ALL_COLORS.find((c) => c.name === assigned.name);
  return byName ? byName.id : null;
}

/**
 * Returns colors with the lowest usage count so 1-12 people get unique colors,
 * and 13+ people cycle fairly without running out of colors.
 */
export function getAvailableColors(assignments) {
  const usage = {};
  for (const c of ALL_COLORS) {
    usage[c.id] = 0;
  }
  for (const assigned of Object.values(assignments)) {
    const resolvedId = resolveColorId(assigned);
    if (resolvedId && usage[resolvedId] !== undefined) {
      usage[resolvedId] += 1;
    }
  }
  const minUsage = Math.min(...Object.values(usage));
  return ALL_COLORS.filter((c) => usage[c.id] === minUsage);
}

export const PRIZE_SLICE_COLORS = [
  { hex: '#DC2626', text: '#FFFFFF' },
  { hex: '#1D4ED8', text: '#FFFFFF' },
  { hex: '#CA8A04', text: '#FFFFFF' },
  { hex: '#16A34A', text: '#FFFFFF' },
  { hex: '#EA580C', text: '#FFFFFF' },
  { hex: '#9333EA', text: '#FFFFFF' },
  { hex: '#DB2777', text: '#FFFFFF' },
  { hex: '#0284C7', text: '#FFFFFF' },
  { hex: '#0D9488', text: '#FFFFFF' },
  { hex: '#4F46E5', text: '#FFFFFF' },
  { hex: '#92400E', text: '#FFFFFF' },
  { hex: '#475569', text: '#FFFFFF' },
];

export const STORAGE_KEY = 'ny_gift_wheel_shared_v2';
export const SOUND_STORAGE_KEY = 'ny_gift_wheel_sound_v1';
export const SESSION_IDENTITY_KEY = 'ny_gift_wheel_tab_identity_v2';
export const SESSION_GATE_PASSED_KEY = 'ny_gift_wheel_gate_passed_v1';
export const CHANNEL_NAME = 'ny_gift_wheel_sync_channel';

/**
 * Normalizes participant names (trims edges and collapses repeated spaces).
 */
export function normalizeParticipantName(rawName) {
  return String(rawName ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Checks whether participant mutations (add/remove) are locked because
 * Gift Exchange or Grand Prize elimination has already begun.
 * (Color assignments alone do NOT lock participant changes.)
 */
export function isGameInProgressForParticipants(state) {
  if (!state || typeof state !== 'object') return false;
  const hasGiftDraws =
    state.giftDraws && Object.keys(state.giftDraws).length > 0;
  const hasPrizeEliminations =
    Array.isArray(state.prizeEliminated) && state.prizeEliminated.length > 0;
  const hasPrizeWinner = Boolean(
    state.prizeWinner && typeof state.prizeWinner === 'object'
  );
  return Boolean(hasGiftDraws || hasPrizeEliminations || hasPrizeWinner);
}

/**
 * Computes valid gift givers for `receiver` while guaranteeing zero Secret Santa deadlock
 * (neither `receiver` nor the final remaining receiver can ever be forced to draw their own gift).
 */
export function getValidGiftGivers(participants, giftDraws, receiver) {
  if (!receiver || !participants.includes(receiver) || giftDraws[receiver]) {
    return [];
  }

  const usedGivers = new Set(
    Object.values(giftDraws)
      .map((d) => d?.from)
      .filter(Boolean)
  );

  const undrawnOthers = participants.filter(
    (p) => p !== receiver && !giftDraws[p]
  );

  const valid = participants.filter(
    (p) => p !== receiver && !usedGivers.has(p)
  );

  // Deadlock prevention: when 1 other undrawn receiver remains and their own gift is still in the pool,
  // current receiver MUST draw that person's gift so the last person is never left with their own.
  if (undrawnOthers.length === 1 && valid.includes(undrawnOthers[0])) {
    return [undrawnOthers[0]];
  }

  return valid;
}
