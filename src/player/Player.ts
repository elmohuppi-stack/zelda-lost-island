import * as THREE from 'three';
import type { ColliderSet } from '../collision/ColliderSet';
import {
  createSwing,
  inStrikeArc,
  startSwing,
  stepSwing,
  type Swing,
} from '../combat/swing';
import { isBlockedFrom } from '../combat/defense';
import type { Ground, Vec3 } from '../world/HeightField';
import { HeroRig } from './hero/HeroRig';
import {
  heroPose,
  ATTACK_SECONDS,
  HURT_SECONDS,
  ROLL_SECONDS,
  STRIDE_METERS,
} from './heroPose';
import { selectAnimState, type AnimState } from './PlayerAnimation';
import {
  createBody,
  stepBody,
  type BodyState,
  type MoveInput,
  type MovementParams,
} from './PlayerMovement';

/** Herzen (Lebenspunkte) und Unverwundbarkeit nach einem Treffer (s). */
export const PLAYER_MAX_HP = 6;
const INVULNERABLE_TIME = 1;
const HIT_KNOCKBACK = 1.2;
/** Ausweichrolle: Geschwindigkeit (m/s) während der Animation. */
const ROLL_SPEED = 6;
/** Rückstoß, wenn ein Angriff am Schild abprallt (m). */
const BLOCK_KNOCKBACK = 0.3;

/**
 * Die Spielfigur: Zustand (Simulation) und Figur aus Teilen (Darstellung, `hero/HeroRig`).
 * Die Bewegung läuft in festen Schritten, die Darstellung wird zwischen Schritten interpoliert.
 * Die Füße liegen im Ursprung.
 */
export class Player {
  readonly object = new THREE.Group();
  readonly body: BodyState;

  private prev: Vec3;
  private rendered: Vec3;
  private readonly rig = new HeroRig();
  private state: AnimState = 'idle';
  private stateTime = 0;
  /** Schrittzyklus in Umdrehungen und Laufzeit für das Atmen. */
  private phase = 0;
  private clock = 0;
  private hurtTime = 0;
  private opacity = 1;
  /** Schwertschlag des Spielers. */
  readonly swing: Swing = createSwing();
  /** Lebenspunkte und verbleibende Unverwundbarkeit. */
  hp = PLAYER_MAX_HP;
  private invulnerable = 0;
  private readonly spawnX: number;
  private readonly spawnZ: number;
  private rollTime = 0;
  private rollDx = 0;
  private rollDz = 0;
  /** Schild gehoben (Rechtsklick). */
  blocking = false;
  private readonly baseMaterial = new Map<
    THREE.Material,
    { transparent: boolean; opacity: number; depthWrite: boolean }
  >();

  constructor(ground: Ground, spawnX: number, spawnZ: number) {
    this.spawnX = spawnX;
    this.spawnZ = spawnZ;
    this.body = createBody(spawnX, spawnZ, ground);
    this.prev = { x: this.body.x, y: this.body.y, z: this.body.z };
    this.rendered = { ...this.prev };
    this.object.add(this.rig.root);
    this.rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  get rolling(): boolean {
    return this.rollTime > 0;
  }

  /** Heilt um `amount` Herzen, höchstens bis zum Maximum. */
  heal(amount: number): void {
    this.hp = Math.min(PLAYER_MAX_HP, this.hp + amount);
  }

  /** Hebt oder senkt den Schild. */
  setBlocking(on: boolean): void {
    this.blocking = on;
  }

  /** Blickrichtung setzen (z. B. auf ein anvisiertes Ziel). */
  setFacing(yaw: number): void {
    this.body.yaw = yaw;
  }

  /**
   * Startet eine Ausweichrolle in Richtung (dx, dz). Ohne Richtung rollt die Figur nach vorn.
   * Nur am Boden und ohne laufenden Schlag. Gibt zurück, ob sie begonnen hat.
   */
  tryRoll(dx: number, dz: number): boolean {
    if (this.rollTime > 0 || this.swing.running || !this.body.grounded) return false;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      this.rollDx = dx / len;
      this.rollDz = dz / len;
    } else {
      this.rollDx = -Math.sin(this.body.yaw);
      this.rollDz = -Math.cos(this.body.yaw);
    }
    this.rollTime = ROLL_SECONDS;
    this.setBlocking(false);
    return true;
  }

  /** Bewegt die Figur während der Rolle und zählt die Zeit herunter. */
  updateRoll(dt: number, ground: Ground, colliders: ColliderSet | null): void {
    if (this.rollTime <= 0) return;
    const b = this.body;
    const nx = b.x + this.rollDx * ROLL_SPEED * dt;
    const nz = b.z + this.rollDz * ROLL_SPEED * dt;
    const blocked =
      colliders !== null && colliders.topNear(nx, nz, 0.4) > ground.height(nx, nz) + 0.4;
    if (!blocked) {
      b.x = nx;
      b.z = nz;
    }
    this.rollTime = Math.max(0, this.rollTime - dt);
  }

