import type { Box, ColliderSet } from '../collision/ColliderSet';
import type { Ground } from '../world/HeightField';

export interface MoveInput {
  /** -1 links, +1 rechts (relativ zur Kamera). */
  moveX: number;
  /** -1 zurück, +1 vorwärts (relativ zur Kamera). */
  moveZ: number;
  run: boolean;
  /** Sprung wurde in diesem Schritt gedrückt (Flanke). */
  jump: boolean;
  /** Sprungtaste ist gerade gehalten. Ein frühes Loslassen kürzt den Sprung. */
  jumpHeld: boolean;
}

export interface BodyState {
  x: number;
  y: number;
  z: number;
  /** Geschwindigkeit aus Eingabe (horizontal). */
  vx: number;
  vy: number;
  vz: number;
  /** Rutschgeschwindigkeit am steilen Hang (horizontal), getrennt von der Eingabe. */
  sx: number;
  sz: number;
  grounded: boolean;
  /** Boden zu steil zum Stehen: die Figur rutscht hinab. */
  steep: boolean;
  /** Blickrichtung der Figur (Rotation um Y). */
  yaw: number;
  /** Sekunden, in denen ein Sprung nach Verlassen des Bodens noch erlaubt ist. */
  coyote: number;
  /** Sekunden, in denen ein früh gedrückter Sprung noch gespeichert ist. */
  jumpBuffer: number;
  /** Aktueller Sprung läuft (für die verkürzte Sprunghöhe). */
  jumping: boolean;
  /** Sekunden seit der Landung, solange die Landeanimation läuft. */
  landTimer: number;
  /** Ausdauer 0..1. */
  stamina: number;
}

export interface MovementParams {
  walkSpeed: number;
  runSpeed: number;
  accelGround: number;
  accelAir: number;
  gravity: number;
  jumpVelocity: number;
  /** Faktor auf die Sprunggeschwindigkeit, wenn die Taste früh losgelassen wird. */
  jumpCutFactor: number;
  coyoteTime: number;
  jumpBufferTime: number;
  /** Abstand zum Boden, bis zu dem die Figur beim Bergabgehen angezogen wird. */
  snapDistance: number;
  /** Höchste Stufe, die die Figur ohne Sprung betritt. */
  stepHeight: number;
  /** Mindest-Y der Normale für begehbaren Boden (cos 45°). */
  minWalkNormalY: number;
  slideAccel: number;
  slideMaxSpeed: number;
  /** Dämpfung der Rutschgeschwindigkeit, sobald der Boden wieder begehbar ist. */
  slideFriction: number;
  turnRate: number;
  /** Radius der Figur für Wandkollisionen. */
  radius: number;
  staminaDrain: number;
  staminaRegen: number;
  /** Mindestausdauer, ab der wieder gerannt werden darf. */
  staminaMinRun: number;
  landTime: number;
  /** Halbe Kantenlänge des begehbaren Bereichs. */
  bounds: number;
}

/** Startwerte aus BAU.md / VISION.md, über Debug-GUI später feinjustieren. */
export const DEFAULT_MOVEMENT: MovementParams = {
  walkSpeed: 3.5,
  runSpeed: 6.5,
  accelGround: 18,
  accelAir: 6,
  gravity: 22,
  jumpVelocity: 8,
  jumpCutFactor: 0.5,
  coyoteTime: 0.1,
  jumpBufferTime: 0.1,
  snapDistance: 0.3,
  stepHeight: 0.4,
  minWalkNormalY: Math.SQRT1_2,
  slideAccel: 12,
  slideMaxSpeed: 10,
  slideFriction: 6,
  turnRate: 12,
  radius: 0.35,
  staminaDrain: 0.35,
  staminaRegen: 0.25,
  staminaMinRun: 0.05,
  landTime: 0.15,
  bounds: 195,
};

