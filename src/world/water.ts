import * as THREE from 'three';
import type { HeightField } from './HeightField';

/** Gelände-Höhen als 8-Bit-Textur, linear gefiltert. Ein Schritt entspricht range/255 Metern. */
export interface EncodedHeights {
  bytes: Uint8Array;
  min: number;
  range: number;
}

/** Kodiert Höhen in 0..255 über den Bereich min..max. Eine flache Karte bekommt range 1. */
export function encodeHeights(data: Float32Array): EncodedHeights {
  let min = Infinity;
  let max = -Infinity;
  for (const h of data) {
    if (h < min) min = h;
    if (h > max) max = h;
  }
  const range = max - min > 0 ? max - min : 1;
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    bytes[i] = Math.round(((data[i] - min) / range) * 255);
  }
  return { bytes, min, range };
}

export const WATER_COLORS = {
  shallow: new THREE.Color(0x5fd0e8),
  deep: new THREE.Color(0x1f72b8),
  foam: new THREE.Color(0xf4fbff),
} as const;

/**
 * Wasser mit Tiefenfarbe und Küstenschaum. Die Tiefe kommt aus der Gelände-Höhentextur,
 * also ohne Tiefenpuffer. Wellen sind eine sanfte Schwingung der Schaumgrenze.
 */
export function createWater(
  field: HeightField,
  level: number,
): { mesh: THREE.Mesh; setTime: (seconds: number) => void } {
  const { bytes, min, range } = encodeHeights(field.data);
  const heightTexture = new THREE.DataTexture(
    bytes,
    field.res,
    field.res,
    THREE.RedFormat,
  );
  heightTexture.magFilter = THREE.LinearFilter;
  heightTexture.minFilter = THREE.LinearFilter;
  heightTexture.wrapS = THREE.ClampToEdgeWrapping;
  heightTexture.wrapT = THREE.ClampToEdgeWrapping;
  heightTexture.generateMipmaps = false;
  heightTexture.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uHeights: { value: heightTexture },
        uTime: { value: 0 },
        uSize: { value: field.size },
        uMinH: { value: min },
        uRangeH: { value: range },
        uLevel: { value: level },
        uShallow: { value: WATER_COLORS.shallow },
        uDeep: { value: WATER_COLORS.deep },
        uFoam: { value: WATER_COLORS.foam },
      },
    ]),
    vertexShader: WATER_VERTEX,
    fragmentShader: WATER_FRAGMENT,
    transparent: true,
    fog: true,
    depthWrite: false,
  });

  const geometry = new THREE.PlaneGeometry(field.size, field.size, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = level;

  return {
    mesh,
    setTime: (seconds) => {
      material.uniforms.uTime.value = seconds;
    },
  };
}

const WATER_VERTEX = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const WATER_FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uHeights;
uniform float uTime;
uniform float uSize;
uniform float uMinH;
uniform float uRangeH;
uniform float uLevel;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
varying vec3 vWorld;
void main() {
  vec2 uv = vWorld.xz / uSize + 0.5;
  float h = texture2D(uHeights, uv).r * uRangeH + uMinH;
  float depth = uLevel - h;
  if (depth < 0.0) discard;

  float deepT = smoothstep(0.0, 5.0, depth);
  vec3 col = mix(uShallow, uDeep, deepT);

  // Sanfte Wellen verschieben die Schaumgrenze leicht.
  float wave = sin(vWorld.x * 0.9 + uTime * 1.3) * sin(vWorld.z * 0.7 - uTime * 1.1);
  float foamEdge = 0.8 + 0.2 * wave;
  float foam = 1.0 - smoothstep(0.0, foamEdge, depth);
  col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.85);

  float alpha = mix(0.8, 0.95, deepT);
  gl_FragColor = vec4(col, alpha);
  #include <fog_fragment>
}
`;
