/** Etwas, mit dem der Spieler per E interagieren kann. */
export interface Interactable {
  id: string;
  x: number;
  z: number;
  /** Abstand in Metern, ab dem die Interaktion verfügbar ist. */
  radius: number;
  /** Text im Hinweis, z. B. "Schild lesen". */
  prompt: string;
  /** Text, der nach der Interaktion angezeigt wird. */
  message: string;
}

/**
 * Hält die Liste der Interaktionspunkte und ermittelt den nächsten erreichbaren.
 * Bleibt bewusst klein: Zustand (z. B. geöffnete Truhen) kommt mit Phase 5.
 */
export class InteractionSystem {
  private current: Interactable | null = null;

  constructor(private readonly items: readonly Interactable[]) {}

  /** Aktualisiert, welcher Punkt in Reichweite liegt. */
  update(x: number, z: number): void {
    let best: Interactable | null = null;
    let bestDist2 = Infinity;
    for (const item of this.items) {
      const dx = item.x - x;
      const dz = item.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= item.radius * item.radius && d2 < bestDist2) {
        best = item;
        bestDist2 = d2;
      }
    }
    this.current = best;
  }

  get target(): Interactable | null {
    return this.current;
  }

  /** Führt die Interaktion mit dem aktuellen Ziel aus und liefert den Nachrichtentext. */
  use(): string | null {
    return this.current ? this.current.message : null;
  }
}
