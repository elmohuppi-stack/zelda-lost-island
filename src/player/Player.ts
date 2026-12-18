import * as THREE from 'three';
import type { Ground, Vec3 } from '../world/HeightField';
import {
  createBody,
  stepBody,
  type BodyState,
  type MoveInput,
  type MovementParams,
} from './PlayerMovement';

const CAPSULE_RADIUS = 0.35;
const CAPSULE_LENGTH = 0.9;
/** Mittelpunkt der Kapsel über dem Boden (Füße = Ursprung). */
const CAPSULE_CENTER_Y = CAPSULE_RADIUS + CAPSULE_LENGTH / 2;

/**
 * Die Spielfigur: Zustand, Platzhalter-Mesh und Interpolation zwischen Simulationsschritten.
 * Phase 1: Kapsel als Platzhalter, Animationen folgen in Phase 2.
 */
export class Player {
  readonly object = new THREE.Group();
  readonly body: BodyState;

  private prev: Vec3;
  private rendered: Vec3;

  constructor(ground: Ground, spawnX: number, spawnZ: number) {
    this.body = createBody(spawnX, spawnZ, ground);
    this.prev = { x: this.body.x, y: this.body.y, z: this.body.z };
    this.rendered = { ...this.prev };

    const capsule = new THREE.Mesh(
      new THREE.CapsuleGeometry(CAPSULE_RADIUS, CAPSULE_LENGTH, 4, 10),
      new THREE.MeshLambertMaterial({ color: 0x2c6fbf }),
    );
    capsule.position.y = CAPSULE_CENTER_Y;
    this.object.add(capsule);

    // Kleine Nase zeigt die Blickrichtung an (+Z ist vorne).
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.2),
      new THREE.MeshLambertMaterial({ color: 0xf2a65a }),
    );
    nose.position.set(0, CAPSULE_CENTER_Y + 0.2, CAPSULE_RADIUS + 0.05);
    this.object.add(nose);
  }

  /** Merkt die Position vor dem Schritt, für die Interpolation. */
  beginStep(): void {
    this.prev = { x: this.body.x, y: this.body.y, z: this.body.z };
  }

  step(
    input: MoveInput,
    cameraYaw: number,
    ground: Ground,
    dt: number,
    p?: MovementParams,
  ): void {
    stepBody(this.body, input, cameraYaw, ground, dt, p);
  }

  /** Setzt die Darstellung zwischen letztem und aktuellem Schritt (alpha 0..1). */
  render(alpha: number): Vec3 {
    const b = this.body;
    this.rendered = {
      x: this.prev.x + (b.x - this.prev.x) * alpha,
      y: this.prev.y + (b.y - this.prev.y) * alpha,
      z: this.prev.z + (b.z - this.prev.z) * alpha,
    };
    this.object.position.set(this.rendered.x, this.rendered.y, this.rendered.z);
    this.object.rotation.y = b.yaw;
    return this.rendered;
  }
}
