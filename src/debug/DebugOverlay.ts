import type { FrameStats } from '../core/Game';

/** Minimaler Teil von THREE.WebGLRenderer.info, den das Overlay braucht. */
export interface RendererInfoLike {
  render: { calls: number; triangles: number };
  memory: { geometries: number; textures: number };
}

/**
 * Debug-Overlay: FPS, Draw Calls, Dreiecke, Speicher, Spielerdaten.
 * Ein-/Ausblenden mit F3 (siehe main.ts).
 */
export class DebugOverlay {
  private visible = false;

  constructor(private readonly element: HTMLElement) {}

  toggle(): void {
    this.visible = !this.visible;
    this.element.hidden = !this.visible;
  }

  update(stats: FrameStats, info: RendererInfoLike): void {
    if (!this.visible) return;
    this.element.textContent = [
      `FPS: ${stats.fps.toFixed(0)}  (${stats.frameMs.toFixed(1)} ms)`,
      `Draw Calls: ${info.render.calls}`,
      `Dreiecke: ${info.render.triangles}`,
      `Geometrien: ${info.memory.geometries}  Texturen: ${info.memory.textures}`,
      ...stats.extra,
      '[F3] Overlay aus',
    ].join('\n');
  }
}
