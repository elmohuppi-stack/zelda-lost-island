/** Etwas, mit dem der Spieler per E interagieren kann. */
export interface Interactable {
  id: string;
  x: number;
  z: number;
  /** Abstand in Metern, ab dem die Interaktion verfügbar ist. */
  radius: number;
  /** Text im Hinweis, z. B. "Schild lesen". */
  prompt: string;
}

/**
 * Hält die Liste der Interaktionspunkte und ermittelt den nächsten erreichbaren.
 * Was beim Benutzen passiert, entscheidet der Aufrufer anhand der id.
 */
export class InteractionSystem {
  private current: Interactable | null = null;

  constructor(private items: Interactable[]) {}

  /** Entfernt einen Punkt, z. B. eine geöffnete Truhe. */
  remove(id: string): void {
    this.items = this.items.filter((item) => item.id !== id);
    if (this.current?.id === id) this.current = null;
  }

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
}
