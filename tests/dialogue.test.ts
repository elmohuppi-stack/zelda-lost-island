import { describe, expect, it } from 'vitest';
import { Dialogue } from '../src/game/dialogue';

describe('Dialogue', () => {
  it('schaltet Zeile für Zeile weiter und endet am Ende', () => {
    const d = new Dialogue('Ole', ['eins', 'zwei']);
    expect(d.line).toBe('eins');
    expect(d.progress).toEqual({ current: 1, total: 2 });
    expect(d.advance()).toBe(true);
    expect(d.line).toBe('zwei');
    expect(d.isLast).toBe(true);
    expect(d.advance()).toBe(false);
    expect(d.line).toBe('zwei');
  });

  it('braucht mindestens eine Zeile', () => {
    expect(() => new Dialogue('Ole', [])).toThrow();
  });
});
