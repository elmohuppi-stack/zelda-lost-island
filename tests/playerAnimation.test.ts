import { describe, expect, it } from 'vitest';
import { selectAnimState } from '../src/player/PlayerAnimation';
import { createBody, type BodyState } from '../src/player/PlayerMovement';
import type { Ground } from '../src/world/HeightField';

const flat: Ground = {
  height: () => 0,
  normal: () => ({ x: 0, y: 1, z: 0 }),
};

function bodyWith(patch: Partial<BodyState>): BodyState {
  return { ...createBody(0, 0, flat), ...patch };
}

describe('selectAnimState', () => {
  it('steht still bei geringer Geschwindigkeit', () => {
    expect(selectAnimState(bodyWith({ vx: 0, vz: 0 }))).toBe('idle');
  });

  it('geht bei mittlerer und rennt bei hoher Geschwindigkeit', () => {
    expect(selectAnimState(bodyWith({ vx: 2, vz: 0 }))).toBe('walk');
    expect(selectAnimState(bodyWith({ vx: 6, vz: 0 }))).toBe('run');
  });

  it('springt beim Aufstieg und fällt beim Abstieg', () => {
    expect(selectAnimState(bodyWith({ grounded: false, vy: 3 }))).toBe('jump');
    expect(selectAnimState(bodyWith({ grounded: false, vy: -3 }))).toBe('fall');
  });

  it('zeigt die Landung kurz nach dem Aufkommen', () => {
    expect(selectAnimState(bodyWith({ grounded: true, landTimer: 0.1 }))).toBe('land');
  });
});
