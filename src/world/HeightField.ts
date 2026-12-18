export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Schnittstelle, gegen die Bewegung und Kamera den Boden abfragen. */
export interface Ground {
  height(x: number, z: number): number;
  normal(x: number, z: number): Vec3;
}

/**
 * Heightmap über ein quadratisches Gebiet, zentriert um den Ursprung.
 * Samples liegen in Zeilen (Z) angeordnet: data[j * res + i] ist bei (x_i, z_j).
 */
export class HeightField implements Ground {
  readonly cell: number;

  constructor(
    readonly data: Float32Array,
    readonly res: number,
    readonly size: number,
  ) {
    if (data.length !== res * res) {
      throw new Error(`HeightField: ${data.length} Werte, erwartet ${res * res}`);
    }
    this.cell = size / (res - 1);
  }

  /** Bilineare Höhe an beliebiger Position. Außerhalb wird am Rand geklemmt. */
  height(x: number, z: number): number {
    const half = this.size / 2;
    const max = this.res - 1 - 1e-9;
    const fx = Math.min(Math.max((x + half) / this.cell, 0), max);
    const fz = Math.min(Math.max((z + half) / this.cell, 0), max);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const tx = fx - i;
    const tz = fz - j;
    const row0 = j * this.res;
    const row1 = (j + 1) * this.res;
    const h00 = this.data[row0 + i];
    const h10 = this.data[row0 + i + 1];
    const h01 = this.data[row1 + i];
    const h11 = this.data[row1 + i + 1];
    const top = h00 + (h10 - h00) * tx;
    const bottom = h01 + (h11 - h01) * tx;
    return top + (bottom - top) * tz;
  }

  /** Oberflächennormale per zentralen Differenzen. */
  normal(x: number, z: number): Vec3 {
    const e = this.cell;
    const dhdx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
    const dhdz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    const len = Math.sqrt(dhdx * dhdx + 1 + dhdz * dhdz);
    return { x: -dhdx / len, y: 1 / len, z: -dhdz / len };
  }
}
