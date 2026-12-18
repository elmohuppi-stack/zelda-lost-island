import { describe, expect, it } from 'vitest';
import { FixedStepLoop } from '../src/core/GameLoop';

/** Anzahl Simulationsschritte für eine Sekunde bei gegebener Bildrate. */
function stepsPerSecond(fps: number): number {
  const loop = new FixedStepLoop(1 / 60, 0.1);
  let steps = 0;
  for (let i = 0; i < fps; i++) {
    loop.advance(1 / fps, () => steps++);
  }
  return steps;
}

describe('FixedStepLoop', () => {
  it('führt unabhängig von der Bildrate ca. 60 Schritte pro Sekunde aus', () => {
    for (const fps of [30, 60, 144]) {
      const steps = stepsPerSecond(fps);
      expect(steps).toBeGreaterThanOrEqual(59);
      expect(steps).toBeLessThanOrEqual(60);
    }
  });

  it('begrenzt ein großes Frame-Delta', () => {
    const loop = new FixedStepLoop(1 / 60, 0.1);
    let steps = 0;
    loop.advance(5, () => steps++);
    expect(steps).toBeLessThanOrEqual(6);
  });

  it('liefert einen Interpolationsfaktor zwischen 0 und 1', () => {
    const loop = new FixedStepLoop(1 / 60, 0.1);
    const alpha = loop.advance(1 / 120, () => undefined);
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThanOrEqual(1);
  });
});
