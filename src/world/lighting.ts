/** Richtung der Sonne, vom Ziel aus gesehen (m). Bestimmt die Schattenrichtung. */
export const SUN_OFFSET = { x: 60, y: 120, z: 40 } as const;

/** Halbe Kantenlänge des Schattenbereichs um den Spieler (m). */
export const SHADOW_HALF_EXTENT = 30;

/**
 * Sonnenposition für einen Schattenbereich um `target`. Die Sonne bleibt auf fester
 * Richtung, wandert aber mit dem Spieler, damit der Schatten dort scharf ist, wo man steht.
 */
export function sunPositionFor(target: { x: number; y: number; z: number }): {
  x: number;
  y: number;
  z: number;
} {
  return {
    x: target.x + SUN_OFFSET.x,
    y: target.y + SUN_OFFSET.y,
    z: target.z + SUN_OFFSET.z,
  };
}
