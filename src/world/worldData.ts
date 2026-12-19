import { ENEMY_KIND_NAMES, type EnemyKind } from '../enemy/kinds';

/**
 * Weltdaten aus `public/data/world.json` (Format: BAU.md Abschnitt 5).
 * Der Parser prüft alles, bevor die Welt aufgebaut wird, und nennt bei Fehlern den Pfad.
 */

export interface IslandData {
  /** Kantenlänge des Geländes (m). */
  size: number;
  /** Stützpunkte pro Seite. */
  res: number;
  seed: number;
}

export interface BlockObject {
  type: 'block';
  id: string;
  x: number;
  z: number;
  sizeX: number;
  sizeZ: number;
  /** Höhe der Oberkante über dem Gelände in der Mitte (m). */
  heightAbove: number;
}

export interface SignObject {
  type: 'sign';
  id: string;
  x: number;
  z: number;
  radius: number;
  prompt: string;
  message: string;
}

export interface EnemyObject {
  type: 'enemy';
  id: string;
  kind: EnemyKind;
  x: number;
  z: number;
}

export type WorldObject = BlockObject | SignObject | EnemyObject;

export interface WorldData {
  version: 1;
  island: IslandData;
  objects: WorldObject[];
}

export const WORLD_DATA_URL = 'data/world.json';

class DataError extends Error {
  constructor(path: string, problem: string) {
    super(`world.json: ${path} ${problem}`);
    this.name = 'WorldDataError';
  }
}

type Obj = Record<string, unknown>;

function asObject(value: unknown, path: string): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new DataError(path, 'muss ein Objekt sein');
  }
  return value as Obj;
}

function number(
  obj: Obj,
  key: string,
  path: string,
  opts: { min?: number; exclusiveMin?: number; integer?: boolean } = {},
): number {
  const value = obj[key];
  const at = `${path}.${key}`;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new DataError(at, 'muss eine endliche Zahl sein');
  }
  if (opts.integer && !Number.isInteger(value))
    throw new DataError(at, 'muss ganzzahlig sein');
  if (opts.min !== undefined && value < opts.min) {
    throw new DataError(at, `muss mindestens ${opts.min} sein`);
  }
  if (opts.exclusiveMin !== undefined && value <= opts.exclusiveMin) {
    throw new DataError(at, `muss größer als ${opts.exclusiveMin} sein`);
  }
  return value;
}

function text(obj: Obj, key: string, path: string): string {
  const value = obj[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DataError(`${path}.${key}`, 'muss ein nicht leerer Text sein');
  }
  return value;
}

function parseIsland(input: unknown): IslandData {
  const obj = asObject(input, 'island');
  return {
    size: number(obj, 'size', 'island', { exclusiveMin: 0 }),
    res: number(obj, 'res', 'island', { integer: true, min: 2 }),
    seed: number(obj, 'seed', 'island', { integer: true }),
  };
}

function parseObject(input: unknown, index: number): WorldObject {
  const path = `objects[${index}]`;
  const obj = asObject(input, path);
  const id = text(obj, 'id', path);
  const at = `${path}(${id})`;
  switch (obj.type) {
    case 'block':
      return {
        type: 'block',
        id,
        x: number(obj, 'x', at),
        z: number(obj, 'z', at),
        sizeX: number(obj, 'sizeX', at, { exclusiveMin: 0 }),
        sizeZ: number(obj, 'sizeZ', at, { exclusiveMin: 0 }),
        heightAbove: number(obj, 'heightAbove', at, { exclusiveMin: 0 }),
      };
    case 'sign':
      return {
        type: 'sign',
        id,
        x: number(obj, 'x', at),
        z: number(obj, 'z', at),
        radius: number(obj, 'radius', at, { exclusiveMin: 0 }),
        prompt: text(obj, 'prompt', at),
        message: text(obj, 'message', at),
      };
    case 'enemy':
      if (!ENEMY_KIND_NAMES.includes(obj.kind as EnemyKind)) {
        throw new DataError(`${at}.kind`, `unbekannt: ${String(obj.kind)}`);
      }
      return {
        type: 'enemy',
        id,
        kind: obj.kind as EnemyKind,
        x: number(obj, 'x', at),
        z: number(obj, 'z', at),
      };
    default:
      throw new DataError(`${at}.type`, `unbekannt: ${String(obj.type)}`);
  }
}

/** Prüft die Rohdaten und gibt typisierte Weltdaten zurück. Wirft `WorldDataError` bei Fehlern. */
export function parseWorldData(input: unknown): WorldData {
  const root = asObject(input, 'Wurzel');
  if (root.version !== 1) throw new DataError('version', 'muss 1 sein');
  const island = parseIsland(root.island);
  if (!Array.isArray(root.objects))
    throw new DataError('objects', 'muss eine Liste sein');

  const objects = root.objects.map((item, i) => parseObject(item, i));
  const seen = new Set<string>();
  for (const obj of objects) {
    if (seen.has(obj.id))
      throw new DataError(`objects(${obj.id})`, 'hat eine doppelte id');
    seen.add(obj.id);
  }
  return { version: 1, island, objects };
}

/** Lädt und prüft `world.json` relativ zur Basis-URL der App. */
export async function loadWorldData(baseUrl: string): Promise<WorldData> {
  const response = await fetch(`${baseUrl}${WORLD_DATA_URL}`);
  if (!response.ok) throw new Error(`world.json nicht ladbar (${response.status})`);
  return parseWorldData(await response.json());
}
