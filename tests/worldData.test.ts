import { describe, expect, it } from 'vitest';
import worldJson from '../public/data/world.json';
import { parseWorldData } from '../src/world/worldData';

const RAW: unknown = worldJson;

function withObjects(objects: unknown[]): unknown {
  return {
    version: 1,
    island: { size: 400, res: 401, seed: 1 },
    objects,
    items: [],
    quests: [],
  };
}

describe('parseWorldData', () => {
  it('akzeptiert die mitgelieferte world.json', () => {
    const data = parseWorldData(RAW);
    expect(data.island.res).toBe(401);
    expect(data.objects.filter((o) => o.type === 'block')).toHaveLength(3);
    expect(data.objects.filter((o) => o.type === 'sign')).toHaveLength(1);
  });

  it('lehnt eine unbekannte Version ab', () => {
    expect(() => parseWorldData({ ...(RAW as object), version: 2 })).toThrow(/version/);
  });

  it('lehnt doppelte ids ab', () => {
    const block = {
      type: 'block',
      id: 'dup',
      x: 0,
      z: 0,
      sizeX: 1,
      sizeZ: 1,
      heightAbove: 1,
    };
    expect(() => parseWorldData(withObjects([block, block]))).toThrow(/doppelte id/);
  });

  it('nennt den Pfad bei einem fehlenden Feld', () => {
    const bad = { type: 'block', id: 'b1', x: 0, z: 0, sizeX: 1, heightAbove: 1 };
    expect(() => parseWorldData(withObjects([bad]))).toThrow(/objects\[0\]\(b1\)\.sizeZ/);
  });

  it('lehnt unbekannte Objekttypen ab', () => {
    expect(() => parseWorldData(withObjects([{ type: 'dragon', id: 'd' }]))).toThrow(
      /unbekannt: dragon/,
    );
  });

  it('verlangt eine ganzzahlige Auflösung ab 2', () => {
    const bad = { version: 1, island: { size: 400, res: 1.5, seed: 1 }, objects: [] };
    expect(() => parseWorldData(bad)).toThrow(/island\.res/);
  });

  it('verlangt einen nicht leeren Nachrichtentext', () => {
    const sign = {
      type: 'sign',
      id: 's',
      x: 0,
      z: 0,
      radius: 2,
      prompt: 'x',
      message: '  ',
    };
    expect(() => parseWorldData(withObjects([sign]))).toThrow(/message/);
  });

  it('prüft Gegenstände, Truhen und Quests gegeneinander', () => {
    const chest = {
      type: 'chest',
      id: 'c',
      x: 0,
      z: 0,
      radius: 2,
      prompt: 'Öffnen',
      contents: { nichts: 1 },
    };
    expect(() => parseWorldData(withObjects([chest]))).toThrow(
      /unbekannter Gegenstand: nichts/,
    );
    const npc = {
      type: 'npc',
      id: 'n',
      name: 'Ole',
      x: 0,
      z: 0,
      radius: 2,
      prompt: 'Reden',
      lines: { before: ['a'], during: ['b'], after: ['c'] },
    };
    const quest = {
      id: 'q',
      title: 'Q',
      giver: 'gibt_es_nicht',
      steps: [{ type: 'talk', target: 'n', text: 'Geh' }],
      reward: { items: {}, flags: [] },
    };
    const data = { ...(withObjects([npc]) as object), quests: [quest] };
    expect(() => parseWorldData(data)).toThrow(/giver/);
  });

  it('verlangt Gesprächszeilen für alle Questphasen', () => {
    const npc = {
      type: 'npc',
      id: 'n',
      name: 'Ole',
      x: 0,
      z: 0,
      radius: 2,
      prompt: 'Reden',
      lines: { before: ['a'], during: [], after: ['c'] },
    };
    expect(() => parseWorldData(withObjects([npc]))).toThrow(/lines\.during/);
  });
});
