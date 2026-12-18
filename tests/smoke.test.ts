import { describe, expect, it } from 'vitest';
import { MAX_FRAME_DELTA, MAX_PIXEL_RATIO, SIM_STEP } from '../src/core/Game';

describe('Loop-Konstanten (BAU.md Abschnitt 3)', () => {
  it('Simulationsschritt entspricht 60 Hz', () => {
    expect(SIM_STEP).toBeCloseTo(1 / 60, 10);
  });

  it('Frame-Delta wird begrenzt', () => {
    expect(MAX_FRAME_DELTA).toBeLessThanOrEqual(0.1);
  });

  it('Pixel-Ratio ist auf 2 gedeckelt', () => {
    expect(MAX_PIXEL_RATIO).toBe(2);
  });
});
