import { describe, expect, it } from 'vitest';
import { ColliderSet, type Box } from '../src/collision/ColliderSet';
import { DEFAULT_MOVEMENT, createBody, stepBody } from '../src/player/PlayerMovement';
import type { Ground } from '../src/world/HeightField';

const DT = 1 / 60;

/** Gelände mit einem Block, dessen Oberkante die Begehbarkeit bestimmt. */
function withBlock(box: Box): { ground: Ground; colliders: ColliderSet } {
  const colliders = new ColliderSet();
  colliders.add(box);
  const ground: Ground = {
    height: (x, z) => Math.max(0, colliders.surfaceAt(x, z)),
    normal: () => ({ x: 0, y: 1, z: 0 }),
  };
  return { ground, colliders };
}

describe('ColliderSet', () => {
  it('liefert die Oberkante unter einem Punkt', () => {
    const set = new ColliderSet();
    set.add({ minX: 0, maxX: 2, minZ: 0, maxZ: 2, top: 1.5 });
    expect(set.surfaceAt(1, 1)).toBe(1.5);
    expect(set.surfaceAt(5, 5)).toBe(-Infinity);
  });

  it('findet Quader über Zellgrenzen hinweg', () => {
    const set = new ColliderSet();
    set.add({ minX: 14, maxX: 18, minZ: 0, maxZ: 2, top: 1 });
    const found = set.query(16, 1, 0.5);
    expect(found.length).toBe(1);
    expect(set.query(-50, -50, 1).length).toBe(0);
  });
});

describe('Wandkollision', () => {
  it('blockiert eine hohe Mauer und schiebt die Figur heraus', () => {
    const { ground, colliders } = withBlock({
      minX: 1,
      maxX: 2,
      minZ: -5,
      maxZ: 5,
      top: 3,
    });
    const body = createBody(0, 0, ground);
    body.vx = 5;
    for (let i = 0; i < 60; i++) {
      stepBody(
        body,
        { moveX: 0, moveZ: 0, run: false, jump: false, jumpHeld: false },
        0,
        ground,
        DT,
        DEFAULT_MOVEMENT,
        colliders,
      );
    }
    expect(body.x).toBeLessThan(1 - DEFAULT_MOVEMENT.radius + 0.01);
  });

  it('lässt die Figur an einer Wand entlang gleiten', () => {
    const { ground, colliders } = withBlock({
      minX: 1,
      maxX: 2,
      minZ: -5,
      maxZ: 5,
      top: 3,
    });
    const body = createBody(0, 0, ground);
    // Diagonal in die Wand: die Figur soll sich entlang der Wand in Z bewegen.
    for (let i = 0; i < 60; i++) {
      stepBody(
        body,
        { moveX: 1, moveZ: 1, run: false, jump: false, jumpHeld: false },
        0,
        ground,
        DT,
        DEFAULT_MOVEMENT,
        colliders,
      );
    }
    expect(body.z).toBeLessThan(-1);
  });

  it('erlaubt eine niedrige Stufe ohne Sprung', () => {
    const { ground, colliders } = withBlock({
      minX: 1,
      maxX: 20,
      minZ: -2,
      maxZ: 2,
      top: 0.3,
    });
    const body = createBody(0, 0, ground);
    for (let i = 0; i < 90; i++) {
      stepBody(
        body,
        { moveX: 1, moveZ: 0, run: false, jump: false, jumpHeld: false },
        0,
        ground,
        DT,
        DEFAULT_MOVEMENT,
        colliders,
      );
    }
    expect(body.x).toBeGreaterThan(1.5);
    expect(body.y).toBeCloseTo(0.3, 2);
    expect(body.grounded).toBe(true);
  });
});
