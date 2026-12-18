import * as THREE from 'three';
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
  invertY: false,
};

const COLLISION_STEPS = 20;

/**
 * Kamera hinter der Figur. Yaw 0 steht hinter der Figur bei +Z und blickt nach -Z.
 * Kollision: Die Kamera rückt näher, wenn das Gelände dazwischen liegt.
 */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.35;
  private readonly position = new THREE.Vector3();
  private initialized = false;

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

  update(target: Vec3, dt: number, groundHeight: (x: number, z: number) => number): void {
    const { distance, damping, clearance } = this.config;
    const horizontal = Math.cos(this.pitch) * distance;
    const vertical = Math.sin(this.pitch) * distance;
    const offsetX = Math.sin(this.yaw) * horizontal;
    const offsetY = vertical;
    const offsetZ = Math.cos(this.yaw) * horizontal;

    // Vom Ziel aus Richtung Kamera prüfen, bis zum ersten Hindernis.
    let fraction = 1;
    for (let k = 1; k <= COLLISION_STEPS; k++) {
      const t = k / COLLISION_STEPS;
      const px = target.x + offsetX * t;
      const py = target.y + offsetY * t;
      const pz = target.z + offsetZ * t;
      if (py < groundHeight(px, pz) + clearance) {
        fraction = Math.max(0.05, (k - 1) / COLLISION_STEPS);
        break;
      }
    }

    const desiredX = target.x + offsetX * fraction;
    const desiredY = target.y + offsetY * fraction;
    const desiredZ = target.z + offsetZ * fraction;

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
  }
}
