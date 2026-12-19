/**
 * Gesprächsablauf: eine Liste von Zeilen, die nacheinander mit E weitergeschaltet werden.
 * Reine Logik, die Anzeige kommt aus `ui/panels.ts`.
 */
export class Dialogue {
  private index = 0;

  constructor(
    readonly speaker: string,
    private readonly lines: readonly string[],
  ) {
    if (lines.length === 0) throw new Error('Ein Gespräch braucht mindestens eine Zeile');
  }

  /** Aktuelle Zeile. */
  get line(): string {
    return this.lines[this.index];
  }

  /** Nummer der Zeile (1-basiert) und Gesamtzahl, für die Anzeige. */
  get progress(): { current: number; total: number } {
    return { current: this.index + 1, total: this.lines.length };
  }

  get isLast(): boolean {
    return this.index >= this.lines.length - 1;
  }

  /** Schaltet weiter. Gibt false zurück, wenn das Gespräch damit zu Ende ist. */
  advance(): boolean {
    if (this.isLast) return false;
    this.index += 1;
    return true;
  }
}
