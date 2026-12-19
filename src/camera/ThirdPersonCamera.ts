import * as THREE from 'three';
import type { ColliderSet } from '../collision/ColliderSet';
import type { Vec3 } from '../world/HeightField';

export interface ThirdPersonConfig {
  distance: number;
  minPitch: number;
  maxPitch: number;
  /** Radiant pro Pixel Mausbewegung. */
  sensitivity: number;
  /** Wie schnell die Kamera der Zielposition folgt (größer = straffer). */
  damping: number;
  /** Mindestabstand der Kamera über dem Gelände. */
  clearance: number;
  /** Abstand, den die Kamera von Wandflächen hält (Nahclip). */
  wallRadius: number;
  /** Vertikale Mausachse umkehren. */
  invertY: boolean;
}

export const DEFAULT_THIRD_PERSON: ThirdPersonConfig = {
  distance: 6,
  minPitch: 0.1,
  maxPitch: 1.2,
  sensitivity: 0.0025,
  damping: 12,
  clearance: 0.4,
  wallRadius: 0.35,
  invertY: false,
};

const COLLISION_STEPS = 20;

/**
 * Wie weit die Kamera vom Ziel aus auf dem Weg `offset` kommen darf (0..1, mindestens 0.05).
 * Gelände und Quader (mit Radius `wallRadius` um die Kamera) zählen als Hindernis.
 * Abgetastet in festen Schritten, also kein Durchschlüpfen durch dünne Wände.
 */
export function cameraFraction(
  target: Vec3,
  offset: Vec3,
  groundHeight: (x: number, z: number) => number,
  clearance: number,
  colliders: ColliderSet | null,
  wallRadius: number,
): number {
  for (let k = 1; k <= COLLISION_STEPS; k++) {
    const t = k / COLLISION_STEPS;
    const px = target.x + offset.x * t;
    const py = target.y + offset.y * t;
    const pz = target.z + offset.z * t;
    let floor = groundHeight(px, pz);
    if (colliders) floor = Math.max(floor, colliders.topNear(px, pz, wallRadius));
    if (py < floor + clearance) return Math.max(0.05, (k - 1) / COLLISION_STEPS);
  }
  return 1;
}

/**
 * Kamera hinter der Figur. Yaw 0 steht hinter der Figur bei +Z und blickt nach -Z.
 * Kollision: Die Kamera rückt näher, wenn Gelände oder ein Quader dazwischen liegt.
 */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.35;
  private readonly position = new THREE.Vector3();
  private initialized = false;
  private lastDistance = 0;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly config: ThirdPersonConfig = DEFAULT_THIRD_PERSON,
  ) {}

  /** Mausbewegung in Pixeln. Mit Maus nach rechts dreht der Blick nach rechts. */
  applyLook(dx: number, dy: number): void {
    const s = this.config.sensitivity;
    const sign = this.config.invertY ? -1 : 1;
    this.yaw -= dx * s;
    this.pitch = Math.min(
      Math.max(this.pitch + sign * dy * s, this.config.minPitch),
      this.config.maxPitch,
    );
  }

  update(
    target: Vec3,
    dt: number,
    groundHeight: (x: number, z: number) => number,
    colliders: ColliderSet | null = null,
  ): void {
    const { distance, damping, clearance, wallRadius } = this.config;
    const horizontal = Math.cos(this.pitch) * distance;
    const vertical = Math.sin(this.pitch) * distance;
    const offset: Vec3 = {
      x: Math.sin(this.yaw) * horizontal,
      y: vertical,
      z: Math.cos(this.yaw) * horizontal,
    };

    const fraction = cameraFraction(
      target,
      offset,
      groundHeight,
      clearance,
      colliders,
      wallRadius,
    );
    const desiredX = target.x + offset.x * fraction;
    const desiredY = target.y + offset.y * fraction;
    const desiredZ = target.z + offset.z * fraction;

    if (!this.initialized) {
      this.position.set(desiredX, desiredY, desiredZ);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-damping * dt);
      this.position.x += (desiredX - this.position.x) * k;
      this.position.y += (desiredY - this.position.y) * k;
      this.position.z += (desiredZ - this.position.z) * k;
    }

    this.camera.position.copy(this.position);
    this.camera.lookAt(target.x, target.y, target.z);

    const dx = this.position.x - target.x;
    const dy = this.position.y - target.y;
    const dz = this.position.z - target.z;
    this.lastDistance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /** Tatsächlicher Abstand der Kamera zum Ziel (nach Wandkollision und Dämpfung). */
  get cameraDistance(): number {
    return this.lastDistance;
  }
}
