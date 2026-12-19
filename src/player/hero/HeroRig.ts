import * as THREE from 'three';
import { PartBuilder } from './PartBuilder';
import type { HeroPose } from '../heroPose';

/**
 * Maße in Metern, Ursprung zwischen den Füßen. Vorderseite ist −Z.
 * Die Figur ist aus starren Teilen in einer Gelenk-Hierarchie gebaut (Spielzeugstil wie
 * in elmo-odyssey): jedes Teil dreht sich um sein Gelenk, Pose kommt aus `heroPose.ts`.
 */
const PELVIS_Y = 0.9;
const HIP_X = 0.12;
const SHOULDER_X = 0.27;
const SHOULDER_Y = 0.48;
const HEAD_Y = 0.6;
const ARM_LENGTH = 0.36;
const HAND_Y = -ARM_LENGTH;

/** Farben: grüne Tunika, Mütze, braune Stiefel, Holzschild, Stahlschwert. */
export const HERO_COLORS = {
  skin: '#f2c9a0',
  eye: '#1d1d22',
  tunic: '#3e9a4c',
  tunicDark: '#2d7a3a',
  trim: '#ecdcaa',
  belt: '#6b4426',
  trousers: '#7a5a3a',
  boots: '#5a3b22',
  hair: '#e4b860',
  wood: '#8a5a2b',
  gold: '#d9b45a',
  steel: '#d8dee6',
  grip: '#4a2e1a',
  emblem: '#b8262a',
} as const;

/** Figur mit Gelenken. Hält Pelvis, Rumpf, Kopf, Arme und Beine und die Ausrüstung. */
export class HeroRig {
  readonly root = new THREE.Group();
  private readonly pelvis = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly parts: PartBuilder;

  constructor() {
    this.parts = new PartBuilder(0.45);
    this.root.add(this.pelvis);
    this.pelvis.position.y = PELVIS_Y;
    this.pelvis.add(this.torso, this.legL, this.legR);
    this.torso.add(this.head, this.armL, this.armR);
    this.head.position.y = HEAD_Y;
    this.armL.position.set(-SHOULDER_X, SHOULDER_Y, 0);
    this.armR.position.set(SHOULDER_X, SHOULDER_Y, 0);
    this.legL.position.set(-HIP_X, 0, 0);
    this.legR.position.set(HIP_X, 0, 0);
    this.build();
    this.parts.bake(this.root);
  }

  /** Setzt alle Gelenke auf eine Pose. Winkel in Grad, Becken als Absenkung in Metern. */
  applyPose(pose: HeroPose): void {
    this.pelvis.position.y = PELVIS_Y - pose.pelvisDrop;
    setJoint(this.torso, pose.torso);
    setJoint(this.head, pose.head);
    setJoint(this.armL, pose.armL);
    setJoint(this.armR, pose.armR);
    setJoint(this.legL, pose.legL);
    setJoint(this.legR, pose.legR);
  }

  dispose(): void {
    this.parts.dispose();
  }

