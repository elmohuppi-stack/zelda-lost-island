import { describe, expect, it } from 'vitest';
import {
  ANIM_STATES,
  CLIP_FOR_STATE,
  selectAnimState,
} from '../src/player/PlayerAnimation';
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

describe('CLIP_FOR_STATE', () => {
  it('ordnet jedem Zustand einen Clip mit positivem Tempo zu', () => {
    for (const state of ANIM_STATES) {
      const choice = CLIP_FOR_STATE[state];
      expect(choice.clip.length).toBeGreaterThan(0);
      expect(choice.timeScale).toBeGreaterThan(0);
    }
  });

  it('spielt Sprung und Landung nur einmal ab, Laufen und Stehen in Schleife', () => {
    expect(CLIP_FOR_STATE.jump.once).toBe(true);
    expect(CLIP_FOR_STATE.land.once).toBe(true);
    expect(CLIP_FOR_STATE.idle.once).toBe(false);
    expect(CLIP_FOR_STATE.walk.once).toBe(false);
  });
});
