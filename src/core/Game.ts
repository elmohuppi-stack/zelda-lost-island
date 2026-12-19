import * as THREE from 'three';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { InputManager } from '../input/InputManager';
import { InteractionSystem, type Interactable } from '../interaction/InteractionSystem';
import type { CharacterAssets } from '../player/characterAssets';
import { figureOpacity } from '../player/figureFade';
import { Player } from '../player/Player';
import { createSky } from '../world/sky';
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

/** Testpunkte in Spawn-Nähe: ein Sprungblock, eine Mauer und ein Schild mit Text. */
const INTERACTABLES: Interactable[] = [
  {
    id: 'sign_start',
    x: -4,
    z: 44,
    radius: 2.2,
    prompt: 'Schild lesen',
    message: 'Ein verwitterter Stein: „Hier ruht, was einst die Insel trug.“',
  },
];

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
    const sun = new THREE.DirectionalLight(0xfff4e0, 2);
    sun.position.set(60, 120, 40);
    this.scene.add(sun);

    this.world = new World();
    this.scene.add(this.world.group);
    this.placeTestBlocks();
    this.world.populateVegetation();

    this.player = new Player(this.world.surface, 0, 40, character);
    this.scene.add(this.player.object);

    this.thirdPerson = new ThirdPersonCamera(this.camera);
    this.interaction = new InteractionSystem(INTERACTABLES);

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

  /** Steine zum Ausprobieren: Stufe, Mauer und Schild-Fels. */
  private placeTestBlocks(): void {
    this.world.addBlock(-3, 34, 1.6, 1.6, 0.3); // Stufe, begehbar
    this.world.addBlock(3.5, 36, 0.6, 4, 2.2); // Mauer, blockiert
    this.world.addBlock(-4, 44, 1.6, 1.6, 1.2); // Fels mit Schild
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
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    requestAnimationFrame(this.tick);

    const frameDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.trackFps(frameDelta);

    const look = this.input.consumeLook();
    const wantsInteract = this.input.consumeInteract();
    this.world.update(now / 1000);
    let alpha = 1;
    if (this.playing) {
      this.thirdPerson.applyLook(look.x, look.y);
      alpha = this.loop.advance(frameDelta, (dt) => this.simulate(dt));
      this.interaction.update(this.player.body.x, this.player.body.z);
      if (wantsInteract) this.useInteraction();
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

    this.updateHud();
    this.renderer.render(this.scene, this.camera);

    this.onFrame?.({
      fps: this.currentFps(),
      frameMs: frameDelta * 1000,
      extra: this.describePlayer(),
    });
  };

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
