/**
 * Erzeugt die Höhendaten der Insel zur Laufzeit (deterministisch über seed).
 * Greybox-Stand für Phase 1. Ab Phase 3 kommt eine vorgefertigte PNG-Heightmap dazu (BAU.md ADR-04).
 */

function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iz: number, seed: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7 + seed * 0.713) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  const top = a + (b - a) * u;
  const bottom = c + (d - c) * u;
  return top + (bottom - top) * v;
}

/** Fraktales Rauschen, Ergebnis ungefähr in [0, 1]. */
function fbm(x: number, z: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let octave = 0; octave < 4; octave++) {
    sum += amp * valueNoise(x * freq, z * freq, seed + octave * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/**
 * Insel als Heightmap. Meeresboden liegt bei -4 m, Wasserspiegel bei 0 m.
 * Die Insel hat einen Radius von ca. 42 % der Kantenlänge, mit Hügel in der Mitte.
 */
export function generateIsland(res: number, size: number, seed: number): Float32Array {
  const data = new Float32Array(res * res);
  const cell = size / (res - 1);
  const half = size / 2;
  const radius = size * 0.42;

  for (let j = 0; j < res; j++) {
    const wz = -half + j * cell;
    for (let i = 0; i < res; i++) {
      const wx = -half + i * cell;
      const d = Math.hypot(wx, wz) / radius;
      const mask = 1 - smooth(0.75, 1.05, d);
      const n = fbm(wx / 55, wz / 55, seed);
      const hill = Math.exp(-d * d * 5);
      const land = 1.0 + 9 * n + 12 * hill;
      data[j * res + i] = mask * land + (1 - mask) * -4;
    }
  }
  return data;
}
