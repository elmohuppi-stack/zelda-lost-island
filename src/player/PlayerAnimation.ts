import type { BodyState } from './PlayerMovement';

/** Zustände der Figur. Die Pose dazu berechnet `heroPose.ts`. */
export type AnimState =
  'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land' | 'attack' | 'roll';

/** Schwelle für Gehen (m/s), oberhalb davon gilt Rennen. */
export const RUN_THRESHOLD = 4.5;
/** Ab dieser Geschwindigkeit (m/s) wird eine Bewegung als Gehen erkannt. */
export const MOVE_THRESHOLD = 0.3;

/** Bestimmt den Animationszustand aus Körperdaten. Reine Funktion. */
export function selectAnimState(body: BodyState): AnimState {
  if (body.landTimer > 0 && body.grounded) return 'land';
  if (!body.grounded) return body.vy > 0 ? 'jump' : 'fall';
  const speed = Math.hypot(body.vx, body.vz);
  if (speed < MOVE_THRESHOLD) return 'idle';
  return speed > RUN_THRESHOLD ? 'run' : 'walk';
}
