import type { Ground } from '../world/HeightField';

export interface MoveInput {
  /** -1 links, +1 rechts (relativ zur Kamera). */
  moveX: number;
  /** -1 zurück, +1 vorwärts (relativ zur Kamera). */
  moveZ: number;
  run: boolean;
  jump: boolean;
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
}

export interface MovementParams {
  walkSpeed: number;
  runSpeed: number;
  accelGround: number;
  accelAir: number;
  gravity: number;
  jumpVelocity: number;
  /** Abstand zum Boden, bis zu dem die Figur beim Bergabgehen angezogen wird. */
  snapDistance: number;
  /** Mindest-Y der Normale für begehbaren Boden (cos 45°). */
  minWalkNormalY: number;
  slideAccel: number;
  slideMaxSpeed: number;
  /** Dämpfung der Rutschgeschwindigkeit, sobald der Boden wieder begehbar ist. */
  slideFriction: number;
  turnRate: number;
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
  snapDistance: 0.3,
  minWalkNormalY: Math.SQRT1_2,
  slideAccel: 12,
  slideMaxSpeed: 10,
  slideFriction: 6,
  turnRate: 12,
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
  };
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

  // Horizontal auf Zielgeschwindigkeit beschleunigen.
  const targetSpeed = (input.run ? p.runSpeed : p.walkSpeed) * magnitude;
  const accel = (body.grounded ? p.accelGround : p.accelAir) * dt;
  body.vx = approach(body.vx, dirX * targetSpeed, accel);
  body.vz = approach(body.vz, dirZ * targetSpeed, accel);

  // Die Figur dreht sich in Laufrichtung.
  if (magnitude > 0.1) {
    const targetYaw = Math.atan2(dirX, dirZ);
    body.yaw = lerpAngle(body.yaw, targetYaw, 1 - Math.exp(-p.turnRate * dt));
  }

  // Sprung nur vom begehbaren Boden aus.
  if (input.jump && body.grounded && !body.steep) {
    body.vy = p.jumpVelocity;
    body.grounded = false;
  }

  if (!body.grounded) {
    body.vy -= p.gravity * dt;
  }

  // Bewegung integrieren (Eingabe plus Rutschen).
  body.x += (body.vx + body.sx) * dt;
  body.z += (body.vz + body.sz) * dt;
  body.y += body.vy * dt;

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
    body.y = groundY;
    body.vy = 0;
    body.grounded = true;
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
}
