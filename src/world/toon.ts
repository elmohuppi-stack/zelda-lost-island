import * as THREE from 'three';

/**
 * Lichtstufen für Toon-Shading: Schatten, Halbton, Licht. Die Stufen sind hart,
 * damit Flächen den gezeichneten Stil bekommen (VISION §9).
 */
export const TOON_LEVELS = [0.5, 0.78, 1] as const;

/** Stufenverlauf als 1×3-Textur. Pixel 0 ist die dunkelste Stufe. */
export function createToonGradient(): THREE.DataTexture {
  const data = new Uint8Array(TOON_LEVELS.length);
  TOON_LEVELS.forEach((level, i) => {
    data[i] = Math.round(level * 255);
  });
  const texture = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