  private build(): void {
    const p = this.parts;
    const c = HERO_COLORS;
    const skin = p.plastic(c.skin);
    const tunic = p.plastic(c.tunic);
    const tunicDark = p.plastic(c.tunicDark);
    const trim = p.plastic(c.trim);
    const belt = p.plastic(c.belt);
    const trousers = p.plastic(c.trousers);
    const boots = p.plastic(c.boots);
    const hair = p.plastic(c.hair);
    const dark = p.plastic(c.eye);
    const wood = p.plastic(c.wood);
    const gold = p.plastic(c.gold, { metalness: 0.5, roughness: 0.3 });
    const steel = p.plastic(c.steel, { metalness: 0.6, roughness: 0.25 });
    const grip = p.plastic(c.grip);
    const emblem = p.plastic(c.emblem);

    // Becken: Hose und Gürtel.
    p.box(this.pelvis, [0.42, 0.14, 0.26], trousers, [0, 0.02, 0]);

    // Rumpf: Tunika als flacher Zylinder, Kragen und Gürtel.
    p.cylinder(this.torso, 0.2, 0.22, 0.52, tunic, [0, 0.26, 0], undefined, 0.7);
    p.cylinder(this.torso, 0.195, 0.195, 0.04, trim, [0, 0.5, 0], undefined, 0.7);
    p.box(this.torso, [0.46, 0.07, 0.3], belt, [0, 0.04, 0]);
    p.box(this.torso, [0.07, 0.07, 0.02], gold, [0, 0.04, -0.16]);

    // Kopf: Hals, Kugel, Augen, Mützen-Kegel mit Hutkrempe und Haarsträhne.
    p.cylinder(this.head, 0.08, 0.09, 0.08, skin, [0, 0.0, 0]);
    p.sphere(this.head, 0.2, skin, [0, 0.2, 0]);
    // Augen und Mund liegen auf der Kugeloberfläche (Radius 0.2, Mitte bei y 0.2).
    p.sphere(this.head, 0.03, dark, [-0.07, 0.24, -0.19]);
    p.sphere(this.head, 0.03, dark, [0.07, 0.24, -0.19]);
    p.add(
      this.head,
      new THREE.TorusGeometry(0.045, 0.011, 6, 12, Math.PI),
      dark,
      [0, 0.13, -0.19],
      [0, 0, Math.PI],
    );
    p.sphere(this.head, 0.12, hair, [0.04, 0.3, 0.1]);
    p.cylinder(this.head, 0.23, 0.23, 0.05, tunicDark, [0, 0.34, 0]);
    p.cylinder(this.head, 0.0, 0.2, 0.55, tunic, [0, 0.62, 0.08], [0.45, 0, 0]);
    p.cylinder(this.head, 0.0, 0.205, 0.08, trim, [0, 0.38, -0.06], [-0.25, 0, 0]);

    // Arme: Ärmel, Hand, Schwert (rechts) und Schild (links).
    for (const arm of [this.armL, this.armR]) {
      p.sphere(arm, 0.085, tunic, [0, 0, 0]);
      p.cylinder(arm, 0.072, 0.066, ARM_LENGTH, tunic, [0, -ARM_LENGTH / 2, 0]);
      p.sphere(arm, 0.07, skin, [0, HAND_Y - 0.01, 0]);
    }
    p.cylinder(this.armR, 0.022, 0.022, 0.14, grip, [0, HAND_Y - 0.07, 0]);
    p.box(this.armR, [0.2, 0.035, 0.05], gold, [0, HAND_Y + 0.0, 0]);
    p.box(this.armR, [0.05, 0.72, 0.012], steel, [0, HAND_Y - 0.44, 0]);
    p.cylinder(
      this.armL,
      0.27,
      0.27,
      0.04,
      wood,
      [-0.03, HAND_Y - 0.04, -0.06],
      [Math.PI / 2, 0, 0],
    );
    p.add(this.armL, new THREE.TorusGeometry(0.27, 0.02, 6, 24), gold, [
      -0.03,
      HAND_Y - 0.04,
      -0.07,
    ]);
    p.sphere(this.armL, 0.04, gold, [-0.03, HAND_Y - 0.04, -0.08]);
    p.cylinder(
      this.armL,
      0.07,
      0.07,
      0.02,
      emblem,
      [-0.03, HAND_Y - 0.04, -0.085],
      [Math.PI / 2, 0, 0],
    );

    // Beine: Hose bis zum Stiefel, Stiefel mit Sohle.
    for (const leg of [this.legL, this.legR]) {
      p.box(leg, [0.2, 0.72, 0.22], trousers, [0, -0.36, 0]);
      p.box(leg, [0.22, 0.24, 0.27], boots, [0, -0.78, -0.02]);
    }
  }
}

function setJoint(
  group: THREE.Object3D,
  degrees: readonly [number, number, number],
): void {
  const k = Math.PI / 180;
  group.rotation.set(degrees[0] * k, degrees[1] * k, degrees[2] * k);
}
