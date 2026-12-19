import type { AnimState } from './PlayerAnimation';

/** Gelenkwinkel in Grad: x vor/zurück, y Drehung, z zur Seite. */
export type Angles = readonly [number, number, number];

/** Pose der Figur. `pelvisDrop` senkt das Becken (m). */
export interface HeroPose {
  pelvisDrop: number;
  torso: Angles;
  head: Angles;
  armL: Angles;
  armR: Angles;
  legL: Angles;
  legR: Angles;
}

export interface PoseInput {
  state: AnimState;
  /** Sekunden seit Beginn des Zustands. */
  stateTime: number;
  /** Fortschritt des Schlags (0..1). */
  attackProgress: number;
  /** Schrittzyklus in ganzen Umdrehungen. */
  phase: number;
  blocking: boolean;
  /** Stärke des Zurückzuckens nach einem Treffer (0..1). */
  hurt: number;
  /** Laufzeit in Sekunden, für das Atmen im Stand. */
  time: number;
}

/** Dauer des Schlags und der Ausweichrolle (s). Der Schlag muss zur Trefferlogik passen. */
export const ATTACK_SECONDS = 0.6;
export const ROLL_SECONDS = 0.6;
/** Dauer des Zuckens nach einem Treffer (s). */
export const HURT_SECONDS = 0.3;
/** Laufstrecke für einen Schrittzyklus (m). */
export const STRIDE_METERS = 1.3;

const REST: HeroPose = {
  pelvisDrop: 0,
  torso: [0, 0, 0],
  head: [0, 0, 0],
  armL: [0, 0, -4],
  armR: [0, 0, 4],
  legL: [0, 0, 0],
  legR: [0, 0, 0],
};

/** Gleichmäßig zwischen zwei Posen mischen (k 0..1). */
export function mixPose(a: HeroPose, b: HeroPose, k: number): HeroPose {
  const v = (p: Angles, q: Angles): Angles => [
    p[0] + (q[0] - p[0]) * k,
    p[1] + (q[1] - p[1]) * k,
    p[2] + (q[2] - p[2]) * k,
  ];
  return {
    pelvisDrop: a.pelvisDrop + (b.pelvisDrop - a.pelvisDrop) * k,
    torso: v(a.torso, b.torso),
    head: v(a.head, b.head),
    armL: v(a.armL, b.armL),
    armR: v(a.armR, b.armR),
    legL: v(a.legL, b.legL),
    legR: v(a.legR, b.legR),
  };
}

/** Wert entlang einer Liste von Stützpunkten [zeit, wert], zwischen ihnen weich interpoliert. */
export function track(t: number, keys: readonly (readonly [number, number])[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const k = (t - t0) / (t1 - t0);
      const s = k * k * (3 - 2 * k);
      return v0 + (v1 - v0) * s;
    }
  }
  return keys[keys.length - 1][1];
}

/** Pose für den Schwertschlag, `progress` 0..1 über die ganze Dauer. */
function attackPose(progress: number): HeroPose {
  const p = Math.min(1, Math.max(0, progress));
  return {
    ...REST,
    torso: [
      4,
      track(p, [
        [0, 0],
        [0.3, 22],
        [0.5, -28],
        [1, 0],
      ]),
      0,
    ],
    armR: [
      track(p, [
        [0, -30],
        [0.3, -125],
        [0.5, 78],
        [0.72, 60],
        [1, 4],
      ]),
      0,
      4,
    ],
    legL: [8, 0, 0],
    legR: [-14, 0, 0],
  };
}

/** Pose der Ausweichrolle: tief ducken, Oberkörper nach vorn, Beine angezogen. */
function rollPose(): HeroPose {
  return {
    pelvisDrop: 0.36,
    torso: [48, 0, 0],
    head: [-22, 0, 0],
    armL: [28, 0, -12],
    armR: [28, 0, 12],
    legL: [-58, 0, 0],
    legR: [-58, 0, 0],
  };
}

/** Pose für Gehen und Rennen. `phase` ist der Schrittzyklus in Umdrehungen. */
function locomotionPose(run: boolean, phase: number): HeroPose {
  const s = Math.sin(2 * Math.PI * phase);
  const amp = run ? 42 : 26;
  return {
    ...REST,
    pelvisDrop: 0.02 * Math.abs(Math.cos(2 * Math.PI * phase)),
    torso: [run ? 9 : 3, 0, 0],
    armL: [-s * amp * 0.8, 0, -6],
    armR: [s * amp * 0.8, 0, 6],
    legL: [s * amp, 0, 0],
    legR: [-s * amp, 0, 0],
  };
}

/** Reine Funktion: Zustand, Zeit und Lage in die Gelenkwinkel der Figur. */
export function heroPose(input: PoseInput): HeroPose {
  const { state, stateTime, phase, time, blocking, hurt } = input;
  let pose: HeroPose;
  switch (state) {
    case 'attack':
      pose = attackPose(input.attackProgress);
      break;
    case 'roll': {
      const k = Math.sin(Math.PI * Math.min(1, stateTime / ROLL_SECONDS));
      pose = mixPose(REST, rollPose(), k);
      break;
    }
    case 'walk':
    case 'run':
      pose = locomotionPose(state === 'run', phase);
      break;
    case 'jump':
      pose = {
        ...REST,
        torso: [-4, 0, 0],
        armL: [-135, 0, -14],
        armR: [-135, 0, 14],
        legL: [-30, 0, 0],
        legR: [-18, 0, 0],
      };
      break;
    case 'fall':
      pose = {
        ...REST,
        armL: [-18, 0, -62],
        armR: [-18, 0, 62],
        legL: [12, 0, 0],
        legR: [-6, 0, 0],
      };
      break;
    case 'land': {
      const k = 1 - Math.min(1, stateTime / 0.2);
      pose = {
        ...REST,
        pelvisDrop: 0.18 * k,
        torso: [18 * k, 0, 0],
        legL: [14 * k, 0, 0],
        legR: [14 * k, 0, 0],
      };
      break;
    }
    case 'idle':
    default: {
      const breath = Math.sin(time * 2.2);
      pose = {
        ...REST,
        pelvisDrop: 0.006 * (breath + 1),
        torso: [1.2 * breath, 0, 0],
        head: [-1.2 * breath, 0, 0],
        armL: [2 * breath, 0, -4],
        armR: [-2 * breath, 0, 4],
      };
      break;
    }
  }

  // Schild hoch, wenn geblockt wird (außer beim Schlag und in der Rolle).
  if (blocking && state !== 'attack' && state !== 'roll') {
    pose = { ...pose, torso: [pose.torso[0], 12, 0], armL: [-80, 0, -10] };
  }
  // Zucken nach einem Treffer: Oberkörper zurück, Arme seitlich.
  if (hurt > 0) {
    pose = {
      ...pose,
      torso: [pose.torso[0] - 18 * hurt, pose.torso[1], pose.torso[2]],
      head: [pose.head[0] - 15 * hurt, pose.head[1], pose.head[2]],
      armL: [pose.armL[0], pose.armL[1], pose.armL[2] - 30 * hurt],
      armR: [pose.armR[0], pose.armR[1], pose.armR[2] + 30 * hurt],
    };
  }
  return pose;
}
