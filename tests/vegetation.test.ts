import { describe, expect, it } from 'vitest';
import { ColliderSet } from '../src/collision/ColliderSet';
import { HeightField } from '../src/world/HeightField';
import { mulberry32, scatter, type ScatterRules } from '../src/world/scatter';

const RULES: ScatterRules = {
  count: 300,
  minHeight: 1,
  maxHeight: 20,
  minUp: 0.9,
  minDistance: 3,
  minScale: 0.8,
  maxScale: 1.2,
};

/** Insel-artiges Feld: Mitte 10 m, zum Rand hin abfallend. */
function hill(res = 101, size = 100): HeightField {
  const data = new Float32Array(res * res);
  const cell = size / (res - 1);
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const x = -size / 2 + i * cell;
      const z = -size / 2 + j * cell;
      data[j * res + i] = Math.max(-4, 10 - (x * x + z * z) / 400);
    }
  }
  return new HeightField(data, res, size);
}

describe('mulberry32', () => {
  it('ist für denselben Seed deterministisch und liegt in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('scatter', () => {
  const field = hill();

  it('hält Höhen-, Steigungs- und Abstandsregeln ein', () => {
    const placed = scatter(field, null, RULES, 42);
    expect(placed.length).toBeGreaterThan(50);
    for (const p of placed) {
      expect(p.y).toBeGreaterThanOrEqual(RULES.minHeight);
      expect(p.y).toBeLessThanOrEqual(RULES.maxHeight);
      expect(field.normal(p.x, p.z).y).toBeGreaterThanOrEqual(RULES.minUp - 1e-6);
      expect(p.scale).toBeGreaterThanOrEqual(RULES.minScale);
      expect(p.scale).toBeLessThanOrEqual(RULES.maxScale);
    }
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const dx = placed[i].x - placed[j].x;
        const dz = placed[i].z - placed[j].z;
        expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(RULES.minDistance - 1e-9);
      }
    }
  });

  it('ist für denselben Seed reproduzierbar', () => {
    const a = scatter(field, null, RULES, 9);
    const b = scatter(field, null, RULES, 9);
    expect(a).toEqual(b);
  });

  it('meidet Blöcke', () => {
    const colliders = new ColliderSet();
    colliders.add({ minX: -30, maxX: 30, minZ: -30, maxZ: 30, top: 50 });
    const placed = scatter(field, colliders, RULES, 3);
    for (const p of placed) {
      expect(colliders.topNear(p.x, p.z, 1.5)).toBe(-Infinity);
    }
  });
});
