import { describe, expect, it } from 'vitest';
import { isBlockedFrom, nearestIndex } from '../src/combat/defense';
import { ENEMY_KINDS, ENEMY_KIND_NAMES } from '../src/enemy/kinds';
import { createBrain } from '../src/enemy/brain';

describe('isBlockedFrom', () => {
  it('fängt Angriffe von vorn ab, nicht von hinten', () => {
    expect(isBlockedFrom(0, 0, 0, 0, -2)).toBe(true);
    expect(isBlockedFrom(0, 0, 0, 0, 2)).toBe(false);
  });

  it('gilt auch in großer Entfernung (Schild hat keine Reichweite)', () => {
    expect(isBlockedFrom(0, 0, 0, 0, -40)).toBe(true);
  });
});

describe('nearestIndex', () => {
  const pts = [
    { x: 10, z: 0, alive: true },
    { x: 3, z: 0, alive: false },
    { x: 0, z: 5, alive: true },
  ];

  it('wählt den nächsten lebenden Punkt in Reichweite', () => {
    expect(nearestIndex(0, 0, pts, 12)).toBe(2);
  });

  it('liefert -1 außerhalb der Reichweite', () => {
    expect(nearestIndex(0, 0, pts, 4)).toBe(-1);
  });
});

describe('Gegnerarten', () => {
  it('haben für jede Art eigene Werte, die der Zustandsmaschine übergeben werden', () => {
    for (const kind of ENEMY_KIND_NAMES) {
      const p = ENEMY_KINDS[kind];
      const brain = createBrain(p.maxHp, p.windup);
      expect(brain.hp).toBe(p.maxHp);
      expect(brain.windup).toBe(p.windup);
    }
  });

  it('Bandit ist zäher als die Waldkreatur', () => {
    expect(ENEMY_KINDS.bandit.maxHp).toBeGreaterThan(ENEMY_KINDS.forest_critter.maxHp);
  });
});
