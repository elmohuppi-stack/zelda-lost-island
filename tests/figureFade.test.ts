import { describe, expect, it } from 'vitest';
import { FIGURE_FADE, figureOpacity } from '../src/player/figureFade';

describe('figureOpacity', () => {
  it('ist voll sichtbar ab dem Fernwert', () => {
    expect(figureOpacity(FIGURE_FADE.far)).toBe(1);
    expect(figureOpacity(6)).toBe(1);
  });

  it('ist auf dem Minimum unterhalb des Nahwerts', () => {
    expect(figureOpacity(FIGURE_FADE.near)).toBeCloseTo(FIGURE_FADE.minOpacity);
    expect(figureOpacity(0.3)).toBeCloseTo(FIGURE_FADE.minOpacity);
  });

  it('blendet dazwischen linear über', () => {
    const mid = (FIGURE_FADE.near + FIGURE_FADE.far) / 2;
    expect(figureOpacity(mid)).toBeCloseTo((1 + FIGURE_FADE.minOpacity) / 2);
  });

  it('wächst mit dem Abstand', () => {
    expect(figureOpacity(1.2)).toBeLessThan(figureOpacity(1.8));
  });
});