  /** Startet einen Schlag, falls keiner läuft. Gibt zurück, ob er begonnen hat. */
  tryAttack(): boolean {
    if (this.rollTime > 0) return false;
    return startSwing(this.swing, ATTACK_SECONDS);
  }

  /** Schreitet den Schlag voran. Gibt zurück, ob das Trefferfenster gerade offen ist. */
  updateSwing(dt: number): boolean {
    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);
    return stepSwing(this.swing, dt);
  }

  /** Trifft ein Ziel an (x, z) mit dem laufenden Schlag? Ein Ziel nur einmal pro Schlag. */
  strikes(id: string, x: number, z: number): boolean {
    if (!this.swing.running || this.swing.hit.has(id)) return false;
    if (!inStrikeArc(this.body.x, this.body.z, this.body.yaw, x, z)) return false;
    this.swing.hit.add(id);
    return true;
  }

  /**
   * Schaden durch einen Gegner an (fx, fz). Rückstoß weg von dort. Bei 0 Herzen
   * wird die Figur am Spawn neu gesetzt. Während der Rolle und hinter dem Schild
   * bleibt der Schaden aus. Gibt zurück, was passiert ist.
   */
  takeDamage(
    amount: number,
    fx: number,
    fz: number,
  ): 'ignored' | 'hit' | 'blocked' | 'died' {
    if (this.invulnerable > 0 || this.hp <= 0 || this.rollTime > 0) return 'ignored';
    if (this.blocking && isBlockedFrom(this.body.yaw, this.body.x, this.body.z, fx, fz)) {
      const d = Math.max(Math.hypot(this.body.x - fx, this.body.z - fz), 1e-6);
      this.body.x += ((this.body.x - fx) / d) * BLOCK_KNOCKBACK;
      this.body.z += ((this.body.z - fz) / d) * BLOCK_KNOCKBACK;
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invulnerable = INVULNERABLE_TIME;
    this.hurtTime = HURT_SECONDS;
    if (this.hp === 0) {
      this.respawn();
      return 'died';
    }
    const d = Math.max(Math.hypot(this.body.x - fx, this.body.z - fz), 1e-6);
    this.body.x += ((this.body.x - fx) / d) * HIT_KNOCKBACK;
    this.body.z += ((this.body.z - fz) / d) * HIT_KNOCKBACK;
    return 'hit';
  }

  private respawn(): void {
    this.hp = PLAYER_MAX_HP;
    this.body.x = this.spawnX;
    this.body.z = this.spawnZ;
    this.body.vx = 0;
    this.body.vz = 0;
    this.swing.running = false;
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

    const state: AnimState =
      this.rollTime > 0 ? 'roll' : this.swing.running ? 'attack' : selectAnimState(b);
    if (state !== this.state) {
      this.state = state;
      this.stateTime = 0;
    }
    this.stateTime += frameDt;
    this.clock += frameDt;
    this.hurtTime = Math.max(0, this.hurtTime - frameDt);
    // Schritte zählen nur am Boden und nach zurückgelegter Strecke.
    if (b.grounded) {
      this.phase += (Math.hypot(b.vx, b.vz) * frameDt) / STRIDE_METERS;
    }
    this.rig.applyPose(
      heroPose({
        state,
        stateTime: this.stateTime,
        attackProgress:
          this.swing.duration > 0 ? this.swing.elapsed / this.swing.duration : 0,
        phase: this.phase,
        blocking: this.blocking,
        hurt: this.hurtTime / HURT_SECONDS,
        time: this.clock,
      }),
    );

    return this.rendered;
  }

  /**
   * Blendet das Modell aus (0..1 = Deckkraft). Ursprüngliche Material-Werte bleiben erhalten,
   * voll sichtbar stellt wieder alles her.
   */
  setOpacity(opacity: number): void {
    if (opacity === this.opacity) return;
    this.opacity = opacity;
    const full = opacity >= 1;
    this.object.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of materials) {
        let base = this.baseMaterial.get(m);
        if (!base) {
          base = {
            transparent: m.transparent,
            opacity: m.opacity,
            depthWrite: m.depthWrite,
          };
          this.baseMaterial.set(m, base);
        }
        const transparent = full ? base.transparent : true;
        if (m.transparent !== transparent) m.needsUpdate = true;
        m.transparent = transparent;
        m.opacity = full ? base.opacity : base.opacity * opacity;
        m.depthWrite = full ? base.depthWrite : false;
      }
    });
  }
}
