import type { BodyState } from './PlayerMovement';

/** Zustände der Figur. Entsprechen den Animationen aus GDD 3.1, ohne Kampf (Phase 4). */
export type AnimState =
  'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land' | 'attack' | 'roll';

export const ANIM_STATES: readonly AnimState[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'fall',
  'land',
  'attack',
  'roll',
];

/** Schwelle für Gehen (m/s), oberhalb davon gilt Rennen. */
export const RUN_THRESHOLD = 4.5;
/** Ab dieser Geschwindigkeit (m/s) wird eine Bewegung als Gehen erkannt. */
export const MOVE_THRESHOLD = 0.3;

/** Clip aus der Animationsbibliothek, der einen Zustand darstellt. */
export interface ClipChoice {
  /** Name des Clips in der glTF-Datei. */
  clip: string;
  /** Einmal abspielen und auf dem letzten Bild stehen bleiben. */
  once: boolean;
  /** Abspieltempo. */
  timeScale: number;
}

/**
 * Zuordnung Zustand → Clip aus der UAL1-Bibliothek (Standard, ohne Root Motion).
 */
export const CLIP_FOR_STATE: Record<AnimState, ClipChoice> = {
  idle: { clip: 'Idle_Loop', once: false, timeScale: 1 },
  walk: { clip: 'Walk_Loop', once: false, timeScale: 1 },
  run: { clip: 'Jog_Fwd_Loop', once: false, timeScale: 1 },
  jump: { clip: 'Jump_Start', once: true, timeScale: 1 },
  fall: { clip: 'Jump_Loop', once: false, timeScale: 1 },
  land: { clip: 'Jump_Land', once: true, timeScale: 1 },
  attack: { clip: 'Sword_Attack', once: true, timeScale: 1 },
  roll: { clip: 'Roll', once: true, timeScale: 1 },
};

/** Bestimmt den Animationszustand aus Körperdaten. Reine Funktion. */
export function selectAnimState(body: BodyState): AnimState {
  if (body.landTimer > 0 && body.grounded) return 'land';
  if (!body.grounded) return body.vy > 0 ? 'jump' : 'fall';
  const speed = Math.hypot(body.vx, body.vz);
  if (speed < MOVE_THRESHOLD) return 'idle';
  return speed > RUN_THRESHOLD ? 'run' : 'walk';
}
