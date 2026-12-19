import { describe, expect, it } from 'vitest';
import { Inventory, type ItemDef } from '../src/game/inventory';

const DEFS = new Map<string, ItemDef>([
  ['potion', { id: 'potion', name: 'Trank', stack: 3, heal: 2 }],
  ['key', { id: 'key', name: 'Schlüssel', stack: 1, key: true }],
]);

describe('Inventory', () => {
  it('stapelt Gegenstände bis zur Stapelgrenze', () => {
    const inv = new Inventory(DEFS, 4);
    expect(inv.add('potion', 2)).toBe(0);
    expect(inv.add('potion', 2)).toBe(0);
    expect(inv.entries()).toEqual([
      { id: 'potion', count: 3 },
      { id: 'potion', count: 1 },
    ]);
    expect(inv.count('potion')).toBe(4);
  });

  it('meldet, was nicht mehr passt', () => {
    const inv = new Inventory(DEFS, 1);
    expect(inv.add('potion', 5)).toBe(2);
    expect(inv.count('potion')).toBe(3);
  });

  it('nimmt unbekannte Gegenstände nicht an', () => {
    const inv = new Inventory(DEFS, 4);
    expect(inv.add('unbekannt', 1)).toBe(1);
  });

  it('entfernt Stück und räumt leere Plätze frei', () => {
    const inv = new Inventory(DEFS, 4);
    inv.add('potion', 3);
    expect(inv.remove('potion', 2)).toBe(true);
    expect(inv.count('potion')).toBe(1);
    expect(inv.remove('potion', 5)).toBe(false);
    inv.remove('potion', 1);
    expect(inv.slots.every((s) => s === null)).toBe(true);
  });
});
