import * as THREE from 'three';
import type { ColliderSet } from '../collision/ColliderSet';
import type { Ground } from '../world/HeightField';
import { createBrain, damageBrain, stepBrain, type EnemyBrain } from './brain';
import { ENEMY_KINDS, type EnemyKind, type EnemyProfile } from './kinds';

/** Wie hoch ein Block sein darf, bevor der Gegner ihn als Wand sieht (m). */
const STEP = 0.4;
const KNOCKBACK = 0.6;
const FLASH_TIME = 0.15;

/**
 * Greybox-Gegner: eine Kapsel, die die Zustandsmaschine aus `brain.ts` ausführt.
 * Bewegung auf dem Gelände, blockiert von Blöcken und Stämmen. Der Körper bleibt
 * unsichtbar, solange er tot ist, und erscheint am Spawn wieder.
 */
export class Enemy {
  readonly object = new THREE.Group();
  readonly brain: EnemyBrain;
  readonly profile: EnemyProfile;
  x: number;
  z: number;
  private flash = 0;
  private readonly material: THREE.MeshToonMaterial;

  constructor(
    readonly id: string,
    readonly kind: EnemyKind,
    private readonly spawnX: number,
    private readonly spawnZ: number,
    private readonly ground: Ground,
    private readonly colliders: ColliderSet,
    gradient: THREE.Texture,
  ) {
    this.profile = ENEMY_KINDS[kind];
    this.brain = createBrain(this.profile.maxHp, this.profile.windup);
    this.x = spawnX;
    this.z = spawnZ;
    const { radius, length } = this.profile;
    const geometry = new THREE.CapsuleGeometry(radius, length, 4, 8);
    geometry.translate(0, radius + length / 2, 0);
    this.material = new THREE.MeshToonMaterial({
      color: this.profile.color,
      gradientMap: gradient,
    });
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.scale.setScalar(this.profile.scale);
    mesh.castShadow = true;
    this.object.add(mesh);
    this.place();
  }

  get label(): string {
    return this.profile.label;
  }

  get alive(): boolean {
    return this.brain.state !== 'dead';
  }

  /** Ein Simulationsschritt. Gibt `true`, wenn der Gegner in diesem Schritt zuschlägt. */
  update(dt: number, px: number, pz: number): boolean {
    const dist = Math.hypot(px - this.x, pz - this.z);
    const step = stepBrain(this.brain, dist, dt);
    if (step.respawned) {
      this.x = this.spawnX;
      this.z = this.spawnZ;
    }
    if (step.moving) {
      const d = Math.max(dist, 1e-6);
      this.tryMove(
        ((px - this.x) / d) * this.profile.speed * dt,
        ((pz - this.z) / d) * this.profile.speed * dt,
      );
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
    this.place(px, pz);
    return step.strike;
  }

  /** Treffer vom Spieler: Schaden, Rückstoß weg vom Spieler, kurzes Aufblitzen. */
  hit(fromX: number, fromZ: number): void {
    damageBrain(this.brain, 1);
    const d = Math.max(Math.hypot(this.x - fromX, this.z - fromZ), 1e-6);
    this.tryMove(((this.x - fromX) / d) * KNOCKBACK, ((this.z - fromZ) / d) * KNOCKBACK);
    this.flash = FLASH_TIME;
    this.place();
  }

  private tryMove(dx: number, dz: number): void {
    const nx = this.x + dx;
    const nz = this.z + dz;
    const floor = this.ground.height(nx, nz);
    if (this.colliders.topNear(nx, nz, this.profile.radius) > floor + STEP) return;
    this.x = nx;
    this.z = nz;
  }

  private place(px?: number, pz?: number): void {
    this.object.position.set(this.x, this.ground.height(this.x, this.z), this.z);
    if (px !== undefined && pz !== undefined) {
      this.object.rotation.y = Math.atan2(px - this.x, pz - this.z);
    }
    this.object.visible = this.alive;
    const glow = this.flash > 0 ? 0.6 : 0;
    this.material.emissive.setRGB(glow, glow, glow);
  }
}
