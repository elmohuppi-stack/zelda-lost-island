import * as THREE from 'three';

/** Greybox-Truhe: ein Kasten mit Deckel, der beim Öffnen gekippt wird. */
export function createChest(gradient: THREE.Texture): {
  group: THREE.Group;
  lid: THREE.Object3D;
} {
  const group = new THREE.Group();
  const material = new THREE.MeshToonMaterial({ color: 0x9a6a3a, gradientMap: gradient });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.6), material);
  base.position.y = 0.25;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  // Deckel: Scharnier an der Rückkante, damit er beim Öffnen nach hinten kippt.
  const lid = new THREE.Group();
  lid.position.set(0, 0.5, -0.3);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.6), material);
  lidMesh.position.set(0, 0.09, 0.3);
  lidMesh.castShadow = true;
  lid.add(lidMesh);
  group.add(lid);
  return { group, lid };
}

/** Greybox-NPC: eine Kapsel in Festtagsfarbe, die den Spieler anschaut. */
export function createNpcBody(gradient: THREE.Texture, color: number): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshToonMaterial({ color, gradientMap: gradient });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.8, 4, 8), material);
  body.position.y = 0.8;
  body.castShadow = true;
  group.add(body);
  return group;
}
