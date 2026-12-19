import { inStrikeArc } from './swing';

/** Schild: Angriffe aus diesem Winkel (Cosinus des halben Winkels) werden abgefangen. */
export const BLOCK_MIN_COS = 0.3;
/** Laufen mit gehaltenem Schild, relativ zur normalen Geschwindigkeit. */
export const BLOCK_SPEED_FACTOR = 0.5;

/** Kommt der Angriff von vorn (aus Sicht der Figur mit `yaw`)? */
export function isBlockedFrom(
  yaw: number,
  px: number,
  pz: number,
  ax: number,
  az: number,
): boolean {
  return inStrikeArc(px, pz, yaw, ax, az, Number.POSITIVE_INFINITY, BLOCK_MIN_COS);
}

/** Reichweite, in der ein Ziel angevisiert wird, und Reichweite, ab der die Sperre bricht (m). */
export const LOCK_RANGE = 12;
export const LOCK_BREAK_RANGE = 20;

/** Index des nächsten Punktes innerhalb `range`, oder -1. Nur lebende Punkte zählen. */
export function nearestIndex(
  px: number,
  pz: number,
  points: readonly { x: number; z: number; alive: boolean }[],
  range: number,
): number {
  let best = -1;
  let bestDist = range;
  points.forEach((p, i) => {
    if (!p.alive) return;
    const d = Math.hypot(p.x - px, p.z - pz);
    if (d <= bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}
