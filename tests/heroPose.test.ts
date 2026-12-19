import { describe, expect, it } from 'vitest';
import {
  ATTACK_SECONDS,
  ROLL_SECONDS,
  heroPose,
  mixPose,
  track,
  type PoseInput,
} from '../src/player/heroPose';

function input(patch: Partial<PoseInput>): PoseInput {
  return {
    state: 'idle',
    stateTime: 0,
    attackProgress: 0,
    phase: 0,
    blocking: false,
    hurt: 0,
    time: 0,
    ...patch,
  };
}

describe('track', () => {
  it('interpoliert weich zwischen Stützpunkten und hält die Enden', () => {
    const keys: [number, number][] = [
      [0, 0],
      [1, 10],
    ];
    expect(track(-1, keys)).toBe(0);
    expect(track(0.5, keys)).toBeCloseTo(5);
    expect(track(2, keys)).toBe(10);
  });
});

describe('heroPose', () => {
  it('steht im Ruhezustand fast gerade', () => {
    const pose = heroPose(input({ state: 'idle', time: 0 }));
    expect(Math.abs(pose.legL[0])).toBeLessThan(1);
    expect(Math.abs(pose.torso[0])).toBeLessThan(2);
  });

  it('läuft mit gegenläufigen Beinen und Armen', () => {
    const pose = heroPose(input({ state: 'walk', phase: 0.25 }));
    expect(pose.legL[0]).toBeCloseTo(-pose.legR[0]);
    expect(pose.armL[0]).toBeCloseTo(-pose.armR[0]);
    expect(Math.abs(pose.legL[0])).toBeGreaterThan(10);
  });

  it('rennt mit größerem Ausschlag als geht', () => {
    const walk = heroPose(input({ state: 'walk', phase: 0.25 }));
    const run = heroPose(input({ state: 'run', phase: 0.25 }));
    expect(Math.abs(run.legL[0])).toBeGreaterThan(Math.abs(walk.legL[0]));
  });

  it('holt den Arm im Schlag zurück und schlägt dann nach vorn', () => {
    const windup = heroPose(input({ state: 'attack', attackProgress: 0.2 }));
    const strike = heroPose(input({ state: 'attack', attackProgress: 0.5 }));
    expect(windup.armR[0]).toBeLessThan(-60);
    expect(strike.armR[0]).toBeGreaterThan(40);
    expect(ATTACK_SECONDS).toBeGreaterThan(0);
  });

  it('duckt sich in der Rolle und kehrt zum Stand zurück', () => {
    const start = heroPose(input({ state: 'roll', stateTime: 0 }));
    const mid = heroPose(input({ state: 'roll', stateTime: ROLL_SECONDS / 2 }));
    const end = heroPose(input({ state: 'roll', stateTime: ROLL_SECONDS }));
    expect(start.pelvisDrop).toBeCloseTo(0);
    expect(mid.pelvisDrop).toBeGreaterThan(0.2);
    expect(end.pelvisDrop).toBeCloseTo(0, 1);
  });

  it('hebt den Schild beim Blocken nach vorn', () => {
    const pose = heroPose(input({ state: 'idle', blocking: true }));
    expect(pose.armL[0]).toBeLessThan(-60);
  });

  it('zuckt nach einem Treffer zurück', () => {
    const pose = heroPose(input({ state: 'idle', hurt: 1 }));
    expect(pose.torso[0]).toBeLessThan(-10);
  });

  it('mischt zwei Posen linear', () => {
    const a = heroPose(input({ state: 'idle' }));
    const b = heroPose(input({ state: 'roll', stateTime: ROLL_SECONDS / 2 }));
    const half = mixPose(a, b, 0.5);
    expect(half.pelvisDrop).toBeCloseTo((a.pelvisDrop + b.pelvisDrop) / 2);
  });
});
