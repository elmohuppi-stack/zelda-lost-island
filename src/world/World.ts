import * as THREE from 'three';
import { ColliderSet } from '../collision/ColliderSet';
import { HeightField, type Ground, type Vec3 } from './HeightField';
import { generateIsland } from './generateIsland';
import { buildTerrainGeometry } from './Terrain';
import { createToonGradient } from './toon';
import type { IslandData } from './worldData';
import { applyTerrainGrain } from './grain';
import { createVegetation } from './vegetation';
import { createWater } from './water';

export const WATER_LEVEL = 0;

const COLOR_STONE = 0x9a9488;

/**
 * Gelände, Wasser und statische Hindernisse.
 * `surface` ist die begehbare Oberfläche: Gelände oder die Oberkante eines Blocks, je nachdem, was höher ist.
 */
export class World {
  readonly field: HeightField;
  readonly colliders = new ColliderSet();
  readonly group = new THREE.Group();
  readonly surface: Ground;
  private readonly toonGradient: THREE.DataTexture;
  private readonly setWaterTime: (seconds: number) => void;
  private setVegetationTime: (seconds: number) => void = () => {};
  private readonly island: IslandData;

  /** Zeit für Wasser, Schaum und Wind, in Sekunden. */
  update(seconds: number): void {
    this.setWaterTime(seconds);
    this.setVegetationTime(seconds);
  }

  /**
   * Pflanzen setzen und Baumstämme als Hindernisse eintragen. Nach den festen Blöcken
   * aufrufen, damit Pflanzen nicht in Felsen wachsen.
   */
  populateVegetation(): void {
    const vegetation = createVegetation(
      this.field,
      this.colliders,
      this.toonGradient,
      this.island.seed,
    );
    for (const trunk of vegetation.trunks) this.colliders.add(trunk);
    this.group.add(vegetation.group);
    this.setVegetationTime = vegetation.setTime;
  }

  constructor(island: IslandData) {
    this.island = island;
    this.field = new HeightField(
      generateIsland(island.res, island.size, island.seed),
      island.res,
      island.size,
    );

    this.toonGradient = createToonGradient();
    const terrainMaterial = new THREE.MeshToonMaterial({
      vertexColors: true,
      gradientMap: this.toonGradient,
    });
    applyTerrainGrain(terrainMaterial);
    const terrain = new THREE.Mesh(buildTerrainGeometry(this.field), terrainMaterial);
    terrain.receiveShadow = true;
    this.group.add(terrain);

    const water = createWater(this.field, WATER_LEVEL);
    this.setWaterTime = water.setTime;
    this.group.add(water.mesh);

    const field = this.field;
    const colliders = this.colliders;
    this.surface = {
      height: (x, z) => Math.max(field.height(x, z), colliders.surfaceAt(x, z)),
      normal: (x, z): Vec3 => {
        if (colliders.surfaceAt(x, z) > field.height(x, z)) return { x: 0, y: 1, z: 0 };
        return field.normal(x, z);
      },
    };
  }

  /**
   * Fügt einen Steinblock hinzu. `heightAbove` ist die Höhe über dem Gelände in der Mitte.
   * Der Block reicht unter die Oberfläche, damit keine Lücke entsteht.
   */
  addBlock(
    x: number,
    z: number,
    sizeX: number,
    sizeZ: number,
    heightAbove: number,
  ): void {
    const minX = x - sizeX / 2;
    const maxX = x + sizeX / 2;
    const minZ = z - sizeZ / 2;
    const maxZ = z + sizeZ / 2;
    const corners = [
      this.field.height(minX, minZ),
      this.field.height(maxX, minZ),
      this.field.height(minX, maxZ),
      this.field.height(maxX, maxZ),
    ];
    const bottom = Math.min(...corners) - 1;
    const top = this.field.height(x, z) + heightAbove;
    this.colliders.add({ minX, maxX, minZ, maxZ, top });

    const geometry = new THREE.BoxGeometry(sizeX, top - bottom, sizeZ);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshToonMaterial({
        color: COLOR_STONE,
        gradientMap: this.toonGradient,
      }),
    );
    mesh.position.set(x, (top + bottom) / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }
}
