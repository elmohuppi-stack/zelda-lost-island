import type * as THREE from 'three';

/**
 * Feine Körnung auf dem Gelände: eine Wertrauschen-Schicht in Weltkoordinaten moduliert
 * die Grundfarbe leicht. Ersetzt vorerst die Splatmap, bis echte Texturen da sind.
 */
export function applyTerrainGrain(material: THREE.MeshToonMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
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
        diffuseColor.rgb *= 0.92 + 0.16 * grainNoise(vGrainPos.xz * 0.35 + vGrainPos.y * 0.2);`,
      );
  };
  material.customProgramCacheKey = () => 'terrain-grain';
}