/** Bewegt `current` in Richtung `target`, höchstens um `maxDelta`. */
export function approach(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

/** Winkel-Interpolation über den kürzesten Weg. */
export function lerpAngle(from: number, to: number, t: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * t;
}

export function createBody(x: number, z: number, ground: Ground): BodyState {
  return {
    x,
    y: ground.height(x, z),
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    sx: 0,
    sz: 0,
    grounded: true,
    steep: false,
    yaw: 0,
    coyote: 0,
    jumpBuffer: 0,
    jumping: false,
    landTimer: 0,
    stamina: 1,
  };
}

/**
 * Schiebt die Figur aus blockierenden Quadern heraus und entfernt die Geschwindigkeit
 * in Richtung der Wand, so dass sie entlang der Wand gleitet.
 * Quader, deren Oberkante höchstens `stepHeight` über dem Fuß liegt, blockieren nicht.
 */
function resolveWalls(
  body: BodyState,
  colliders: ColliderSet,
  p: MovementParams,
  out: Box[],
): void {
  const boxes = colliders.query(body.x, body.z, p.radius, out);
  for (const box of boxes) {
    if (box.top <= body.y + p.stepHeight) continue;

    const cx = Math.min(Math.max(body.x, box.minX), box.maxX);
    const cz = Math.min(Math.max(body.z, box.minZ), box.maxZ);
    let nx: number;
    let nz: number;
    let pen: number;

    const dx = body.x - cx;
    const dz = body.z - cz;
    const dist2 = dx * dx + dz * dz;
    if (dist2 >= p.radius * p.radius) continue;

    if (dist2 > 1e-9) {
      const dist = Math.sqrt(dist2);
      nx = dx / dist;
      nz = dz / dist;
      pen = p.radius - dist;
    } else {
      // Mittelpunkt liegt im Quader: über die nächstgelegene Seite herausschieben.
      const left = body.x - box.minX;
      const right = box.maxX - body.x;
      const back = body.z - box.minZ;
      const front = box.maxZ - body.z;
      const min = Math.min(left, right, back, front);
      if (min === left) {
        nx = -1;
        nz = 0;
        pen = left + p.radius;
      } else if (min === right) {
        nx = 1;
        nz = 0;
        pen = right + p.radius;
      } else if (min === back) {
        nx = 0;
        nz = -1;
        pen = back + p.radius;
      } else {
        nx = 0;
        nz = 1;
        pen = front + p.radius;
      }
    }

    body.x += nx * pen;
    body.z += nz * pen;

    // Geschwindigkeit in Richtung der Wand entfernen (Gleiten bleibt erhalten).
    const intoVx = Math.min(0, body.vx * nx + body.vz * nz);
    body.vx -= intoVx * nx;
    body.vz -= intoVx * nz;
    const intoSx = Math.min(0, body.sx * nx + body.sz * nz);
    body.sx -= intoSx * nx;
    body.sz -= intoSx * nz;
  }
}

/**
 * Ein Simulationsschritt der Figur. Reine Funktion über den Zustand,
 * damit sie ohne Rendering testbar ist.
 *
 * Konvention: Kamera-Yaw 0 blickt entlang -Z. Die Figur mit yaw 0 schaut ebenfalls nach -Z.
 */
export function stepBody(
  body: BodyState,
  input: MoveInput,
  cameraYaw: number,
  ground: Ground,
  dt: number,
  p: MovementParams = DEFAULT_MOVEMENT,
  colliders: ColliderSet | null = null,
): void {
  // Richtungen relativ zur Kamera (auf die Ebene projiziert).
  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  let dirX = rightX * input.moveX + forwardX * input.moveZ;
  let dirZ = rightZ * input.moveX + forwardZ * input.moveZ;
  const magnitude = Math.min(1, Math.hypot(input.moveX, input.moveZ));
  const dirLength = Math.hypot(dirX, dirZ);
  if (dirLength > 1e-6) {
    dirX /= dirLength;
    dirZ /= dirLength;
  }

  // Ausdauer: Rennen verbraucht, Gehen und Stehen laden auf.
  const wantsRun = input.run && magnitude > 0.1;
  const running = wantsRun && body.stamina > p.staminaMinRun;
  if (running) {
    body.stamina = Math.max(0, body.stamina - p.staminaDrain * dt);
  } else {
    body.stamina = Math.min(1, body.stamina + p.staminaRegen * dt);
  }

  // Horizontal auf Zielgeschwindigkeit beschleunigen.
  const targetSpeed = (running ? p.runSpeed : p.walkSpeed) * magnitude;
  const accel = (body.grounded ? p.accelGround : p.accelAir) * dt;
  body.vx = approach(body.vx, dirX * targetSpeed, accel);
  body.vz = approach(body.vz, dirZ * targetSpeed, accel);

  // Die Figur dreht sich in Laufrichtung.
  if (magnitude > 0.1) {
    // Konvention: yaw θ schaut nach (−sin θ, −cos θ), also θ = atan2(−dirX, −dirZ).
    const targetYaw = Math.atan2(-dirX, -dirZ);
    body.yaw = lerpAngle(body.yaw, targetYaw, 1 - Math.exp(-p.turnRate * dt));
  }

  // Coyote-Time: kurz nach dem Verlassen des Bodens darf noch gesprungen werden.
  if (body.grounded && !body.steep) {
    body.coyote = p.coyoteTime;
  } else {
    body.coyote = Math.max(0, body.coyote - dt);
  }

  // Sprungpuffer: ein früh gedrückter Sprung wird kurz gespeichert.
  if (input.jump) body.jumpBuffer = p.jumpBufferTime;
  else body.jumpBuffer = Math.max(0, body.jumpBuffer - dt);

  if (body.jumpBuffer > 0 && body.coyote > 0) {
    body.vy = p.jumpVelocity;
    body.grounded = false;
    body.coyote = 0;
    body.jumpBuffer = 0;
    body.jumping = true;
  }

  // Frühes Loslassen kürzt den aufsteigenden Sprung.
  if (body.jumping && !input.jumpHeld && body.vy > 0) {
    body.vy *= p.jumpCutFactor;
    body.jumping = false;
  }

  if (!body.grounded) {
    body.vy -= p.gravity * dt;
  }

  // Bewegung integrieren (Eingabe plus Rutschen).
  body.x += (body.vx + body.sx) * dt;
  body.z += (body.vz + body.sz) * dt;
  body.y += body.vy * dt;

  // Wände und Hindernisse.
  if (colliders) resolveWalls(body, colliders, p, []);

  // Begrenzung des Spielfelds.
  if (body.x > p.bounds || body.x < -p.bounds) {
    body.x = Math.min(Math.max(body.x, -p.bounds), p.bounds);
    body.vx = 0;
    body.sx = 0;
  }
  if (body.z > p.bounds || body.z < -p.bounds) {
    body.z = Math.min(Math.max(body.z, -p.bounds), p.bounds);
    body.vz = 0;
    body.sz = 0;
  }

  // Bodenkontakt. Beim Bergabgehen wird die Figur kurz angezogen, sonst fliegt sie ab.
  const wasGrounded = body.grounded;
  const groundY = ground.height(body.x, body.z);
  const onGround =
    body.vy <= 0 &&
    (body.y <= groundY || (wasGrounded && body.y - groundY <= p.snapDistance));

  if (onGround) {
    if (!wasGrounded && body.vy < -1) body.landTimer = p.landTime;
    body.y = groundY;
    body.vy = 0;
    body.grounded = true;
    body.jumping = false;
    const n = ground.normal(body.x, body.z);
    body.steep = n.y < p.minWalkNormalY;
    if (body.steep) {
      // Die horizontale Normale zeigt bergab. Die Figur rutscht dorthin.
      body.sx += n.x * p.slideAccel * dt;
      body.sz += n.z * p.slideAccel * dt;
      const speed = Math.hypot(body.sx, body.sz);
      if (speed > p.slideMaxSpeed) {
        const scale = p.slideMaxSpeed / speed;
        body.sx *= scale;
        body.sz *= scale;
      }
    }
  } else {
    body.grounded = false;
    body.steep = false;
  }

  if (!body.steep) {
    // Auf begehbarem Boden oder in der Luft klingt das Rutschen ab.
    const decay = Math.exp(-p.slideFriction * dt);
    body.sx *= decay;
    body.sz *= decay;
  }

  body.landTimer = Math.max(0, body.landTimer - dt);
}
