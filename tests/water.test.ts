import { describe, expect, it } from 'vitest';
import { encodeHeights } from '../src/world/water';

describe('encodeHeights', () => {
  it('bildet Minimum auf 0 und Maximum auf 255 ab', () => {
    const { bytes, min, range } = encodeHeights(new Float32Array([-4, 0, 10]));
    expect(bytes[0]).toBe(0);
    expect(bytes[2]).toBe(255);
    expect(min).toBe(-4);
    expect(range).toBe(14);
  });

  it('dekodiert zurück mit einer Genauigkeit von range/255', () => {
    const data = new Float32Array([-4, -1.3, 0, 2.7, 9.9]);
    const { bytes, min, range } = encodeHeights(data);
    const step = range / 255;
    data.forEach((h, i) => {
      const decoded = bytes[i] * step + min;
      expect(Math.abs(decoded - h)).toBeLessThanOrEqual(step / 2 + 1e-6);
    });
  });

  it('verkraftet eine flache Karte ohne Division durch null', () => {
    const { bytes, range } = encodeHeights(new Float32Array([2, 2, 2]));
    expect(range).toBe(1);
    expect(bytes[0]).toBe(0);
  });
});
