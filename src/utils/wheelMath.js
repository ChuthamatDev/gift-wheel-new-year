const TWO_PI = 2 * Math.PI;
const POINTER_ANGLE = 1.5 * Math.PI; // Top 12 o'clock pointer

export function getIndexAtPointer(rotation, count) {
  if (count <= 0) return -1;
  const arc = TWO_PI / count;
  const normalizedRot = ((rotation % TWO_PI) + TWO_PI) % TWO_PI;
  const relAngle = (POINTER_ANGLE - normalizedRot + TWO_PI) % TWO_PI;
  return Math.floor(relAngle / arc) % count;
}

/**
 * Computes a target rotation that always lands strictly inside the middle 50%
 * (25%–75%) of `targetIndex`, preventing pointer ambiguity on slice borders/pins.
 */
export function computeSafeTargetRotation({
  startRot,
  count,
  targetIndex,
  extraSpins = 6,
  jitter = Math.random(),
}) {
  if (count <= 0) return startRot;
  const safeIndex = ((targetIndex % count) + count) % count;
  const arc = TWO_PI / count;
  const clampedJitter = Math.min(Math.max(jitter, 0), 1);
  const innerOffset = (0.25 + clampedJitter * 0.5) * arc;
  const desiredMod =
    (((POINTER_ANGLE - safeIndex * arc - innerOffset) % TWO_PI) + TWO_PI) %
    TWO_PI;
  const currentMod = ((startRot % TWO_PI) + TWO_PI) % TWO_PI;
  const deltaMod = (((desiredMod - currentMod) % TWO_PI) + TWO_PI) % TWO_PI;
  return startRot + extraSpins * TWO_PI + deltaMod;
}
