import { describe, expect, it } from 'vitest';
import { SUN_OFFSET, sunPositionFor } from '../src/world/lighting';

describe('sunPositionFor', () => {
  it('hält die Sonnenrichtung fest und folgt dem Ziel', () => {
    const near = sunPositionFor({ x: 0, y: 0, z: 0 });
    const far = sunPositionFor({ x: 10, y: 2, z: -5 });
    expect(near).toEqual({ x: SUN_OFFSET.x, y: SUN_OFFSET.y, z: SUN_OFFSET.z });
    expect(far.x - 10).toBeCloseTo(near.x);
    expect(far.y - 2).toBeCloseTo(near.y);
    expect(far.z + 5).toBeCloseTo(near.z);
  });
});
