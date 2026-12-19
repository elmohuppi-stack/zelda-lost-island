import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MOVEMENT,
  createBody,
  stepBody,
  type BodyState,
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

const idle: MoveInput = { moveX: 0, moveZ: 0, run: false, jump: false, jumpHeld: false };
const holdJump: MoveInput = { ...idle, jumpHeld: true };
const pressJump: MoveInput = { ...idle, jump: true, jumpHeld: true };

function simulate(
  body: BodyState,
  input: MoveInput,
  ground: Ground,
  seconds: number,
  camYaw = 0,
): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) stepBody(body, input, camYaw, ground, DT);
}

/** Sprunghöhe, wenn die Taste gehalten (full) oder nach dem Start losgelassen wird. */
function peakHeight(holdSeconds: number): number {
  const body = createBody(0, 0, flat);
  stepBody(body, pressJump, 0, flat, DT);
  let peak = body.y;
  for (let i = 0; i < 120; i++) {
    const input = i / 60 < holdSeconds ? holdJump : idle;
    stepBody(body, input, 0, flat, DT);
    peak = Math.max(peak, body.y);
  }
  return peak;
}

describe('Bewegung auf flachem Gelände', () => {
  it('erreicht die Laufgeschwindigkeit und hält sie', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { ...idle, moveZ: 1, run: true }, flat, 1);
    expect(Math.hypot(body.vx, body.vz)).toBeCloseTo(DEFAULT_MOVEMENT.runSpeed, 2);
  });

  it('geht mit Kamera-Yaw 0 nach -Z (Vorwärts)', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { ...idle, moveZ: 1 }, flat, 1);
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
    // Nach rechts laufen: Blick nach +X. Konvention: yaw −π/2 schaut nach +X.
    const right = createBody(0, 0, flat);
    simulate(right, { ...idle, moveX: 1 }, flat, 1);
    expect(right.yaw).toBeLessThan(-1.4);

    // Nach vorn laufen (Kamera yaw 0): Blick nach −Z, also yaw 0.
    const forward = createBody(0, 0, flat);
    simulate(forward, { ...idle, moveZ: 1 }, flat, 1);
    expect(Math.abs(forward.yaw)).toBeLessThan(0.05);
  });
});

describe('Sprung', () => {
  it('erreicht die erwartete Sprunghöhe v²/(2g) bei gehaltener Taste', () => {
    const peak = peakHeight(10);
    const expected =
      (DEFAULT_MOVEMENT.jumpVelocity * DEFAULT_MOVEMENT.jumpVelocity) /
      (2 * DEFAULT_MOVEMENT.gravity);
    // Semi-impliziter Euler mit 60 Hz liegt etwas unter der analytischen Höhe.
    expect(Math.abs(peak - expected)).toBeLessThan(0.1);
  });

  it('wird kürzer, wenn die Taste früh losgelassen wird', () => {
    const full = peakHeight(10);
    const short = peakHeight(0.05);
    expect(short).toBeLessThan(full - 0.3);
  });

  it('landet wieder auf dem Boden', () => {
    const body = createBody(0, 0, flat);
    stepBody(body, pressJump, 0, flat, DT);
    simulate(body, holdJump, flat, 2);
    expect(body.grounded).toBe(true);
    expect(body.y).toBeCloseTo(0, 6);
  });

  it('springt nicht in der Luft erneut', () => {
    const body = createBody(0, 0, flat);
    stepBody(body, pressJump, 0, flat, DT);
    const vyAfterJump = body.vy;
    stepBody(body, pressJump, 0, flat, DT);
    expect(body.vy).toBeLessThan(vyAfterJump);
  });

  it('erlaubt den Sprung kurz nach dem Verlassen einer Kante (Coyote-Time)', () => {
    const ledge = { height: (x: number) => (x > 0 ? -5 : 0), normal: flat.normal };
    const body = createBody(0, 0, ledge);
    // Eine Kante: der Boden fällt weg, die Figur ist noch am Boden.
    stepBody(body, idle, 0, ledge, DT);
    stepBody(body, idle, 0, ledge, DT);
    body.x = 1;
    stepBody(body, idle, 0, ledge, DT);
    expect(body.grounded).toBe(false);
    stepBody(body, pressJump, 0, ledge, DT);
    expect(body.vy).toBeGreaterThan(0);
  });

  it('speichert einen zu frühen Sprung kurz und führt ihn bei der Landung aus', () => {
    const body = createBody(0, 0, flat);
    body.y = 0.05;
    body.grounded = false;
    body.coyote = 0;
    // Taste wird kurz vor der Landung gedrückt.
    stepBody(body, pressJump, 0, flat, DT);
    expect(body.jumpBuffer).toBeGreaterThan(0);
    let jumped = false;
    for (let i = 0; i < 30; i++) {
      stepBody(body, holdJump, 0, flat, DT);
      if (body.vy > 0) {
        jumped = true;
        break;
      }
    }
    expect(jumped).toBe(true);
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
    simulate(body, idle, steepRamp, 0.5);
    stepBody(body, pressJump, 0, steepRamp, DT);
    expect(body.vy).toBeLessThanOrEqual(0);
  });
});

describe('Ausdauer', () => {
  it('verbraucht sich beim Rennen und lädt sich beim Gehen wieder auf', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { ...idle, moveZ: 1, run: true }, flat, 2);
    const afterRun = body.stamina;
    expect(afterRun).toBeLessThan(1);
    simulate(body, { ...idle, moveZ: 1 }, flat, 2);
    expect(body.stamina).toBeGreaterThan(afterRun);
  });

  it('erlaubt kein Rennen mehr, wenn die Ausdauer leer ist', () => {
    const body = createBody(0, 0, flat);
    body.stamina = 0;
    simulate(body, { ...idle, moveZ: 1, run: true }, flat, 0.1);
    expect(Math.hypot(body.vx, body.vz)).toBeLessThan(DEFAULT_MOVEMENT.walkSpeed + 0.01);
  });
});

describe('Spielfeldgrenzen', () => {
  it('hält die Figur innerhalb des Spielfelds', () => {
    const body = createBody(0, 0, flat);
    simulate(body, { ...idle, moveX: 1, run: true }, flat, 60);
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
