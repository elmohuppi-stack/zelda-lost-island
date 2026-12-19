/** Kameraabstand (m), ab dem die Figur voll sichtbar ist, und unterhalb dessen sie ausgeblendet ist. */
export const FIGURE_FADE = { far: 2.0, near: 0.8, minOpacity: 0.2 } as const;

/**
 * Deckkraft der Figur abhängig vom Kameraabstand: ab `far` voll sichtbar,
 * unter `near` auf `minOpacity`, dazwischen linear. Damit verdeckt die Figur nicht die Sicht.
 */
export function figureOpacity(
  distance: number,
  near: number = FIGURE_FADE.near,
  far: number = FIGURE_FADE.far,
  minOpacity: number = FIGURE_FADE.minOpacity,
): number {
  if (far <= near) return 1;
  const t = Math.min(Math.max((distance - near) / (far - near), 0), 1);
  return minOpacity + (1 - minOpacity) * t;
}
