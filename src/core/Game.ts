import * as THREE from 'three';

/** Maximaler Pixel-Ratio, um auf HiDPI-Displays die GPU-Last zu begrenzen. */
export const MAX_PIXEL_RATIO = 2;

/** Schrittweite der Simulation in Sekunden (60 Hz, siehe BAU.md Abschnitt 3). */
export const SIM_STEP = 1 / 60;

/** Obergrenze für ein einzelnes Frame-Delta, verhindert Spiralen nach Tab-Wechsel. */
export const MAX_FRAME_DELTA = 0.1;

export interface FrameStats {
  fps: number;
  frameMs: number;
}

/**
 * Hauptklasse: Renderer, Szene, Kamera und Game Loop mit festem Simulationsschritt.
 * Phase 0: nur ein Testwürfel. Spiellogik kommt in späteren Phasen dazu.
 */
export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  onFrame: ((stats: FrameStats) => void) | null = null;

  private readonly cube: THREE.Mesh;
  private accumulator = 0;
  private lastTime = 0;
  private fpsSamples: number[] = [];
  private running = false;
  private paused = false;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x9ed8f0);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    this.camera.position.set(3, 2.5, 5);
    this.camera.lookAt(0, 0, 0);

    const light = new THREE.DirectionalLight(0xffffff, 2.2);
    light.position.set(4, 8, 5);
    this.scene.add(light);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));

    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ color: 0xf2a65a });
    this.cube = new THREE.Mesh(geometry, material);
    this.scene.add(this.cube);

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  /** Sim-Logik. Läuft in festen Schritten von SIM_STEP. */
  private update(dt: number): void {
    this.cube.rotation.y += dt * 0.8;
    this.cube.rotation.x += dt * 0.3;
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    requestAnimationFrame(this.tick);

    const frameDelta = Math.min((now - this.lastTime) / 1000, MAX_FRAME_DELTA);
    this.lastTime = now;
    this.trackFps(frameDelta);

    if (this.paused) return;

    this.accumulator += frameDelta;
    while (this.accumulator >= SIM_STEP) {
      this.update(SIM_STEP);
      this.accumulator -= SIM_STEP;
    }

    this.renderer.render(this.scene, this.camera);

    this.onFrame?.({ fps: this.currentFps(), frameMs: frameDelta * 1000 });
  };

  private trackFps(frameDelta: number): void {
    this.fpsSamples.push(frameDelta);
    if (this.fpsSamples.length > 60) this.fpsSamples.shift();
  }

  private currentFps(): number {
    const total = this.fpsSamples.reduce((sum, d) => sum + d, 0);
    return total > 0 ? this.fpsSamples.length / total : 0;
  }

  private readonly handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  private readonly handleVisibility = (): void => {
    this.paused = document.hidden;
    // Nach dem Wiederaufnehmen nicht mit einem riesigen Delta weiterlaufen.
    this.lastTime = performance.now();
    this.accumulator = 0;
  };

  /** Für Tests und Aufräumen. */
  dispose(): void {
    this.running = false;
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.container.replaceChildren();
  }
}
