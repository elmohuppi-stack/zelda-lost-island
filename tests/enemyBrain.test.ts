import { describe, expect, it } from 'vitest';
import { ENEMY_TUNING, createBrain, damageBrain, stepBrain } from '../src/enemy/brain';

const DT = 1 / 60;

function run(
  seconds: number,
  brain: ReturnType<typeof createBrain>,
  dist: number,
): {
  strikes: number;
  respawns: number;
} {
  let strikes = 0;
  let respawns = 0;
  for (let t = 0; t < seconds; t += DT) {
    const s = stepBrain(brain, dist, DT);
    if (s.strike) strikes++;
    if (s.respawned) respawns++;
  }
  return { strikes, respawns };
}

describe('Gegner-Zustandsmaschine', () => {
  it('bleibt ruhig, solange der Spieler fern ist', () => {
    const b = createBrain();
    run(2, b, ENEMY_TUNING.detectRange + 5);
    expect(b.state).toBe('idle');
  });

  it('verfolgt den Spieler, sobald er in Reichweite kommt', () => {
    const b = createBrain();
    stepBrain(b, ENEMY_TUNING.detectRange - 1, DT);
    expect(b.state).toBe('chase');
  });

  it('greift an, schlägt einmal zu und erholt sich', () => {
    const b = createBrain();
    stepBrain(b, 5, DT);
    const first = stepBrain(b, 1, DT);
    expect(first.moving).toBe(false);
    expect(b.state).toBe('attack');
    const { strikes } = run(ENEMY_TUNING.windup + 0.05, b, 1);
    expect(strikes).toBe(1);
    expect(b.state).toBe('recover');
  });

  it('gibt die Verfolgung auf, wenn der Spieler zu weit weg ist', () => {
    const b = createBrain();
    stepBrain(b, 5, DT);
    stepBrain(b, ENEMY_TUNING.leashRange + 1, DT);
    expect(b.state).toBe('idle');
  });

  it('wird bei einem Treffer kurz betäubt und stirbt bei 0 Leben', () => {
    const b = createBrain();
    damageBrain(b, 1);
    expect(b.state).toBe('stagger');
    expect(b.hp).toBe(ENEMY_TUNING.maxHp - 1);
    damageBrain(b, 5);
    expect(b.state).toBe('dead');
    expect(b.hp).toBe(0);
  });

  it('erscheint nach der Totenzeit wieder mit vollen Leben', () => {
    const b = createBrain();
    damageBrain(b, 10);
    const { respawns } = run(ENEMY_TUNING.respawn + 0.1, b, 50);
    expect(respawns).toBe(1);
    expect(b.state).toBe('idle');
    expect(b.hp).toBe(ENEMY_TUNING.maxHp);
  });
});
