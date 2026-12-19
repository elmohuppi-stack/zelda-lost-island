import * as THREE from 'three';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { InputManager } from '../input/InputManager';
import { InteractionSystem, type Interactable } from '../interaction/InteractionSystem';
import type { CharacterAssets } from '../player/characterAssets';
import { Enemy } from '../enemy/Enemy';
import { ENEMY_TUNING } from '../enemy/brain';
import {
  BLOCK_SPEED_FACTOR,
  LOCK_BREAK_RANGE,
  LOCK_RANGE,
  nearestIndex,
} from '../combat/defense';
import { lerpAngle } from '../player/PlayerMovement';
import { Dialogue } from '../game/dialogue';
import { Inventory, type ItemDef } from '../game/inventory';
import { createChest, createNpcBody } from '../npc/props';
import { QuestManager, type QuestResult } from '../quests/quests';
import { DialogPanel, InventoryPanel, QuestTracker } from '../ui/panels';
import type { ChestObject, NpcObject, NpcPhase, WorldObject } from '../world/worldData';
import { figureOpacity } from '../player/figureFade';
import { Player, PLAYER_MAX_HP } from '../player/Player';
import type { Vec3 } from '../world/HeightField';
import { SHADOW_HALF_EXTENT, sunPositionFor } from '../world/lighting';
import { createSky } from '../world/sky';
import type { WorldData } from '../world/worldData';
import { World } from '../world/World';
import { FixedStepLoop } from './GameLoop';

/** Maximaler Pixel-Ratio, um auf HiDPI-Displays die GPU-Last zu begrenzen. */
export const MAX_PIXEL_RATIO = 2;

/** Schrittweite der Simulation in Sekunden (60 Hz, siehe BAU.md Abschnitt 3). */
export const SIM_STEP = 1 / 60;

/** Obergrenze für ein einzelnes Frame-Delta, verhindert Spiralen nach Tab-Wechsel. */
export const MAX_FRAME_DELTA = 0.1;

/** Höhe des Blickpunkts über den Füßen der Figur. */
const LOOK_HEIGHT = 1.3;
const SKY_COLOR = 0x9ed8f0;
const SKY_ZENITH = 0x4f9fe0;
/** Kurzes Einfrieren der Simulation bei einem Treffer (s), macht Schläge spürbar. */
const HIT_STOP_SECONDS = 0.07;
/** Wie schnell die Kamera auf ein anvisiertes Ziel schwenkt (1/s). */
const LOCK_TURN_RATE = 6;
/** Wie lange eine Interaktionsmeldung sichtbar bleibt (ms). */
const MESSAGE_MS = 4000;
/** Anzahl der Plätze im Inventar. */
const INVENTORY_SLOTS = 16;
/** Farbe der Greybox-NPCs. */
const NPC_COLOR = 0x2f7fb8;

export interface FrameStats {
  fps: number;
  frameMs: number;
  /** Zusätzliche Zeilen für das Debug-Overlay. */
  extra: string[];
}

/**
 * Hauptklasse: Renderer, Szene, Spiel-Zustand und Game Loop.
 * Start und Fortsetzen per Klick, Pause bei Verlust des Mauszeigers oder Tab-Wechsel.
 */
