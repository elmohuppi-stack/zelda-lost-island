import type { BodyState } from './PlayerMovement';

/** Zustände der Figur. Entsprechen den Animationen aus GDD 3.1, ohne Kampf (Phase 4). */
export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

export const ANIM_STATES: readonly AnimState[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'fall',
  'land',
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
 * Zuordnung Zustand → Clip. Walk und Run nutzen vorläufig denselben Clip
 * (Walk_Carry_Loop), weil die Bibliothek UAL2 keinen einfachen Lauf enthält.
 * Dafür fehlt UAL1 (Locomotion); siehe ASSET_LICENSES.md, sobald geladen.
 */
export const CLIP_FOR_STATE: Record<AnimState, ClipChoice> = {
  idle: { clip: 'Idle_FoldArms_Loop', once: false, timeScale: 1 },
  walk: { clip: 'Walk_Carry_Loop', once: false, timeScale: 1 },
  run: { clip: 'Walk_Carry_Loop', once: false, timeScale: 1.5 },
  jump: { clip: 'NinjaJump_Start', once: true, timeScale: 1 },
  fall: { clip: 'NinjaJump_Idle_Loop', once: false, timeScale: 1 },
  land: { clip: 'NinjaJump_Land', once: true, timeScale: 1 },
};

/** Bestimmt den Animationszustand aus Körperdaten. Reine Funktion. */
export function selectAnimState(body: BodyState): AnimState {
  if (body.landTimer > 0 && body.grounded) return 'land';
  if (!body.grounded) return body.vy > 0 ? 'jump' : 'fall';
  const speed = Math.hypot(body.vx, body.vz);
  if (speed < MOVE_THRESHOLD) return 'idle';
  return speed > RUN_THRESHOLD ? 'run' : 'walk';
}
