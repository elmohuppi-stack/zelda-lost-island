import * as THREE from 'three';
import type { HeightField } from './HeightField';
import { splatWeights } from './splat';

/** Baut die Terrain-Geometrie aus der Heightmap, mit Splat-Gewichten pro Vertex. */
export function buildTerrainGeometry(field: HeightField): THREE.BufferGeometry {
  const n = field.res;
  const cell = field.cell;
  const half = field.size / 2;
  const positions = new Float32Array(n * n * 3);
  const splat = new Float32Array(n * n * 4);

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
      const w = splatWeights(h, normal.y);
      splat[idx * 4] = w[0];
      splat[idx * 4 + 1] = w[1];
      splat[idx * 4 + 2] = w[2];
      splat[idx * 4 + 3] = w[3];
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
  geometry.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}
