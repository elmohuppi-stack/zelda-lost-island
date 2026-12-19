import { describe, expect, it } from 'vitest';
import { splatWeights } from '../src/world/splat';

describe('splatWeights', () => {
  it('ist unter dem Wasser reiner Meeresboden', () => {
    expect(splatWeights(-2, 1)).toEqual([0, 0, 0, 1]);
  });

  it('ist am Strand Sand und auf flachem Gras Gras', () => {
    const beach = splatWeights(0.2, 1);
    expect(beach[0]).toBeGreaterThan(0.9);
    const meadow = splatWeights(6, 1);
    expect(meadow[1]).toBeCloseTo(1);
  });

  it('wird an steilen Hängen zu Fels', () => {
    const cliff = splatWeights(6, 0.3);
    expect(cliff[2]).toBeCloseTo(1);
  });

  it('summiert sich immer zu 1', () => {
    for (let h = -4; h <= 20; h += 0.7) {
      for (let ny = 0.3; ny <= 1; ny += 0.05) {
        const w = splatWeights(h, ny);
        const sum = w[0] + w[1] + w[2] + w[3];
        expect(sum).toBeCloseTo(1, 6);
        w.forEach((v) => expect(v).toBeGreaterThanOrEqual(-1e-9));
      }
    }
  });
});