export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly world: World;
  readonly player: Player;
  readonly thirdPerson: ThirdPersonCamera;
  onFrame: ((stats: FrameStats) => void) | null = null;

  private readonly input: InputManager;
  private readonly interaction: InteractionSystem;
  private readonly sun: THREE.DirectionalLight;
  private readonly enemies: Enemy[] = [];
  /** Anvisierter Gegner (Q), oder null. */
  private lock: Enemy | null = null;
  /** Offenes Fenster, das die Welt anhält: Gespräch, Inventar oder keines. */
  private modal: 'none' | 'dialog' | 'inventory' = 'none';
  private dialogue: Dialogue | null = null;
  /** Meldungen, die nach einem Gespräch erscheinen (z. B. Belohnung). */
  private pendingMessages: string[] = [];
  private readonly objectsById = new Map<string, WorldObject>();
  private readonly chests = new Map<string, { lid: THREE.Object3D }>();
  private readonly npcPhases = new Map<string, NpcPhase>();
  private readonly inventory: Inventory;
  private readonly itemDefs = new Map<string, ItemDef>();
  private readonly quests: QuestManager;
  private readonly dialogPanel: DialogPanel;
  private readonly inventoryPanel: InventoryPanel;
  private readonly questTracker: QuestTracker;
  private inventoryKey = '';
  private hitStop = 0;
  private readonly heartsEl: HTMLElement;
  private readonly lockEl: HTMLElement;
  private readonly loop = new FixedStepLoop(SIM_STEP, MAX_FRAME_DELTA);
  private readonly fpsSamples: number[] = [];
  private readonly menu: HTMLElement | null;
  private readonly menuText: HTMLElement | null;
  private readonly promptEl: HTMLElement | null;
  private readonly messageEl: HTMLElement | null;
  private lastTime = 0;
  private running = false;
  private playing = false;
  private started = false;
  private messageUntil = 0;

  constructor(
    container: HTMLElement,
    ui: {
      menu: HTMLElement | null;
      prompt: HTMLElement | null;
      message: HTMLElement | null;
    },
    character: CharacterAssets,
    worldData: WorldData,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(SKY_COLOR);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY_COLOR);
    this.scene.fog = new THREE.Fog(SKY_COLOR, 120, 380);
    this.scene.add(createSky(SKY_COLOR, SKY_ZENITH));

    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );

    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6b8f3a, 0.9));
    // Eine Sonne mit Schatten. Ihr Schattenbereich wandert mit dem Spieler (BAU.md Phase 3.6).
    const sun = new THREE.DirectionalLight(0xfff4e0, 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
    const shadowCam = sun.shadow.camera;
    shadowCam.left = -SHADOW_HALF_EXTENT;
    shadowCam.right = SHADOW_HALF_EXTENT;
    shadowCam.top = SHADOW_HALF_EXTENT;
    shadowCam.bottom = -SHADOW_HALF_EXTENT;
    shadowCam.near = 1;
    shadowCam.far = 320;
    shadowCam.updateProjectionMatrix();
    this.scene.add(sun.target);
    this.scene.add(sun);
    this.sun = sun;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.world = new World(worldData.island);
    this.scene.add(this.world.group);
    for (const obj of worldData.objects) {
      if (obj.type === 'block') {
        this.world.addBlock(obj.x, obj.z, obj.sizeX, obj.sizeZ, obj.heightAbove);
      }
    }
    this.world.populateVegetation();
    for (const obj of worldData.objects) {
      this.objectsById.set(obj.id, obj);
      if (obj.type === 'chest') this.addChest(obj);
      if (obj.type === 'npc') this.addNpc(obj);
    }
    for (const obj of worldData.objects) {
      if (obj.type !== 'enemy') continue;
      const enemy = new Enemy(
        obj.id,
        obj.kind,
        obj.x,
        obj.z,
        this.world.surface,
        this.world.colliders,
        this.world.toonGradient,
      );
      this.enemies.push(enemy);
      this.scene.add(enemy.object);
    }

    this.player = new Player(this.world.surface, 0, 40, character);
    this.scene.add(this.player.object);

    this.thirdPerson = new ThirdPersonCamera(this.camera);
    this.interaction = new InteractionSystem(
      worldData.objects.flatMap((obj): Interactable[] => {
        if (obj.type === 'sign' || obj.type === 'chest' || obj.type === 'npc') {
          return [
            { id: obj.id, x: obj.x, z: obj.z, radius: obj.radius, prompt: obj.prompt },
          ];
        }
        return [];
      }),
    );
    for (const item of worldData.items) this.itemDefs.set(item.id, item);
    this.inventory = new Inventory(this.itemDefs, INVENTORY_SLOTS);
    this.quests = new QuestManager(worldData.quests);
    this.dialogPanel = new DialogPanel();
    this.inventoryPanel = new InventoryPanel(INVENTORY_SLOTS);
    this.questTracker = new QuestTracker();

    this.input = new InputManager(this.renderer.domElement, {
      onLockChange: (locked) => {
        // Esc oder Verlust des Mauszeigers pausiert das Spiel.
        if (!locked) this.pause();
      },
    });
    this.input.attach();

    this.heartsEl = document.createElement('div');
    this.heartsEl.className = 'hud-hearts';
    this.heartsEl.hidden = true;
    document.body.appendChild(this.heartsEl);
    this.lockEl = document.createElement('div');
    this.lockEl.className = 'hud-lock';
    this.lockEl.hidden = true;
    document.body.appendChild(this.lockEl);

    this.menu = ui.menu;
    this.menuText = ui.menu?.querySelector<HTMLElement>('#menu-text') ?? null;
    this.promptEl = ui.prompt;
    this.messageEl = ui.message;
    this.updateMenu();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('mousedown', this.handleActivate);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  /** Hält den Schattenbereich um den Spieler, die Sonnenrichtung bleibt fest. */
  private followSun(target: Vec3): void {
    this.sun.target.position.set(target.x, target.y, target.z);
    this.sun.target.updateMatrixWorld();
    const p = sunPositionFor(target);
    this.sun.position.set(p.x, p.y, p.z);
  }

  /** Sim-Logik. Läuft in festen Schritten von SIM_STEP. */
  private simulate(dt: number): void {
    const { player, world } = this;
    player.beginStep();
    const input = this.input.snapshot();
    const blocking =
      this.input.isBlocking() &&
      player.body.grounded &&
      !player.swing.running &&
      !player.rolling;
    player.setBlocking(blocking);
    if (blocking) {
      input.moveX *= BLOCK_SPEED_FACTOR;
      input.moveZ *= BLOCK_SPEED_FACTOR;
      input.run = false;
    }
    if (player.rolling) {
      input.moveX = 0;
      input.moveZ = 0;
      input.run = false;
      input.jump = false;
    }
    player.step(input, this.thirdPerson.yaw, world.surface, dt, world.colliders);
    player.updateRoll(dt, world.surface, world.colliders);
    this.updateCombat(dt);
  }

  /** Schwenkt die Kamera auf das anvisierte Ziel und dreht die Figur zu ihm. */
  private updateLock(dt: number): void {
    const target = this.lock;
    if (!target) return;
    const b = this.player.body;
    const vx = target.x - b.x;
    const vz = target.z - b.z;
    if (!target.alive || Math.hypot(vx, vz) > LOCK_BREAK_RANGE) {
      this.lock = null;
      return;
    }
    const yaw = Math.atan2(-vx, -vz);
    this.thirdPerson.yaw = lerpAngle(
      this.thirdPerson.yaw,
      yaw,
      1 - Math.exp(-LOCK_TURN_RATE * dt),
    );
  }

  private toggleLock(): void {
    if (this.lock) {
      this.lock = null;
      return;
    }
    const b = this.player.body;
    const index = nearestIndex(
      b.x,
      b.z,
      this.enemies.map((e) => ({ x: e.x, z: e.z, alive: e.alive })),
      LOCK_RANGE,
    );
    this.lock = index >= 0 ? this.enemies[index] : null;
  }

  /** Startet eine Ausweichrolle in die Richtung, in die gerade gelaufen wird. */
  private startRoll(): void {
    const { moveX, moveZ } = this.input.peekMove();
    const yaw = this.thirdPerson.yaw;
    // Richtungen wie in PlayerMovement: vorn (-sin, -cos), rechts (cos, -sin).
    const dx = Math.cos(yaw) * moveX - Math.sin(yaw) * moveZ;
    const dz = -Math.sin(yaw) * moveX - Math.cos(yaw) * moveZ;
    this.player.tryRoll(dx, dz);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    requestAnimationFrame(this.tick);

    const frameDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.trackFps(frameDelta);

    const look = this.input.consumeLook();
    const wantsInteract = this.input.consumeInteract();
    const wantsAttack = this.input.consumeAttack();
    const wantsLock = this.input.consumeLock();
    const wantsInventory = this.input.consumeInventory();
    const wantsDrink = this.input.consumeDrink();
    const wantsRoll = this.input.consumeRoll();
    this.world.update(now / 1000);
    let alpha = 1;
    if (this.playing) {
      this.thirdPerson.applyLook(look.x, look.y);
      if (wantsInventory) this.toggleInventory();
      if (this.modal === 'dialog') {
        if (wantsInteract) this.advanceDialogue();
        this.loop.reset();
      } else if (this.modal === 'inventory') {
        if (wantsDrink) this.drink();
        this.loop.reset();
      } else {
        if (wantsLock) this.toggleLock();
        this.updateLock(frameDelta);
        if (this.hitStop > 0) {
          this.hitStop = Math.max(0, this.hitStop - frameDelta);
        } else {
          alpha = this.loop.advance(frameDelta, (dt) => this.simulate(dt));
        }
        this.interaction.update(this.player.body.x, this.player.body.z);
        if (wantsInteract) this.useInteraction();
        if (wantsAttack) this.player.tryAttack();
        if (wantsRoll) this.startRoll();
        if (wantsDrink) this.drink();
      }
    } else {
      this.loop.reset();
    }

    const rendered = this.player.render(alpha, frameDelta);
    this.thirdPerson.update(
      { x: rendered.x, y: rendered.y + LOOK_HEIGHT, z: rendered.z },
      Math.min(frameDelta, MAX_FRAME_DELTA),
      (x, z) => this.world.surface.height(x, z),
      this.world.colliders,
    );
    this.player.setOpacity(figureOpacity(this.thirdPerson.cameraDistance));
    this.followSun(rendered);

    this.updateHud();
    this.renderer.render(this.scene, this.camera);

    this.onFrame?.({
      fps: this.currentFps(),
      frameMs: frameDelta * 1000,
      extra: this.describePlayer(),
    });
  };

  /** Ein Schritt der Kampf-Logik: Treffer des Schlags, dann Gegner-Angriffe. */
  private updateCombat(dt: number): void {
    const body = this.player.body;
    if (this.lock) {
      // Mit Ziel blickt die Figur auf den Gegner, nicht in Laufrichtung.
      this.player.setFacing(Math.atan2(-(this.lock.x - body.x), -(this.lock.z - body.z)));
    }
    const swinging = this.player.updateSwing(dt);
    for (const enemy of this.enemies) {
      if (swinging && enemy.alive && this.player.strikes(enemy.id, enemy.x, enemy.z)) {
        const wasAlive = enemy.alive;
        enemy.hit(body.x, body.z);
        this.hitStop = HIT_STOP_SECONDS;
        if (wasAlive && !enemy.alive) {
          const parts = [`${enemy.label} besiegt.`];
          parts.push(
            ...this.questMessages(
              this.quests.handle({ type: 'defeat', kind: enemy.kind }),
            ),
          );
          this.showMessage(parts.join(' '));
        }
      }
    }
    const reach = ENEMY_TUNING.attackRange + 0.5;
    for (const enemy of this.enemies) {
      if (!enemy.update(dt, body.x, body.z)) continue;
      if (Math.hypot(body.x - enemy.x, body.z - enemy.z) > reach) continue;
      if (this.player.takeDamage(1, enemy.x, enemy.z) === 'died') {
        this.showMessage('Du bist gestorben. Du erwachst am Strand.');
      }
    }
  }

  private showMessage(text: string): void {
    if (!this.messageEl) return;
    this.messageEl.textContent = text;
    this.messageEl.hidden = false;
    this.messageUntil = performance.now() + MESSAGE_MS;
  }

  private useInteraction(): void {
    const target = this.interaction.target;
    const obj = target ? this.objectsById.get(target.id) : undefined;
    if (!obj) return;
    switch (obj.type) {
      case 'sign':
        this.showMessage(obj.message);
        break;
      case 'chest':
        this.openChest(obj);
        break;
      case 'npc':
        this.talk(obj);
        break;
      default:
        break;
    }
  }

  private addChest(obj: ChestObject): void {
    const { group, lid } = createChest(this.world.toonGradient);
    group.position.set(obj.x, this.world.surface.height(obj.x, obj.z), obj.z);
    this.scene.add(group);
    this.chests.set(obj.id, { lid });
  }

  private addNpc(obj: NpcObject): void {
    const group = createNpcBody(this.world.toonGradient, NPC_COLOR);
    group.position.set(obj.x, this.world.surface.height(obj.x, obj.z), obj.z);
    this.scene.add(group);
    this.npcPhases.set(obj.id, 'before');
  }

  /** Öffnet eine Truhe einmal und legt den Inhalt ins Inventar. */
  private openChest(obj: ChestObject): void {
    this.chests.get(obj.id)?.lid.rotation.set(-1.4, 0, 0);
    const got: string[] = [];
    for (const [id, count] of Object.entries(obj.contents)) {
      const def = this.itemDefs.get(id);
      const left = this.inventory.add(id, count);
      const taken = count - left;
      if (taken > 0) got.push(`${taken}× ${def?.name ?? id}`);
      if (left > 0) got.push(`Tasche voll, ${left}× ${def?.name ?? id} bleibt liegen`);
    }
    this.interaction.remove(obj.id);
    this.showMessage(
      got.length > 0 ? `Truhe geöffnet: ${got.join(', ')}.` : 'Die Truhe ist leer.',
    );
  }

  /** Spricht mit einem NPC. Die Zeilen hängen davon ab, wie weit die Quest ist. */
  private talk(obj: NpcObject): void {
    const result = this.quests.handle({ type: 'talk', target: obj.id });
    const messages = this.questMessages(result);
    const phase = result.started.length > 0 ? 'before' : this.quests.phaseFor(obj.id);
    this.npcPhases.set(obj.id, phase);
    this.pendingMessages = messages;
    this.dialogue = new Dialogue(obj.name, obj.lines[phase]);
    this.modal = 'dialog';
    this.showDialogueLine();
  }

  private showDialogueLine(): void {
    const d = this.dialogue;
    if (!d) return;
    const { current, total } = d.progress;
    const hint = current < total ? 'E: weiter' : 'E: schließen';
    this.dialogPanel.show(d.speaker, d.line, hint);
  }

  private advanceDialogue(): void {
    if (!this.dialogue) return;
    if (this.dialogue.advance()) {
      this.showDialogueLine();
      return;
    }
    this.dialogue = null;
    this.modal = 'none';
    this.dialogPanel.hide();
    if (this.pendingMessages.length > 0) {
      this.showMessage(this.pendingMessages.join(' '));
      this.pendingMessages = [];
    }
  }

  /** Belohnungen gutschreiben und die Meldungen dafür zurückgeben. */
  private questMessages(result: QuestResult): string[] {
    const out: string[] = [];
    for (const done of result.completed) {
      const rewards: string[] = [];
      for (const [id, count] of Object.entries(done.reward.items)) {
        const def = this.itemDefs.get(id);
        const left = this.inventory.add(id, count);
        if (count - left > 0) rewards.push(`${count - left}× ${def?.name ?? id}`);
      }
      const reward = rewards.length > 0 ? ` Belohnung: ${rewards.join(', ')}.` : '';
      out.push(`Quest abgeschlossen: ${done.title}.${reward}`);
    }
    return out;
  }

  private toggleInventory(): void {
    if (this.modal === 'inventory') {
      this.modal = 'none';
      this.inventoryPanel.root.hidden = true;
    } else if (this.modal === 'none') {
      this.modal = 'inventory';
      this.inventoryPanel.root.hidden = false;
      this.inventoryKey = '';
    }
  }

  /** Trinkt den ersten Herztrank aus dem Inventar. */
  private drink(): void {
    const stack = this.inventory
      .entries()
      .find((s) => (this.itemDefs.get(s.id)?.heal ?? 0) > 0);
    if (!stack) {
      this.showMessage('Kein Herztrank im Inventar.');
      return;
    }
    if (this.player.hp >= PLAYER_MAX_HP) {
      this.showMessage('Du bist schon bei vollen Kräften.');
      return;
    }
    const def = this.itemDefs.get(stack.id);
    const heal = def?.heal ?? 0;
    this.inventory.remove(stack.id, 1);
    this.player.heal(heal);
    this.showMessage(`${def?.name ?? stack.id}: +${heal} Herz.`);
  }

  /** Text der laufenden Quests für die Anzeige oben links. */
  private questText(): string {
    const lines: string[] = [];
    for (const def of this.quests.quests) {
      const state = this.quests.state(def.id);
      const step = this.quests.currentStep(def.id);
      if (!state || !step) continue;
      const count = step.type === 'defeat' ? ` (${state.counter}/${step.count})` : '';
      lines.push(`${def.title}: ${step.text}${count}`);
    }
    return lines.join('\n');
  }

  private updateHud(): void {
    this.heartsEl.hidden = !this.playing;
    this.questTracker.set(this.playing ? this.questText() : '');
    if (this.modal === 'inventory' && this.playing) {
      const entries = this.inventory.entries();
      const key = JSON.stringify(entries);
      if (key !== this.inventoryKey) {
        this.inventoryKey = key;
        this.inventoryPanel.render(entries, (id) => this.itemDefs.get(id));
      }
    }
    const hp = this.player.hp;
    this.heartsEl.textContent = '♥'.repeat(hp) + '♡'.repeat(PLAYER_MAX_HP - hp);
    this.lockEl.hidden = !(this.playing && this.lock);
    if (this.lock) this.lockEl.textContent = `Ziel: ${this.lock.label}`;
    const target = this.playing && this.modal === 'none' ? this.interaction.target : null;
    if (this.promptEl) {
      this.promptEl.hidden = !target;
      if (target) this.promptEl.textContent = `[E] ${target.prompt}`;
    }
    if (
      this.messageEl &&
      !this.messageEl.hidden &&
      performance.now() > this.messageUntil
    ) {
      this.messageEl.hidden = true;
    }
  }

  private describePlayer(): string[] {
    const b = this.player.body;
    const speed = Math.hypot(b.vx, b.vz);
    return [
      `Pos: ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}`,
      `Tempo: ${speed.toFixed(1)} m/s  Boden: ${b.grounded ? 'ja' : 'nein'}${b.steep ? ' (steil)' : ''}`,
      `Ausdauer: ${(b.stamina * 100).toFixed(0)} %  Coyote: ${b.coyote.toFixed(2)}`,
      `Kamera: yaw ${this.thirdPerson.yaw.toFixed(2)}  pitch ${this.thirdPerson.pitch.toFixed(2)}`,
      `HP: ${this.player.hp}/${PLAYER_MAX_HP}  Schlag: ${this.player.swing.running ? 'läuft' : 'bereit'}`,
      `Gegner: ${this.enemies.filter((e) => e.alive).length}/${this.enemies.length}  Schild: ${this.player.blocking ? 'ja' : 'nein'}  Rolle: ${this.player.rolling ? 'ja' : 'nein'}`,
    ];
  }

  private trackFps(frameDelta: number): void {
    this.fpsSamples.push(frameDelta);
    if (this.fpsSamples.length > 60) this.fpsSamples.shift();
  }

  private currentFps(): number {
    const total = this.fpsSamples.reduce((sum, d) => sum + d, 0);
    return total > 0 ? this.fpsSamples.length / total : 0;
  }

  private resume(): void {
    if (this.playing) return;
    this.playing = true;
    this.started = true;
    this.loop.reset();
    this.lastTime = performance.now();
    this.updateMenu();
  }

  private pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.input.reset();
    this.loop.reset();
    this.updateMenu();
  }

  private updateMenu(): void {
    if (this.menu) this.menu.hidden = this.playing;
    if (this.menuText) {
      this.menuText.textContent = this.started
        ? 'Pausiert, klicken zum Fortsetzen'
        : 'Klicken zum Starten';
    }
  }

  /** Erster Klick startet, weiterer Klick setzt fort und fordert den Mauszeiger an. */
  private readonly handleActivate = (): void => {
    this.resume();
    this.input.requestLock();
  };

  private readonly handleVisibility = (): void => {
    // Im Hintergrund pausieren, damit kein Spielzustand verloren geht.
    if (document.hidden) this.pause();
  };

  private readonly handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };
}
