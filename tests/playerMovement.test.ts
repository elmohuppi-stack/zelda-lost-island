import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MOVEMENT,
  createBody,
  stepBody,
  type MoveInput,
} from '../src/player/PlayerMovement';
import { HeightField, type Ground, type Vec3 } from '../src/world/HeightField';

const DT = 1 / 60;

/** Flaches Gelände auf Höhe 0. */
const flat: Ground = {
  height: () => 0,
  normal: (): Vec3 => ({ x: 0, y: 1, z: 0 }),
};

/** Schiefe Ebene: Höhe steigt mit x, Steigung 1.5 (ca. 56°, steiler als erlaubt). */
const steepRamp: Ground = {
  height: (x) => 1.5 * x,
  normal: () => {
    const len = Math.sqrt(1.5 * 1.5 + 1);
    return { x: -1.5 / len, y: 1 / len, z: 0 };
  },
};

const idle: MoveInput = { moveX: 0, moveZ: 0, run: false, jump: false };

function simulate(
  body: ReturnType<typeof createBody>,
  input: MoveInput,
  ground: Ground,
  seconds: number,
  camYaw = 0,
): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) stepBody(body, input, camYaw, ground, DT);
}

describe('Bewegung auf flachem Gelände', () => {
  it('erreicht die Laufgeschwindigkeit und hält sie', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { moveX: 0, moveZ: 1, run: true, jump: false }, flat, 1);
    expect(Math.hypot(body.vx, body.vz)).toBeCloseTo(DEFAULT_MOVEMENT.runSpeed, 2);
  });

  it('geht mit Kamera-Yaw 0 nach -Z (Vorwärts)', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { moveX: 0, moveZ: 1, run: false, jump: false }, flat, 1);
    expect(body.z).toBeLessThan(-1);
    expect(Math.abs(body.x)).toBeLessThan(1e-6);
  });

  it('bleibt stehen ohne Eingabe', () => {
    const body = createBody(0, 0, flat);
    simulate(body, idle, flat, 1);
    expect(Math.hypot(body.vx, body.vz)).toBe(0);
    expect(body.y).toBeCloseTo(0, 6);
  });

  it('dreht die Figur in Laufrichtung', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { moveX: 1, moveZ: 0, run: false, jump: false }, flat, 1);
    // Nach rechts laufen: Blick nach +X, also yaw nahe +π/2.
    expect(body.yaw).toBeGreaterThan(1.4);
  });
});

describe('Sprung', () => {
  it('erreicht die erwartete Sprunghöhe v²/(2g)', () => {
    const body = createBody(0, 0, flat);
    stepBody(body, { ...idle, jump: true }, 0, flat, DT);
    let peak = body.y;
    for (let i = 0; i < 120; i++) {
      stepBody(body, idle, 0, flat, DT);
      peak = Math.max(peak, body.y);
    }
    const expected =
      (DEFAULT_MOVEMENT.jumpVelocity * DEFAULT_MOVEMENT.jumpVelocity) /
      (2 * DEFAULT_MOVEMENT.gravity);
    // Semi-impliziter Euler mit 60 Hz liegt etwas unter der analytischen Höhe.
    expect(Math.abs(peak - expected)).toBeLessThan(0.1);
    expect(peak).toBeGreaterThan(1.2);
    expect(body.grounded).toBe(true);
    expect(body.y).toBeCloseTo(0, 6);
  });

  it('springt nicht in der Luft erneut', () => {
    const body = createBody(0, 0, flat);
    stepBody(body, { ...idle, jump: true }, 0, flat, DT);
    const vyAfterJump = body.vy;
    stepBody(body, { ...idle, jump: true }, 0, flat, DT);
    expect(body.vy).toBeLessThan(vyAfterJump);
  });
});

describe('Gravitation und Bodenkontakt', () => {
  it('fällt auf den Boden und bleibt dort stehen', () => {
    const body = createBody(0, 0, flat);
    body.y = 5;
    body.grounded = false;
    simulate(body, idle, flat, 2);
    expect(body.y).toBeCloseTo(0, 6);
    expect(body.grounded).toBe(true);
  });
});

describe('Steile Hänge', () => {
  it('erkennt zu steilen Boden und rutscht bergab', () => {
    const body = createBody(0, 0, steepRamp);
    simulate(body, idle, steepRamp, 1);
    expect(body.steep).toBe(true);
    expect(body.x).toBeLessThan(-0.5);
  });

  it('erlaubt keinen Sprung auf steilem Boden', () => {
    const body = createBody(0, 0, steepRamp);
    simulate(body, idle, steepRamp, 0.2);
    stepBody(body, { ...idle, jump: true }, 0, steepRamp, DT);
    expect(body.vy).toBeLessThanOrEqual(0);
  });
});

describe('Spielfeldgrenzen', () => {
  it('hält die Figur innerhalb des Spielfelds', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { moveX: 1, moveZ: 0, run: true, jump: false }, flat, 60);
    expect(body.x).toBeLessThanOrEqual(DEFAULT_MOVEMENT.bounds + 1e-9);
  });
});

describe('Kompatibilität mit HeightField', () => {
  it('funktioniert mit einer echten Heightmap als Boden', () => {
    const res = 11;
    const field = new HeightField(new Float32Array(res * res).fill(3), res, 20);
    const body = createBody(0, 0, field);
    expect(body.y).toBeCloseTo(3, 5);
    simulate(body, idle, field, 0.5);
    expect(body.y).toBeCloseTo(3, 5);
  });
});
