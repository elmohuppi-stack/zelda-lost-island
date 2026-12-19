/**
 * Zustandsmaschine eines Gegners (BAU.md Phase 4): Idle → Chase → Attack → Recover → Chase,
 * dazu Stagger bei Treffern und Dead mit Respawn. Reine Logik, keine Geometrie.
 */

export type EnemyState = 'idle' | 'chase' | 'attack' | 'recover' | 'stagger' | 'dead';

export const ENEMY_TUNING = {
  maxHp: 3,
  detectRange: 9,
  leashRange: 20,
  attackRange: 1.6,
  windup: 0.6,
  recover: 1.0,
  stagger: 0.3,
  respawn: 6,
} as const;

export interface EnemyBrain {
  state: EnemyState;
  timer: number;
  hp: number;
  maxHp: number;
  /** Vorbereitung eines Angriffs (s), je nach Gegnerart. */
  windup: number;
}

export interface BrainStep {
  /** Der Gegner soll in dieser Sekunde auf den Spieler zulaufen. */
  moving: boolean;
  /** Der Angriff trifft in diesem Schritt (Ende der Vorbereitung). */
  strike: boolean;
  /** Der Gegner ist gerade wiederbelebt worden (Position zurücksetzen). */
  respawned: boolean;
}

export function createBrain(
  maxHp: number = ENEMY_TUNING.maxHp,
  windup: number = ENEMY_TUNING.windup,
): EnemyBrain {
  return { state: 'idle', timer: 0, hp: maxHp, maxHp, windup };
}

/** Verarbeitet einen Treffer. Bei 0 Lebenspunkten stirbt der Gegner und wird später neu gesetzt. */
export function damageBrain(brain: EnemyBrain, amount: number): void {
  if (brain.state === 'dead') return;
  brain.hp = Math.max(0, brain.hp - amount);
  if (brain.hp === 0) {
    brain.state = 'dead';
    brain.timer = ENEMY_TUNING.respawn;
  } else {
    brain.state = 'stagger';
    brain.timer = ENEMY_TUNING.stagger;
  }
}

/** Ein Schritt der Zustandsmaschine. `dist` ist der Abstand zum Spieler (m). */
export function stepBrain(brain: EnemyBrain, dist: number, dt: number): BrainStep {
  const step: BrainStep = { moving: false, strike: false, respawned: false };
  const T = ENEMY_TUNING;

  switch (brain.state) {
    case 'dead':
      brain.timer -= dt;
      if (brain.timer <= 0) {
        brain.state = 'idle';
        brain.hp = brain.maxHp;
        step.respawned = true;
      }
      break;
    case 'stagger':
      brain.timer -= dt;
      if (brain.timer <= 0) brain.state = dist < T.detectRange ? 'chase' : 'idle';
      break;
    case 'idle':
      if (dist < T.detectRange) brain.state = 'chase';
      break;
    case 'chase':
      if (dist > T.leashRange) {
        brain.state = 'idle';
      } else if (dist < T.attackRange) {
        brain.state = 'attack';
        brain.timer = brain.windup;
      } else {
        step.moving = true;
      }
      break;
    case 'attack':
      brain.timer -= dt;
      if (brain.timer <= 0) {
        step.strike = true;
        brain.state = 'recover';
        brain.timer = T.recover;
      }
      break;
    case 'recover':
      brain.timer -= dt;
      if (brain.timer <= 0) brain.state = dist < T.leashRange ? 'chase' : 'idle';
      break;
  }
  return step;
}
