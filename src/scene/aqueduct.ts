import * as THREE from 'three';
import { canvas2d } from './util';
import type { CourseFile } from '../course/format';

export const WIDTH = 3.6, SPAN = 17, CROWN = 4;      // tools/landmarks.py: SPAN, CROWN; the surface model reads the deck 3-4 m wide

/** The arcade's elevation in axis metres (u along, v up, absolute): one outline from the buried foot, notched by the
 *  round-headed arches, up to the deck. */
export function elevation([, , , , deck, bottom, , centres]: NonNullable<NonNullable<CourseFile['landmarks']>['aqueduct']>, length: number) {
  const s = new THREE.Shape(), spring = deck - CROWN - SPAN / 2;
  s.moveTo(0, bottom);
  for (const c of centres) { s.lineTo(c - SPAN / 2, bottom); s.lineTo(c - SPAN / 2, spring); s.absarc(c, spring, SPAN / 2, Math.PI, 0, true); s.lineTo(c + SPAN / 2, bottom); }
  s.lineTo(length, bottom); s.lineTo(length, deck); s.lineTo(0, deck); s.closePath();
  return s;
}

/** Aquädukt Mödling (Wienerwald, course.json landmarks.aqueduct; docs/designs/wienerwald-realism.md Phase 4): red
 *  Klinker brick under a pale stone cornice, pale stone imposts where the arches spring; its ends run into the rock. */
export function build(scene: THREE.Scene, aq: NonNullable<NonNullable<CourseFile['landmarks']>['aqueduct']>) {
  const [x0, z0, x1, z1, deck, , pier, centres] = aq, L = Math.hypot(x1 - x0, z1 - z0);
  // 2 m of Alt-Wiener brick in running bond: 26 courses, each brick a little apart in tone
  const [bc, bg] = canvas2d(256, 256);
  bg.fillStyle = '#8a4a36'; bg.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 26; r++) for (let k = -1; k < 8; k++) {
    const t = Math.sin(r * 12.9 + k * 78.2) * 43758.5, f = t - Math.floor(t);
    bg.fillStyle = `hsl(${12 + f * 8}, ${45 + f * 12}%, ${36 + f * 10}%)`;
    bg.fillRect(k * 36 + (r & 1) * 18 + 1, r * 9.85 + 1, 34, 8.4);
  }
  const brick = new THREE.CanvasTexture(bc); brick.colorSpace = THREE.SRGBColorSpace; brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(0.5, 0.5); brick.anisotropy = 4;
  const wallGeo = new THREE.ExtrudeGeometry(elevation(aq, L), { depth: WIDTH, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -WIDTH / 2);
  const stone = new THREE.MeshStandardMaterial({ color: 0xd6cbb6, roughness: 0.85 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 })));
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cornice = new THREE.Mesh(box, stone); cornice.scale.set(L, 0.7, WIDTH + 0.5); cornice.position.set(L / 2, deck - 0.35, 0); group.add(cornice);
  const spring = deck - CROWN - SPAN / 2, piers = centres.slice(1).map((c, i) => (c + centres[i]!) / 2);
  const impost = new THREE.InstancedMesh(box, stone, piers.length), m4 = new THREE.Matrix4();
  piers.forEach((u, i) => impost.setMatrixAt(i, m4.makeScale(pier + 0.6, 0.8, WIDTH + 0.4).setPosition(u, spring - 0.4, 0)));
  group.add(impost);
  group.position.set(x0, 0, z0); group.rotation.y = -Math.atan2(z1 - z0, x1 - x0);      // local +x runs along the axis
  group.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  scene.add(group);
  return { length: Math.round(L), arches: centres.length };
}
