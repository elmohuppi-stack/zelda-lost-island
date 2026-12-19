import type * as THREE from 'three';

/** Anteile der Untergründe pro Vertex: Sand, Gras, Fels, Meeresboden. Summe = 1. */
export type SplatWeights = [number, number, number, number];

/** Farben der Untergründe (linear, wie in der Vorschau sichtbar). */
export interface SplatPalette {
  sand: [number, number, number];
  grass: [number, number, number];
  rock: [number, number, number];
  seabed: [number, number, number];
}

export const DEFAULT_SPLAT_PALETTE: SplatPalette = {
  sand: [0.93, 0.85, 0.6],
  grass: [0.42, 0.72, 0.34],
  rock: [0.58, 0.54, 0.5],
  seabed: [0.74, 0.68, 0.48],
};

function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * Untergrund-Gewichte nach Höhe und Steigung. Unter dem Wasserspiegel: Meeresboden.
 * Niedrig: Sand, darüber Gras, steile Hänge werden zu Fels.
 */
export function splatWeights(h: number, normalY: number): SplatWeights {
  if (h < 0) return [0, 0, 0, 1];
  const sand = 1 - smooth(0.4, 1.6, h);
  const rock = 1 - smooth(0.4, 0.7, normalY);
  const grass = (1 - sand) * (1 - rock);
  return [sand * (1 - rock), grass, rock, 0];
}

/**
 * Terrain-Material mit Splat-Gewichten. Die Gewichte liegen als Vertex-Attribut `splat`,
 * die Farben als Uniforms. Eine feine Wertrauschen-Körnung in Weltkoordinaten bricht
 * die Flächen auf. Später ersetzt eine Splatmap-Textur die Vertex-Gewichte.
 */
export function applyTerrainSplat(
  material: THREE.MeshToonMaterial,
  palette: SplatPalette = DEFAULT_SPLAT_PALETTE,
): void {
  const uniforms = {
    uSand: { value: palette.sand },
    uGrass: { value: palette.grass },
    uRock: { value: palette.rock },
    uSeabed: { value: palette.seabed },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 splat;
        varying vec4 vSplat;
        varying vec3 vGrainPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSplat = splat;
        vGrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSand;
        uniform vec3 uGrass;
        uniform vec3 uRock;
        uniform vec3 uSeabed;
        varying vec4 vSplat;
        varying vec3 vGrainPos;
        float grainHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float grainNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = grainHash(i);
          float b = grainHash(i + vec2(1.0, 0.0));
          float c = grainHash(i + vec2(0.0, 1.0));
          float d = grainHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 splatColor = vSplat.x * uSand + vSplat.y * uGrass + vSplat.z * uRock + vSplat.w * uSeabed;
        float grain = grainNoise(vGrainPos.xz * 0.35 + vGrainPos.y * 0.2);
        float rockGrain = grainNoise(vGrainPos.xz * 1.6 + vGrainPos.y * 1.1);
        splatColor *= 0.92 + 0.16 * grain;
        splatColor *= mix(1.0, 0.85 + 0.3 * rockGrain, vSplat.z);
        diffuseColor.rgb = splatColor;`,
      );
  };
  material.customProgramCacheKey = () => 'terrain-splat';
}
