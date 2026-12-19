import * as THREE from 'three';

/**
 * Himmelskuppel mit Verlauf: am Horizont `horizon`, oben `zenith`.
 * Der Horizont hat dieselbe Farbe wie der Nebel, damit Gelände nahtlos verschwindet.
 */
export function createSky(
  horizon: THREE.ColorRepresentation,
  zenith: THREE.ColorRepresentation,
  radius = 500,
): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 32, 16);
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const low = new THREE.Color(horizon);
  const high = new THREE.Color(zenith);
  const c = new THREE.Color();

  for (let i = 0; i < positions.count; i++) {
    // Höhe −1..1; unter dem Horizont bleibt die Horizontfarbe.
    const y = positions.getY(i) / radius;
    const t = Math.min(Math.max(y / 0.6, 0), 1);
    const eased = t * t * (3 - 2 * t);
    c.copy(low).lerp(high, eased);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  return mesh;
}
