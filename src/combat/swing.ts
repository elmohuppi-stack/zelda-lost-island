/**
 * Schwertschlag: Ablauf in Sekunden, Trefferfenster als Anteil der Animationsdauer.
 * Reine Logik ohne Three.js, damit sie getestet werden kann.
 */

/** Trefferfenster innerhalb der Schlaganimation (0..1). */
export const STRIKE_WINDOW = { start: 0.35, end: 0.6 } as const;

/** Reichweite des Schlags (m) und Öffnungswinkel als Cosinus des halben Winkels. */
export const STRIKE_REACH = 2.1;
export const STRIKE_MIN_COS = 0.5;

export interface Swing {
  running: boolean;
  elapsed: number;
  duration: number;
  /** Ids der Ziele, die dieser Schlag schon getroffen hat (Mehrfachtreffer verhindern). */
  hit: Set<string>;
}

export function createSwing(): Swing {
  return { running: false, elapsed: 0, duration: 1, hit: new Set() };
}

/** Startet einen Schlag, falls keiner läuft. Gibt zurück, ob er gestartet wurde. */
export function startSwing(swing: Swing, duration: number): boolean {
  if (swing.running) return false;
  swing.running = true;
  swing.elapsed = 0;
  swing.duration = duration;
  swing.hit.clear();
  return true;
}

/** Schreitet den Schlag um dt voran. Gibt zurück, ob das Trefferfenster gerade offen ist. */
export function stepSwing(swing: Swing, dt: number): boolean {
  if (!swing.running) return false;
  swing.elapsed += dt;
  if (swing.elapsed >= swing.duration) {
    swing.running = false;
    swing.hit.clear();
    return false;
  }
  return inStrikeWindow(swing.elapsed / swing.duration);
}

export function inStrikeWindow(progress: number): boolean {
  return progress >= STRIKE_WINDOW.start && progress <= STRIKE_WINDOW.end;
}

/**
 * Liegt das Ziel vor dem Spieler, innerhalb der Reichweite und im Öffnungswinkel?
 * Vorwärts ist die Richtung, in die die Figur mit `yaw` schaut (Konvention wie in PlayerMovement).
 */
export function inStrikeArc(
  px: number,
  pz: number,
  yaw: number,
  tx: number,
  tz: number,
  reach: number = STRIKE_REACH,
  minCos: number = STRIKE_MIN_COS,
): boolean {
  const dx = tx - px;
  const dz = tz - pz;
  const dist = Math.hypot(dx, dz);
  if (dist > reach) return false;
  if (dist < 1e-6) return true;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  return (dx * fx + dz * fz) / dist >= minCos;
}
