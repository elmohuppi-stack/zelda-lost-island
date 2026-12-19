/** Ein Gegenstand aus `items.json`. */
export interface ItemDef {
  id: string;
  name: string;
  /** Wie viele Stück auf einen Stapel passen. */
  stack: number;
  /** Heilung in Herzen, wenn der Gegenstand benutzt wird. */
  heal?: number;
  /** Schlüsselgegenstand: wird nicht verbraucht und nicht benutzt. */
  key?: boolean;
}

export interface Stack {
  id: string;
  count: number;
}

/**
 * Raster-Inventar mit Stapeln. Ein Stapel belegt einen Platz, bis er voll ist.
 * Reine Logik, die Anzeige kommt aus `ui/hud.ts`.
 */
export class Inventory {
  readonly slots: (Stack | null)[];

  constructor(
    private readonly defs: ReadonlyMap<string, ItemDef>,
    size = 16,
  ) {
    this.slots = new Array<Stack | null>(size).fill(null);
  }

  def(id: string): ItemDef | undefined {
    return this.defs.get(id);
  }

  count(id: string): number {
    let total = 0;
    for (const s of this.slots) if (s && s.id === id) total += s.count;
    return total;
  }

  /**
   * Legt `count` Stück ab. Gibt die Anzahl zurück, die nicht mehr passte
   * (0, wenn alles reinpasst). Unbekannte Gegenstände werden nicht angenommen.
   */
  add(id: string, count = 1): number {
    const def = this.defs.get(id);
    if (!def) return count;
    let left = count;
    for (const s of this.slots) {
      if (left <= 0) break;
      if (s && s.id === id && s.count < def.stack) {
        const put = Math.min(def.stack - s.count, left);
        s.count += put;
        left -= put;
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (this.slots[i] === null) {
        const put = Math.min(def.stack, left);
        this.slots[i] = { id, count: put };
        left -= put;
      }
    }
    return left;
  }

  /** Entfernt `count` Stück, falls genug da sind. */
  remove(id: string, count = 1): boolean {
    if (this.count(id) < count) return false;
    let left = count;
    for (let i = this.slots.length - 1; i >= 0 && left > 0; i--) {
      const s = this.slots[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(s.count, left);
      s.count -= take;
      left -= take;
      if (s.count === 0) this.slots[i] = null;
    }
    return true;
  }

  /** Belegte Stapel in Reihenfolge der Slots. */
  entries(): Stack[] {
    return this.slots.filter((s): s is Stack => s !== null).map((s) => ({ ...s }));
  }
}
