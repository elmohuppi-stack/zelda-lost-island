import { describe, expect, it } from 'vitest';
import { HeightField } from '../src/world/HeightField';
import { generateIsland } from '../src/world/generateIsland';

describe('HeightField', () => {
  it('liefert bei flachem Gelände überall dieselbe Höhe und Normale nach oben', () => {
    const res = 5;
    const field = new HeightField(new Float32Array(res * res).fill(2), res, 40);
    expect(field.height(3.3, -7.1)).toBeCloseTo(2, 5);
    const n = field.normal(0, 0);
    expect(n.x).toBeCloseTo(0, 5);
    expect(n.y).toBeCloseTo(1, 5);
    expect(n.z).toBeCloseTo(0, 5);
  });

  it('interpoliert linear bei einer Rampe in X', () => {
    const res = 5;
    const size = 40; // Zellgröße 10 m
    const data = new Float32Array(res * res);
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) data[j * res + i] = i * 10 * 0.5; // steigt 0.5 je Meter
    }
    const field = new HeightField(data, res, size);
    expect(field.height(-20, 0)).toBeCloseTo(0, 5);
    expect(field.height(0, 0)).toBeCloseTo(10, 5);
    expect(field.height(5, 3)).toBeCloseTo(12.5, 5);
  });

  it('klemmt Positionen außerhalb des Gebiets auf den Rand', () => {
    const res = 3;
    const field = new HeightField(new Float32Array(res * res).fill(1), res, 20);
    expect(field.height(1000, 1000)).toBeCloseTo(1, 5);
  });

  it('wirft bei falscher Datenlänge', () => {
    expect(() => new HeightField(new Float32Array(3), 2, 10)).toThrow();
  });
});

describe('generateIsland', () => {
  it('erzeugt eine Insel: Mitte über Wasser, Ecken unter Wasser', () => {
    const res = 81;
    const size = 200;
    const data = generateIsland(res, size, 1337);
    const field = new HeightField(data, res, size);
    expect(field.height(0, 0)).toBeGreaterThan(3);
    expect(field.height(-95, -95)).toBeLessThan(0);
  });

  it('ist deterministisch für denselben Seed', () => {
    const a = generateIsland(33, 100, 7);
    const b = generateIsland(33, 100, 7);
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
