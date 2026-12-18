import * as THREE from 'three';
import { HeightField } from './HeightField';
import { generateIsland } from './generateIsland';
import { buildTerrainGeometry } from './Terrain';

/** Kantenlänge des Testgeländes in Metern (Greybox, Ziel ist später ~700 m). */
export const WORLD_SIZE = 400;
/** Stützpunkte pro Seite, 1 m Abstand. */
export const WORLD_RES = 401;
export const WORLD_SEED = 1337;
export const WATER_LEVEL = 0;

/** Gelände und Wasser. Die Spielerbewegung fragt die Höhe über `field` ab. */
export class World {
  readonly field: HeightField;
  readonly group = new THREE.Group();

  constructor() {
    this.field = new HeightField(
      generateIsland(WORLD_RES, WORLD_SIZE, WORLD_SEED),
      WORLD_RES,
      WORLD_SIZE,
    );

    const terrain = new THREE.Mesh(
      buildTerrainGeometry(this.field),
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    );
    this.group.add(terrain);

    const waterGeometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE);
    waterGeometry.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(
      waterGeometry,
      new THREE.MeshLambertMaterial({ color: 0x3aa0d8, transparent: true, opacity: 0.8 }),
    );
    water.position.y = WATER_LEVEL;
    this.group.add(water);
  }
}
