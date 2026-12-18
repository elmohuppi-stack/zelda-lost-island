import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Figur und Animationsclips, wie sie aus den glTF-Dateien kommen. */
export interface CharacterAssets {
  model: THREE.Group;
  clips: THREE.AnimationClip[];
}

const BASE = import.meta.env.BASE_URL;
const MODEL_URL = `${BASE}models/characters/quaternius/Superhero_Male_FullBody.gltf`;
const ANIM_URL = `${BASE}models/animations/UAL1_Standard.glb`;

/** Lädt Figur und Animationen parallel. Quelle und Lizenz: ASSET_LICENSES.md. */
export async function loadCharacterAssets(): Promise<CharacterAssets> {
  const loader = new GLTFLoader();
  const [character, animations] = await Promise.all([
    loader.loadAsync(MODEL_URL),
    loader.loadAsync(ANIM_URL),
  ]);
  return { model: character.scene, clips: animations.animations };
}
