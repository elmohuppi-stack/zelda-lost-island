import { describe, expect, it } from 'vitest';
import { cameraFraction } from '../src/camera/ThirdPersonCamera';
import { ColliderSet } from '../src/collision/ColliderSet';

const FLAT = (): number => 0;

describe('ColliderSet.topNear', () => {
  it('zählt Quader, die knapp neben dem Punkt stehen', () => {
    const set = new ColliderSet();
    set.add({ minX: 0, maxX: 2, minZ: 0, maxZ: 2, top: 3 });
    expect(set.topNear(2.2, 1, 0.35)).toBe(3);
    expect(set.topNear(2.5, 1, 0.35)).toBe(-Infinity);
  });
});

describe('cameraFraction', () => {
  const target = { x: 0, y: 1, z: 0 };
  const offset = { x: 0, y: 0.5, z: 6 };

  it('ist 1 ohne Hindernisse', () => {
    expect(cameraFraction(target, offset, FLAT, 0.4, null, 0.35)).toBe(1);
  });

  it('rückt die Kamera vor eine Wand, die höher als der Kamerapfad ist', () => {
    const colliders = new ColliderSet();
    colliders.add({ minX: -5, maxX: 5, minZ: 2, maxZ: 2.5, top: 3 });
    const f = cameraFraction(target, offset, FLAT, 0.4, colliders, 0.35);
    expect(f).toBeLessThan(0.5);
    expect(f).toBeGreaterThanOrEqual(0.05);
    // Kamera-Endpunkt liegt vor der Wand (mit Wandradius).
    expect(offset.z * f).toBeLessThan(2 - 0.35 + 0.01);
  });

  it('lässt die Kamera über einer niedrigen Mauer', () => {
    const colliders = new ColliderSet();
    colliders.add({ minX: -5, maxX: 5, minZ: 2, maxZ: 2.5, top: 0.5 });
    expect(cameraFraction(target, offset, FLAT, 0.4, colliders, 0.35)).toBe(1);
  });

  it('hält den Wandradius ein, auch wenn der Mittelpunkt frei wäre', () => {
    const colliders = new ColliderSet();
    // Kamera landet bei z = 6 * 0.5 = 3; Wand bei z ∈ [3.2, 4] ist nur knapp daneben.
    colliders.add({ minX: -5, maxX: 5, minZ: 3.2, maxZ: 4, top: 5 });
    const f = cameraFraction(target, offset, FLAT, 0.4, colliders, 0.35);
    expect(f).toBeLessThan(0.5);
  });

  it('blockt weiterhin am Gelände', () => {
    const hill = (): number => 2;
    expect(cameraFraction(target, offset, hill, 0.4, null, 0.35)).toBeLessThan(0.5);
  });
});
