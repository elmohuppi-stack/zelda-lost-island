import { ENEMY_KIND_NAMES, type EnemyKind } from '../enemy/kinds';
import type { ItemDef } from '../game/inventory';
import type { QuestDef, QuestStep } from '../quests/quests';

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

export interface ChestObject {
  type: 'chest';
  id: string;
  x: number;
  z: number;
  radius: number;
  prompt: string;
  /** Inhalt: Gegenstands-id → Anzahl. */
  contents: Record<string, number>;
}

export type NpcPhase = 'before' | 'during' | 'after';

export interface NpcObject {
  type: 'npc';
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  prompt: string;
  /** Gesprächszeilen je Questphase. */
  lines: Record<NpcPhase, string[]>;
}

export type WorldObject =
  BlockObject | SignObject | EnemyObject | ChestObject | NpcObject;

export interface WorldData {
  version: 1;
  island: IslandData;
  objects: WorldObject[];
  items: ItemDef[];
  quests: QuestDef[];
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

function list(obj: Obj, key: string, path: string): unknown[] {
  const value = obj[key];
  if (!Array.isArray(value))
    throw new DataError(`${path}.${key}`, 'muss eine Liste sein');
  return value;
}

/** Liste nicht leerer Texte. */
function textList(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new DataError(path, 'muss eine nicht leere Liste von Texten sein');
  }
  return value.map((line, i) => {
    if (typeof line !== 'string' || line.trim() === '') {
      throw new DataError(`${path}[${i}]`, 'muss ein nicht leerer Text sein');
    }
    return line;
  });
}

/** Ordnet Gegenstands- oder Anzahlwerte (id → Anzahl) zu. */
function counts(value: unknown, path: string): Record<string, number> {
  const obj = asObject(value, path);
  const out: Record<string, number> = {};
  for (const [key, count] of Object.entries(obj)) {
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) {
      throw new DataError(`${path}.${key}`, 'muss eine ganze Zahl ab 1 sein');
    }
    out[key] = count;
  }
  return out;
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
    case 'chest':
      return {
        type: 'chest',
        id,
        x: number(obj, 'x', at),
        z: number(obj, 'z', at),
        radius: number(obj, 'radius', at, { exclusiveMin: 0 }),
        prompt: text(obj, 'prompt', at),
        contents: counts(obj.contents, `${at}.contents`),
      };
    case 'npc': {
      const lines = asObject(obj.lines, `${at}.lines`);
      return {
        type: 'npc',
        id,
        name: text(obj, 'name', at),
        x: number(obj, 'x', at),
        z: number(obj, 'z', at),
        radius: number(obj, 'radius', at, { exclusiveMin: 0 }),
        prompt: text(obj, 'prompt', at),
        lines: {
          before: textList(lines.before, `${at}.lines.before`),
          during: textList(lines.during, `${at}.lines.during`),
          after: textList(lines.after, `${at}.lines.after`),
        },
      };
    }
    default:
      throw new DataError(`${at}.type`, `unbekannt: ${String(obj.type)}`);
  }
}

function parseItem(input: unknown, index: number): ItemDef {
  const path = `items[${index}]`;
  const obj = asObject(input, path);
  const id = text(obj, 'id', path);
  const at = `${path}(${id})`;
  const item: ItemDef = {
    id,
    name: text(obj, 'name', at),
    stack: number(obj, 'stack', at, { integer: true, min: 1 }),
  };
  if (obj.heal !== undefined)
    item.heal = number(obj, 'heal', at, { integer: true, min: 1 });
  if (obj.key !== undefined) {
    if (typeof obj.key !== 'boolean')
      throw new DataError(`${at}.key`, 'muss true oder false sein');
    item.key = obj.key;
  }
  return item;
}

function parseStep(input: unknown, path: string): QuestStep {
  const obj = asObject(input, path);
  if (obj.type === 'talk') {
    return {
      type: 'talk',
      target: text(obj, 'target', path),
      text: text(obj, 'text', path),
    };
  }
  if (obj.type === 'defeat') {
    if (!ENEMY_KIND_NAMES.includes(obj.kind as EnemyKind)) {
      throw new DataError(`${path}.kind`, `unbekannt: ${String(obj.kind)}`);
    }
    return {
      type: 'defeat',
      kind: obj.kind as EnemyKind,
      count: number(obj, 'count', path, { integer: true, min: 1 }),
      text: text(obj, 'text', path),
    };
  }
  throw new DataError(`${path}.type`, `unbekannt: ${String(obj.type)}`);
}

