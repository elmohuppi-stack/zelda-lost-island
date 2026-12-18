/**
 * Fester Simulationsschritt mit Akkumulator (BAU.md Abschnitt 3).
 * Die Simulation läuft unabhängig von der Bildwiederholrate in gleichen Schritten.
 */
export class FixedStepLoop {
  private accumulator = 0;

  constructor(
    readonly step: number,
    readonly maxFrameDelta: number,
  ) {}

  /**
   * Führt so viele Schritte aus, wie die vergangene Zeit erlaubt.
   * Gibt den Interpolationsfaktor (0..1) für das Rendering zurück.
   */
  advance(frameDelta: number, update: (dt: number) => void): number {
    const clamped = Math.min(Math.max(frameDelta, 0), this.maxFrameDelta);
    this.accumulator += clamped;
    // Kleine Toleranz gegen Gleitkomma-Fehler, damit kein Schritt verloren geht.
    while (this.accumulator >= this.step - 1e-9) {
      update(this.step);
      this.accumulator -= this.step;
    }
    return Math.max(0, Math.min(1, this.accumulator / this.step));
  }

  reset(): void {
    this.accumulator = 0;
  }
}
