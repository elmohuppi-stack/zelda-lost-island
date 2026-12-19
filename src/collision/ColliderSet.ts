/**
 * Achsparallele Quader als statische Hindernisse (Felsen, Mauern, Stufen).
 * Die Oberseite (`top`) ist begehbar, die Seiten blockieren ab einer bestimmten Höhe.
 */
export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Oberkante in Metern (absolut). */
  top: number;
}

const CELL_SIZE = 16;

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/**
 * Hash-Gitter über die Quader. Abfragen über einen Bereich bleiben dadurch klein.
 */
export class ColliderSet {
  private readonly boxes: Box[] = [];
  private readonly grid = new Map<string, Box[]>();

  add(box: Box): void {
    this.boxes.push(box);
    const x0 = Math.floor(box.minX / CELL_SIZE);
    const x1 = Math.floor(box.maxX / CELL_SIZE);
    const z0 = Math.floor(box.minZ / CELL_SIZE);
    const z1 = Math.floor(box.maxZ / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = cellKey(cx, cz);
        const list = this.grid.get(key);
        if (list) list.push(box);
        else this.grid.set(key, [box]);
      }
    }
  }

  get all(): readonly Box[] {
    return this.boxes;
  }

  /** Quader, deren Grundfläche den Kreis um (x, z) mit Radius r berührt. */
  query(x: number, z: number, r: number, out: Box[] = []): Box[] {
    out.length = 0;
    const seen = new Set<Box>();
    const x0 = Math.floor((x - r) / CELL_SIZE);
    const x1 = Math.floor((x + r) / CELL_SIZE);
    const z0 = Math.floor((z - r) / CELL_SIZE);
    const z1 = Math.floor((z + r) / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.grid.get(cellKey(cx, cz));
        if (!list) continue;
        for (const box of list) {
          if (seen.has(box)) continue;
          seen.add(box);
          out.push(box);
        }
      }
    }
    return out;
  }

  /**
   * Höchste Oberkante eines Quaders, dessen Grundfläche höchstens r von (x, z) entfernt ist,
   * oder -Infinity. Anders als `surfaceAt` zählt auch knapp daneben.
   */
  topNear(x: number, z: number, r: number): number {
    let top = -Infinity;
    for (const box of this.query(x, z, r)) {
      const dx = Math.max(box.minX - x, 0, x - box.maxX);
      const dz = Math.max(box.minZ - z, 0, z - box.maxZ);
      if (dx * dx + dz * dz <= r * r && box.top > top) top = box.top;
    }
    return top;
  }

  /** Höchste Oberkante unter dem Punkt (x, z), oder -Infinity, wenn keiner trifft. */
  surfaceAt(x: number, z: number): number {
    let top = -Infinity;
    const list = this.grid.get(
      cellKey(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE)),
    );
    if (!list) return top;
    for (const box of list) {
      if (
        x >= box.minX &&
        x <= box.maxX &&
        z >= box.minZ &&
        z <= box.maxZ &&
        box.top > top
      ) {
        top = box.top;
      }
    }
    return top;
  }
}
