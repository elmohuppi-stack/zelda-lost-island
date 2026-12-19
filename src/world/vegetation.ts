import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderSet } from '../collision/ColliderSet';
import type { HeightField } from './HeightField';
import { scatter, type Placement, type ScatterRules } from './scatter';

/** Stamm-Kollision: Breite (m) und Höhe der Stammoberkante über dem Boden. */
const TRUNK_HALF = 0.3;
const TRUNK_TOP = 1.8;

export const TREE_RULES: ScatterRules = {
  count: 1800,
  minHeight: 1.5,
  maxHeight: 30,
  minUp: 0.85,
  minDistance: 4,
  minScale: 0.8,
  maxScale: 1.3,
};

export const BUSH_RULES: ScatterRules = {
  count: 4000,
  minHeight: 0.6,
  maxHeight: 25,
  minUp: 0.7,
  minDistance: 1.6,
  minScale: 0.7,
  maxScale: 1.2,
};

/** Modell aus Stamm und Krone. Vertex-Farben statt Texturen. */
function treeGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.14, 0.2, 1.4, 6, 1);
  trunk.translate(0, 0.7, 0);
  const crown = new THREE.ConeGeometry(1.1, 2.8, 7, 1);
  crown.translate(0, 2.6, 0);
  return mergeParts([
    { geometry: trunk, color: [0.45, 0.31, 0.18] },
    { geometry: crown, color: [0.23, 0.55, 0.26] },
  ]);
}

function bushGeometry(): THREE.BufferGeometry {
  const bush = new THREE.IcosahedronGeometry(0.6, 0);
  bush.translate(0, 0.45, 0);
  return mergeParts([{ geometry: bush, color: [0.3, 0.64, 0.3] }]);
}

function mergeParts(
  parts: { geometry: THREE.BufferGeometry; color: [number, number, number] }[],
): THREE.BufferGeometry {
  const prepared = parts.map(({ geometry, color }) => {
    const g = geometry.toNonIndexed();
    geometry.dispose();
    g.deleteAttribute('uv');
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = color[0];
      colors[i * 3 + 1] = color[1];
      colors[i * 3 + 2] = color[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(prepared);
  if (!merged) throw new Error('Vegetation: Geometrien lassen sich nicht zusammenführen');
  return merged;
}

/**
 * Material mit Toon-Licht und Wind. Der Wind biegt die Spitzen der Pflanzen (nach Höhe)
 * in einer Welle, die pro Instanz etwas versetzt ist.
 */
function createFoliageMaterial(gradient: THREE.Texture): {
  material: THREE.MeshToonMaterial;
  setTime: (seconds: number) => void;
} {
  const uniforms = { uWindTime: { value: 0 } };
  const material = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: gradient,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.uWindTime;
    shader.vertexShader =
      'uniform float uWindTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ipos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ipos = vec3(0.0);
        #endif
        float bend = clamp(position.y, 0.0, 4.0) * 0.06;
        transformed.x += sin(uWindTime * 1.7 + ipos.x * 0.37 + ipos.z * 0.23) * bend;
        transformed.z += sin(uWindTime * 1.3 + ipos.z * 0.31) * bend * 0.6;
        `,
      );
  };
  material.customProgramCacheKey = () => 'foliage-wind';
  return {
    material,
    setTime: (seconds) => {
      uniforms.uWindTime.value = seconds;
    },
  };
}

function instanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  placements: Placement[],
  tint: [number, number, number],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  placements.forEach((p, i) => {
    quat.setFromAxisAngle(up, p.rotY);
    pos.set(p.x, p.y, p.z);
    scale.setScalar(p.scale);
    matrix.compose(pos, quat, scale);
    mesh.setMatrixAt(i, matrix);
    // Leichte Farbabweichung pro Exemplar, multipliziert mit der Vertex-Farbe.
    const noise = Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453;
    const v = 0.88 + 0.24 * (noise - Math.floor(noise));
    color.setRGB(tint[0] * v, tint[1] * v, tint[2] * v);
    mesh.setColorAt(i, color);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface Vegetation {
  group: THREE.Group;
  /** Stammboxen der Bäume, für ColliderSet. */
  trunks: { minX: number; maxX: number; minZ: number; maxZ: number; top: number }[];
  setTime: (seconds: number) => void;
}

/**
 * Baut Bäume und Büsche auf dem Gelände. Zwei InstancedMeshes, also zwei Draw Calls
 * für rund 5.800 Pflanzen. Bäume bekommen Stammboxen, an denen man nicht vorbeigeht.
 */
export function createVegetation(
  field: HeightField,
  colliders: ColliderSet | null,
  gradient: THREE.Texture,
  seed: number,
): Vegetation {
  const group = new THREE.Group();
  const { material, setTime } = createFoliageMaterial(gradient);

  const trees = scatter(field, colliders, TREE_RULES, seed);
  const bushes = scatter(field, colliders, BUSH_RULES, seed + 1);

  group.add(instanced(treeGeometry(), material, trees, [1, 1, 1]));
  group.add(instanced(bushGeometry(), material, bushes, [1, 1, 1]));

  const trunks = trees.map((t) => ({
    minX: t.x - TRUNK_HALF,
    maxX: t.x + TRUNK_HALF,
    minZ: t.z - TRUNK_HALF,
    maxZ: t.z + TRUNK_HALF,
    top: t.y + TRUNK_TOP,
  }));

  return { group, trunks, setTime };
}
