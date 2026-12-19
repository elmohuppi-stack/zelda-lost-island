import type { ColliderSet } from '../collision/ColliderSet';
import type { HeightField } from './HeightField';

/** Eine platzierte Pflanze: Fußpunkt, Drehung um die Hochachse und Größe. */
export interface Placement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface ScatterRules {
  count: number;
  /** Mindest- und Maximalhöhe über dem Meer (m). Unter minHeight: Strand. */
  minHeight: number;
  maxHeight: number;
  /** Mindestwert der Oberflächennormalen-Y-Komponente (1 = eben, kleiner = steiler). */
  minUp: number;
  /** Mindestabstand zu gleichen Pflanzen (m). */
  minDistance: number;
  minScale: number;
  maxScale: number;
}

/** Deterministischer Zufallsgenerator (mulberry32), damit die Welt bei jedem Start gleich ist. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Verteilt Pflanzen über das Gelände. Versuche, die die Regeln verletzen, werden verworfen.
 * Blöcke aus `colliders` bleiben frei (1,5 m Rand). Abstand über ein Gitter geprüft.
 */
export function scatter(
  field: HeightField,
  colliders: ColliderSet | null,
  rules: ScatterRules,
  seed: number,
  maxAttempts = rules.count * 25,
): Placement[] {
  const rnd = mulberry32(seed);
  const half = field.size / 2 - 2;
  const out: Placement[] = [];
  const cell = Math.max(rules.minDistance, 1e-3);
  const grid = new Map<string, Placement[]>();
  const key = (cx: number, cz: number): string => `${cx},${cz}`;

  let attempts = 0;
  while (out.length < rules.count && attempts < maxAttempts) {
    attempts++;
    const x = (rnd() * 2 - 1) * half;
    const z = (rnd() * 2 - 1) * half;
    const h = field.height(x, z);
    if (h < rules.minHeight || h > rules.maxHeight) continue;
    if (field.normal(x, z).y < rules.minUp) continue;
    if (colliders && colliders.topNear(x, z, 1.5) > -Infinity) continue;

    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    let blocked = false;
    for (let i = -1; i <= 1 && !blocked; i++) {
      for (let j = -1; j <= 1 && !blocked; j++) {
        for (const other of grid.get(key(cx + i, cz + j)) ?? []) {
          const dx = other.x - x;
          const dz = other.z - z;
          if (dx * dx + dz * dz < rules.minDistance * rules.minDistance) {
            blocked = true;
            break;
          }
        }
      }
    }
    if (blocked) continue;

    const p: Placement = {
      x,
      y: h,
      z,
      rotY: rnd() * Math.PI * 2,
      scale: rules.minScale + rnd() * (rules.maxScale - rules.minScale),
    };
    out.push(p);
    const list = grid.get(key(cx, cz));
    if (list) list.push(p);
    else grid.set(key(cx, cz), [p]);
  }
  return out;
}
