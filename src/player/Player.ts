import * as THREE from 'three';
import type { ColliderSet } from '../collision/ColliderSet';
import type { Ground, Vec3 } from '../world/HeightField';
import {
  blendPose,
  REST_POSE,
  selectAnimState,
  targetPose,
  type Pose,
} from './PlayerAnimation';
import {
  createBody,
  stepBody,
  type BodyState,
  type MoveInput,
  type MovementParams,
} from './PlayerMovement';

/** Körpermaße in Metern. Die Füße liegen im Ursprung der Figur. */
const HIP_Y = 0.85;
const SHOULDER_Y = 1.3;
const HEAD_Y = 1.5;
const LEG_LENGTH = 0.8;
const ARM_LENGTH = 0.7;
/** Wie schnell die Animation zur Zielpose hin überblendet (1/s). */
const POSE_BLEND_RATE = 14;
/** Zurückgelegte Strecke für einen vollen Schrittzyklus (m). */
const STRIDE_LENGTH = 1.2;

const COLOR_TUNIC = 0x2c6fbf;
const COLOR_SKIN = 0xf1c8a0;
const COLOR_PANTS = 0x5a4632;
const COLOR_HAIR = 0x6b3e1f;

/**
 * Die Spielfigur: Zustand, Gelenk-Mesh (Platzhalter) und Animation.
 * Die Bewegung läuft in festen Schritten, die Darstellung wird zwischen Schritten interpoliert.
 *
 * Hierarchie: root (Füße) → legs (Hüfte), torso (Hüfte, Vorbeugen und Wippen) → arms (Schulter), head.
 */
export class Player {
  readonly object = new THREE.Group();
  readonly body: BodyState;

  private prev: Vec3;
  private rendered: Vec3;
  private readonly root = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private pose: Pose = { ...REST_POSE };
  private phase = 0;
  private time = 0;

  constructor(ground: Ground, spawnX: number, spawnZ: number) {
    this.body = createBody(spawnX, spawnZ, ground);
    this.prev = { x: this.body.x, y: this.body.y, z: this.body.z };
    this.rendered = { ...this.prev };

    this.object.add(this.root);
    this.root.add(this.torso);
    this.torso.position.y = HIP_Y;

    const tunic = new THREE.MeshLambertMaterial({ color: COLOR_TUNIC });
    const skin = new THREE.MeshLambertMaterial({ color: COLOR_SKIN });
    const pants = new THREE.MeshLambertMaterial({ color: COLOR_PANTS });
    const hair = new THREE.MeshLambertMaterial({ color: COLOR_HAIR });

    // Oberkörper (Koordinaten relativ zur Hüfte).
    const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8), tunic);
    torsoMesh.position.y = (SHOULDER_Y - HIP_Y) / 2 + 0.05;
    this.torso.add(torsoMesh);

    // Kopf mit Haaren und Nase als Blickrichtung (+Z ist vorne).
    const headY = HEAD_Y - HIP_Y;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skin);
    head.position.y = headY;
    this.torso.add(head);
    const hairMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      hair,
    );
    hairMesh.position.y = headY + 0.02;
    this.torso.add(hairMesh);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), skin);
    nose.position.set(0, headY - 0.02, 0.2);
    this.torso.add(nose);

    // Arme (an der Schulter) und Beine (an der Hüfte). Die Meshes hängen nach unten.
    const armGeo = new THREE.BoxGeometry(0.14, ARM_LENGTH, 0.14);
    const legGeo = new THREE.BoxGeometry(0.17, LEG_LENGTH, 0.18);
    this.attachLimb(
      this.armL,
      this.torso,
      -0.3,
      SHOULDER_Y - HIP_Y,
      armGeo,
      tunic,
      ARM_LENGTH,
    );
    this.attachLimb(
      this.armR,
      this.torso,
      0.3,
      SHOULDER_Y - HIP_Y,
      armGeo,
      tunic,
      ARM_LENGTH,
    );
    this.attachLimb(this.legL, this.root, -0.12, HIP_Y, legGeo, pants, LEG_LENGTH);
    this.attachLimb(this.legR, this.root, 0.12, HIP_Y, legGeo, pants, LEG_LENGTH);
  }

  /** Hängt ein Glied mit Drehpunkt (pivot) an `parent` und fügt das Mesh darunter ein. */
  private attachLimb(
    pivot: THREE.Group,
    parent: THREE.Object3D,
    x: number,
    y: number,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    length: number,
  ): void {
    pivot.position.set(x, y, 0);
    parent.add(pivot);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = -length / 2;
    pivot.add(mesh);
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
    colliders: ColliderSet | null,
    p?: MovementParams,
  ): void {
    stepBody(this.body, input, cameraYaw, ground, dt, p, colliders);
  }

  /**
   * Setzt die Darstellung zwischen letztem und aktuellem Schritt (alpha 0..1)
   * und spielt die Animation ab. `frameDt` ist die reale Zeit seit dem letzten Bild.
   */
  render(alpha: number, frameDt: number): Vec3 {
    const b = this.body;
    this.rendered = {
      x: this.prev.x + (b.x - this.prev.x) * alpha,
      y: this.prev.y + (b.y - this.prev.y) * alpha,
      z: this.prev.z + (b.z - this.prev.z) * alpha,
    };
    this.object.position.set(this.rendered.x, this.rendered.y, this.rendered.z);
    this.object.rotation.y = b.yaw;

    const speed = Math.hypot(b.vx, b.vz);
    this.time += frameDt;
    this.phase += ((speed * frameDt) / STRIDE_LENGTH) * Math.PI * 2;

    const target = targetPose(selectAnimState(b), this.phase, this.time);
    this.pose = blendPose(this.pose, target, frameDt * POSE_BLEND_RATE);
    this.applyPose(this.pose);

    return this.rendered;
  }

  private applyPose(pose: Pose): void {
    this.armL.rotation.set(pose.armL, 0, pose.armSpreadL);
    this.armR.rotation.set(pose.armR, 0, -pose.armSpreadR);
    this.legL.rotation.set(pose.legL, 0, 0);
    this.legR.rotation.set(pose.legR, 0, 0);
    this.torso.rotation.x = pose.lean;
    this.torso.position.y = HIP_Y + pose.bob;
    this.root.scale.set(1, pose.squash, 1);
  }
}
