import * as THREE from 'three';
import type { HeightField } from './HeightField';

const SAND: [number, number, number] = [0.93, 0.85, 0.6];
const SEABED: [number, number, number] = [0.74, 0.68, 0.48];
const GRASS: [number, number, number] = [0.45, 0.74, 0.36];
const GRASS_DARK: [number, number, number] = [0.33, 0.62, 0.3];
const ROCK: [number, number, number] = [0.58, 0.54, 0.5];

function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

function mix(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Farbe nach Höhe und Steigung. Stilisiert, ohne Texturen. */
function surfaceColor(
  h: number,
  normalY: number,
  x: number,
  z: number,
): [number, number, number] {
  if (h < 0) return SEABED;
  // Kleine, feste Schwankung im Gras, damit die Fläche nicht gleichförmig wirkt.
  const variation = 0.5 + 0.5 * Math.sin(x * 0.37) * Math.cos(z * 0.29);
  let color = mix(GRASS, GRASS_DARK, variation);
  color = mix(color, SAND, 1 - smooth(0.4, 1.6, h));
  // Steile Hänge werden zu Fels.
  color = mix(color, ROCK, 1 - smooth(0.4, 0.7, normalY));
  return color;
}

/** Baut die Terrain-Geometrie aus der Heightmap, mit Vertexfarben. */
export function buildTerrainGeometry(field: HeightField): THREE.BufferGeometry {
  const n = field.res;
  const cell = field.cell;
  const half = field.size / 2;
  const positions = new Float32Array(n * n * 3);
  const colors = new Float32Array(n * n * 3);

  for (let j = 0; j < n; j++) {
    const z = -half + j * cell;
    for (let i = 0; i < n; i++) {
      const x = -half + i * cell;
      const idx = j * n + i;
      const h = field.data[idx];
      const normal = field.normal(x, z);
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = h;
      positions[idx * 3 + 2] = z;
      const [r, g, b] = surfaceColor(h, normal.y, x, z);
      colors[idx * 3] = r;
      colors[idx * 3 + 1] = g;
      colors[idx * 3 + 2] = b;
    }
  }

  const indices = new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      indices[k++] = a;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = d;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}
