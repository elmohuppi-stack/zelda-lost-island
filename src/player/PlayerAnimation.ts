import type { BodyState } from './PlayerMovement';

/** Zustände der Figur. Entsprechen den Animationen aus GDD 3.1, ohne Kampf (Phase 4). */
export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

/** Schwelle für Gehen (m/s), oberhalb davon gilt Rennen. */
export const RUN_THRESHOLD = 4.5;
/** Ab dieser Geschwindigkeit (m/s) wird eine Bewegung als Gehen erkannt. */
export const MOVE_THRESHOLD = 0.3;

/** Gelenkwinkel (Radiant) und Skalierung des Körpers, die die Figur darstellt. */
export interface Pose {
  armL: number;
  armR: number;
  armSpreadL: number;
  armSpreadR: number;
  legL: number;
  legR: number;
  /** Vorbeugen des Oberkörpers. */
  lean: number;
  /** Vertikales Wippen des Körpers. */
  bob: number;
  /** Stauchung bei der Landung (1 = normal). */
  squash: number;
}

export const REST_POSE: Pose = {
  armL: 0,
  armR: 0,
  armSpreadL: 0,
  armSpreadR: 0,
  legL: 0,
  legR: 0,
  lean: 0,
  bob: 0,
  squash: 1,
};

/** Bestimmt den Animationszustand aus Körperdaten. Reine Funktion. */
export function selectAnimState(body: BodyState): AnimState {
  if (body.landTimer > 0 && body.grounded) return 'land';
  if (!body.grounded) return body.vy > 0 ? 'jump' : 'fall';
  const speed = Math.hypot(body.vx, body.vz);
  if (speed < MOVE_THRESHOLD) return 'idle';
  return speed > RUN_THRESHOLD ? 'run' : 'walk';
}

/**
 * Zielpose für einen Zustand. `phase` läuft mit der zurückgelegten Strecke,
 * so dass sich die Schritte an die Geschwindigkeit anpassen.
 * `time` läuft mit der Zeit und treibt Atmung und Leerlauf an.
 */
export function targetPose(state: AnimState, phase: number, time: number): Pose {
  switch (state) {
    case 'walk': {
      const s = Math.sin(phase);
      return {
        ...REST_POSE,
        armL: -s * 0.5,
        armR: s * 0.5,
        legL: s * 0.6,
        legR: -s * 0.6,
        bob: Math.abs(Math.cos(phase)) * 0.03,
      };
    }
    case 'run': {
      const s = Math.sin(phase);
      return {
        ...REST_POSE,
        armL: -s * 0.9,
        armR: s * 0.9,
        legL: s * 0.9,
        legR: -s * 0.9,
        lean: 0.2,
        bob: Math.abs(Math.cos(phase)) * 0.06,
      };
    }
    case 'jump':
      return {
        ...REST_POSE,
        armL: -2.6,
        armR: -2.6,
        legL: -0.6,
        legR: -0.6,
        lean: -0.05,
      };
    case 'fall':
      return {
        ...REST_POSE,
        armSpreadL: 1.1,
        armSpreadR: 1.1,
        legL: 0.2,
        legR: -0.2,
      };
    case 'land':
      return { ...REST_POSE, legL: -0.5, legR: -0.5, lean: 0.25, squash: 0.85 };
    case 'idle':
    default: {
      const breath = Math.sin(time * 2) * 0.5 + 0.5;
      return {
        ...REST_POSE,
        armL: Math.sin(time * 1.3) * 0.04,
        armR: -Math.sin(time * 1.3) * 0.04,
        bob: breath * 0.01,
      };
    }
  }
}

/** Nähert eine Pose der Zielpose an. Verhindert Sprünge zwischen Zuständen. */
export function blendPose(current: Pose, target: Pose, t: number): Pose {
  const k = 1 - Math.exp(-t);
  const mix = (a: number, b: number): number => a + (b - a) * k;
  return {
    armL: mix(current.armL, target.armL),
    armR: mix(current.armR, target.armR),
    armSpreadL: mix(current.armSpreadL, target.armSpreadL),
    armSpreadR: mix(current.armSpreadR, target.armSpreadR),
    legL: mix(current.legL, target.legL),
    legR: mix(current.legR, target.legR),
    lean: mix(current.lean, target.lean),
    bob: mix(current.bob, target.bob),
    squash: mix(current.squash, target.squash),
  };
}
