/** Gegnerarten und ihre Werte (Greybox-Maße, bis die Figuren da sind). */
export type EnemyKind = 'forest_critter' | 'bandit';

export interface EnemyProfile {
  /** Name im Hinweis, z. B. beim Anvisieren. */
  label: string;
  maxHp: number;
  /** Vorbereitung eines Angriffs (s). */
  windup: number;
  /** Laufgeschwindigkeit (m/s). */
  speed: number;
  /** Körperradius und Länge der Kapsel (m). */
  radius: number;
  length: number;
  /** Skalierung des Körpers. */
  scale: number;
  color: number;
}

export const ENEMY_KINDS: Record<EnemyKind, EnemyProfile> = {
  forest_critter: {
    label: 'Waldkreatur',
    maxHp: 3,
    windup: 0.6,
    speed: 2.4,
    radius: 0.4,
    length: 0.7,
    scale: 1,
    color: 0x7a3e8c,
  },
  bandit: {
    label: 'Bandit',
    maxHp: 5,
    windup: 0.45,
    speed: 2.9,
    radius: 0.45,
    length: 0.8,
    scale: 1.15,
    color: 0x9b5a2a,
  },
};

export const ENEMY_KIND_NAMES = Object.keys(ENEMY_KINDS) as EnemyKind[];
