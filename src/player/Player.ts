import * as THREE from 'three';
import type { ColliderSet } from '../collision/ColliderSet';
import {
  createSwing,
  inStrikeArc,
  startSwing,
  stepSwing,
  type Swing,
} from '../combat/swing';
import type { Ground, Vec3 } from '../world/HeightField';
import type { CharacterAssets } from './characterAssets';
import {
  ANIM_STATES,
  CLIP_FOR_STATE,
  selectAnimState,
  type AnimState,
} from './PlayerAnimation';
import {
  createBody,
  stepBody,
  type BodyState,
  type MoveInput,
  type MovementParams,
} from './PlayerMovement';

/** Überblendzeit zwischen zwei Clips (s). */
const FADE_SECONDS = 0.2;
/** Herzen (Lebenspunkte) und Unverwundbarkeit nach einem Treffer (s). */
export const PLAYER_MAX_HP = 6;
const INVULNERABLE_TIME = 1;
const HIT_KNOCKBACK = 1.2;

/**
 * Die Spielfigur: Zustand (Simulation) und animiertes Modell (Darstellung).
 * Die Bewegung läuft in festen Schritten, die Darstellung wird zwischen Schritten interpoliert.
 * Das Modell kommt aus `characterAssets`; die Füße liegen im Ursprung.
 */
export class Player {
  readonly object = new THREE.Group();
  readonly body: BodyState;

  private prev: Vec3;
  private rendered: Vec3;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Record<AnimState, THREE.AnimationAction>;
  private current: AnimState | null = null;
  private opacity = 1;
  /** Schwertschlag des Spielers. */
  readonly swing: Swing = createSwing();
  /** Lebenspunkte und verbleibende Unverwundbarkeit. */
  hp = PLAYER_MAX_HP;
  private invulnerable = 0;
  private readonly spawnX: number;
  private readonly spawnZ: number;
  private readonly attackDuration: number;
  private readonly baseMaterial = new Map<
    THREE.Material,
    { transparent: boolean; opacity: number; depthWrite: boolean }
  >();

  constructor(
    ground: Ground,
    spawnX: number,
    spawnZ: number,
    character: CharacterAssets,
  ) {
    this.spawnX = spawnX;
    this.spawnZ = spawnZ;
    this.body = createBody(spawnX, spawnZ, ground);
    this.prev = { x: this.body.x, y: this.body.y, z: this.body.z };
    this.rendered = { ...this.prev };

    this.object.add(character.model);
    character.model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    this.mixer = new THREE.AnimationMixer(character.model);
    this.actions = this.createActions(character.clips);
    this.attackDuration = this.actions.attack.getClip().duration;
  }

  /** Startet einen Schlag, falls keiner läuft. Gibt zurück, ob er begonnen hat. */
  tryAttack(): boolean {
    return startSwing(this.swing, this.attackDuration);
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
   * wird die Figur am Spawn neu gesetzt. Gibt zurück, was passiert ist.
   */
  takeDamage(amount: number, fx: number, fz: number): 'ignored' | 'hit' | 'died' {
    if (this.invulnerable > 0 || this.hp <= 0) return 'ignored';
    this.hp = Math.max(0, this.hp - amount);
    this.invulnerable = INVULNERABLE_TIME;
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

  private createActions(
    clips: THREE.AnimationClip[],
  ): Record<AnimState, THREE.AnimationAction> {
    const actions = {} as Record<AnimState, THREE.AnimationAction>;
    for (const state of ANIM_STATES) {
      const choice = CLIP_FOR_STATE[state];
      const clip = THREE.AnimationClip.findByName(clips, choice.clip);
      if (!clip) throw new Error(`Animationsclip fehlt: ${choice.clip}`);
      const action = this.mixer.clipAction(clip);
      action.setLoop(choice.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = choice.once;
      actions[state] = action;
    }
    return actions;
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

    this.playState(this.swing.running ? 'attack' : selectAnimState(b));
    this.mixer.update(frameDt);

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

  /** Wechselt zum Clip des Zustands. Gleicher Clip: nur das Tempo ändert sich. */
  private playState(state: AnimState): void {
    if (state === this.current) return;
    const next = this.actions[state];
    const prev = this.current ? this.actions[this.current] : null;
    this.current = state;
    next.timeScale = CLIP_FOR_STATE[state].timeScale;
    if (next === prev) return;
    prev?.fadeOut(FADE_SECONDS);
    next.reset().fadeIn(FADE_SECONDS).play();
  }
}
