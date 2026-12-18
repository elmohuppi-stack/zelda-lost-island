import { describe, expect, it } from 'vitest';
import {
  blendPose,
  REST_POSE,
  selectAnimState,
  targetPose,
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

describe('targetPose', () => {
  it('bewegt die Beine beim Gehen gegenphasig', () => {
    const pose = targetPose('walk', Math.PI / 2, 0);
    expect(pose.legL).toBeGreaterThan(0);
    expect(pose.legR).toBeLessThan(0);
  });

  it('beugt sich beim Rennen vor', () => {
    expect(targetPose('run', 0, 0).lean).toBeGreaterThan(0);
  });

  it('hebt beim Sprung die Arme', () => {
    expect(targetPose('jump', 0, 0).armL).toBeLessThan(-1);
  });
});

describe('blendPose', () => {
  it('nähert die Pose über die Zeit der Zielpose an, ohne sie sofort zu erreichen', () => {
    const target = targetPose('jump', 0, 0);
    const once = blendPose(REST_POSE, target, 0.05);
    expect(once.armL).toBeLessThan(0);
    expect(once.armL).toBeGreaterThan(target.armL);
    let pose = REST_POSE;
    for (let i = 0; i < 600; i++) pose = blendPose(pose, target, 1 / 60);
    expect(pose.armL).toBeCloseTo(target.armL, 2);
  });
});
