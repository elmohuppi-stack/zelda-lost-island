import { describe, expect, it } from 'vitest';
import {
  createSwing,
  inStrikeArc,
  inStrikeWindow,
  startSwing,
  stepSwing,
} from '../src/combat/swing';

describe('Schlagablauf', () => {
  it('startet nur, wenn kein Schlag läuft', () => {
    const s = createSwing();
    expect(startSwing(s, 1)).toBe(true);
    expect(startSwing(s, 1)).toBe(false);
  });

  it('öffnet das Trefferfenster nur im mittleren Teil', () => {
    const s = createSwing();
    startSwing(s, 1);
    const open: boolean[] = [];
    for (let i = 0; i < 100; i++) open.push(stepSwing(s, 0.01));
    const first = open.indexOf(true);
    const last = open.lastIndexOf(true);
    expect(first).toBeGreaterThan(30);
    expect(last).toBeLessThan(65);
  });

  it('endet nach der Dauer und löscht die Trefferliste', () => {
    const s = createSwing();
    startSwing(s, 0.5);
    s.hit.add('enemy_a');
    stepSwing(s, 0.6);
    expect(s.running).toBe(false);
    expect(s.hit.size).toBe(0);
  });

  it('kennt das Fenster als Anteil der Dauer', () => {
    expect(inStrikeWindow(0.2)).toBe(false);
    expect(inStrikeWindow(0.45)).toBe(true);
    expect(inStrikeWindow(0.8)).toBe(false);
  });
});

describe('inStrikeArc', () => {
  // yaw 0: Figur schaut nach -Z.
  it('trifft vor der Figur, nicht dahinter', () => {
    expect(inStrikeArc(0, 0, 0, 0, -1.5)).toBe(true);
    expect(inStrikeArc(0, 0, 0, 0, 1.5)).toBe(false);
  });

  it('verwirft Ziele außerhalb der Reichweite', () => {
    expect(inStrikeArc(0, 0, 0, 0, -5)).toBe(false);
  });

  it('verwirft Ziele seitlich außerhalb des Winkels', () => {
    expect(inStrikeArc(0, 0, 0, 1.9, -0.5)).toBe(false);
  });

  it('dreht mit der Blickrichtung mit', () => {
    // yaw π/2 schaut nach -X.
    expect(inStrikeArc(0, 0, Math.PI / 2, -1.5, 0)).toBe(true);
  });
});