function parseQuest(input: unknown, index: number): QuestDef {
  const path = `quests[${index}]`;
  const obj = asObject(input, path);
  const id = text(obj, 'id', path);
  const at = `${path}(${id})`;
  const steps = list(obj, 'steps', at).map((s, i) => parseStep(s, `${at}.steps[${i}]`));
  if (steps.length === 0)
    throw new DataError(`${at}.steps`, 'braucht mindestens einen Schritt');
  const reward = asObject(obj.reward ?? {}, `${at}.reward`);
  const flags = reward.flags ?? [];
  if (!Array.isArray(flags) || flags.some((f) => typeof f !== 'string')) {
    throw new DataError(`${at}.reward.flags`, 'muss eine Liste von Texten sein');
  }
  return {
    id,
    title: text(obj, 'title', at),
    giver: text(obj, 'giver', at),
    steps,
    reward: {
      items: counts(reward.items ?? {}, `${at}.reward.items`),
      flags: flags as string[],
    },
  };
}

/**
 * Prüft die Verweise zwischen den Daten: Truhen- und Belohnungsgegenstände müssen
 * existieren, Questgeber und Gesprächspartner müssen NPCs sein.
 */
function checkReferences(data: Omit<WorldData, 'version'>): void {
  const itemIds = new Set(data.items.map((i) => i.id));
  const npcIds = new Set(data.objects.flatMap((o) => (o.type === 'npc' ? [o.id] : [])));
  for (const obj of data.objects) {
    if (obj.type !== 'chest') continue;
    for (const itemId of Object.keys(obj.contents)) {
      if (!itemIds.has(itemId))
        throw new DataError(
          `objects(${obj.id}).contents`,
          `unbekannter Gegenstand: ${itemId}`,
        );
    }
  }
  for (const quest of data.quests) {
    const at = `quests(${quest.id})`;
    if (!npcIds.has(quest.giver))
      throw new DataError(`${at}.giver`, `unbekannter NPC: ${quest.giver}`);
    for (const step of quest.steps) {
      if (step.type === 'talk' && !npcIds.has(step.target))
        throw new DataError(`${at}.steps`, `unbekannter NPC: ${step.target}`);
    }
    for (const itemId of Object.keys(quest.reward.items)) {
      if (!itemIds.has(itemId))
        throw new DataError(`${at}.reward.items`, `unbekannter Gegenstand: ${itemId}`);
    }
  }
}

/** Prüft die Rohdaten und gibt typisierte Weltdaten zurück. Wirft `WorldDataError` bei Fehlern. */
export function parseWorldData(input: unknown): WorldData {
  const root = asObject(input, 'Wurzel');
  if (root.version !== 1) throw new DataError('version', 'muss 1 sein');
  const island = parseIsland(root.island);
  const objects = list(root, 'objects', 'Wurzel').map((item, i) => parseObject(item, i));
  const items = list(root, 'items', 'Wurzel').map((item, i) => parseItem(item, i));
  const quests = list(root, 'quests', 'Wurzel').map((item, i) => parseQuest(item, i));

  const seen = new Set<string>();
  const ids = [...objects, ...items, ...quests].map((o) => o.id);
  for (const id of ids) {
    if (seen.has(id)) throw new DataError(`id ${id}`, 'hat eine doppelte id');
    seen.add(id);
  }
  const data = { island, objects, items, quests };
  checkReferences(data);
  return { version: 1, ...data };
}

/** Lädt und prüft `world.json` relativ zur Basis-URL der App. */
export async function loadWorldData(baseUrl: string): Promise<WorldData> {
  const response = await fetch(`${baseUrl}${WORLD_DATA_URL}`);
  if (!response.ok) throw new Error(`world.json nicht ladbar (${response.status})`);
  return parseWorldData(await response.json());
}
