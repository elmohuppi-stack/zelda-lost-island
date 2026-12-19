import * as THREE from 'three';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { InputManager } from '../input/InputManager';
import { InteractionSystem, type Interactable } from '../interaction/InteractionSystem';
import type { CharacterAssets } from '../player/characterAssets';
import { Enemy } from '../enemy/Enemy';
import { ENEMY_TUNING } from '../enemy/brain';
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
/** Wie lange eine Interaktionsmeldung sichtbar bleibt (ms). */
const MESSAGE_MS = 4000;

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
      if (obj.type !== 'enemy') continue;
      const enemy = new Enemy(
        obj.id,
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
      worldData.objects.flatMap((obj): Interactable[] =>
        obj.type === 'sign'
          ? [
              {
                id: obj.id,
                x: obj.x,
                z: obj.z,
                radius: obj.radius,
                prompt: obj.prompt,
                message: obj.message,
              },
            ]
          : [],
      ),
    );

    this.input = new InputManager(this.renderer.domElement, {
      onLockChange: (locked) => {
        // Esc oder Verlust des Mauszeigers pausiert das Spiel.
        if (!locked) this.pause();
      },
    });
    this.input.attach();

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
    this.player.beginStep();
    this.player.step(
      this.input.snapshot(),
      this.thirdPerson.yaw,
      this.world.surface,
      dt,
      this.world.colliders,
    );
    this.updateCombat(dt);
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
    this.world.update(now / 1000);
    let alpha = 1;
    if (this.playing) {
      this.thirdPerson.applyLook(look.x, look.y);
      alpha = this.loop.advance(frameDelta, (dt) => this.simulate(dt));
      this.interaction.update(this.player.body.x, this.player.body.z);
      if (wantsInteract) this.useInteraction();
      if (wantsAttack) this.player.tryAttack();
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
    const swinging = this.player.updateSwing(dt);
    for (const enemy of this.enemies) {
      if (swinging && enemy.alive && this.player.strikes(enemy.id, enemy.x, enemy.z)) {
        enemy.hit(body.x, body.z);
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
    const message = this.interaction.use();
    if (!message || !this.messageEl) return;
    this.messageEl.textContent = message;
    this.messageEl.hidden = false;
    this.messageUntil = performance.now() + MESSAGE_MS;
  }

  private updateHud(): void {
    const target = this.playing ? this.interaction.target : null;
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
      `Gegner: ${this.enemies.filter((e) => e.alive).length}/${this.enemies.length}`,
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
