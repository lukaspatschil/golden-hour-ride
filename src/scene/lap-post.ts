/* The lap post: where the lap begins, a marker stands on the verge and a worn line crosses the road. The marker carries
   one gold band per lap of this ride (up to eight), and the newest glows for a few seconds as you come over the line.
   kmstone: white with a yellow head (the valley, and any course without its own); milestone: Cotswold stone
   (Leckhampton); lantern: a wooden post with a lantern and snow (Christmas). */
import * as THREE from 'three';
import type { Route } from '../course/route';
import { U } from './util';

export type Marker = 'kmstone' | 'milestone' | 'lantern';

/** side: the verge away from your lane, 1 right or -1 left */
export function build(scene: THREE.Scene, road: Route<THREE.Vector3>, meshH: (x: number, z: number) => number, start: number, side: 1 | -1, kind: Marker) {
  const V = () => new THREE.Vector3(), q = road.at(start, { p: V(), t: V(), r: V() });
  const G = new THREE.Group(), OFF = 4.0 * side, gx = q.p.x + q.r.x * OFF, gz = q.p.z + q.r.z * OFF;
  G.position.set(gx, Math.max(q.p.y - 0.12, meshH(gx, gz)), gz);     // on the verge, or on the ground where that stands higher
  G.rotation.y = Math.atan2(-q.t.x * 0.9 - q.r.x * 0.45 * side, -q.t.z * 0.9 - q.r.z * 0.45 * side);   // facing the rider coming up the road, a little toward the road
  const M = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...o });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; G.add(m); return m; };
  const gold = () => M(0xd8a445, { emissive: 0xffb04a, emissiveIntensity: 0.35, roughness: 0.6 });
  const rings = (r: number, top: number, gap: number) => Array.from({ length: 8 }, (_, k) => add(new THREE.CylinderGeometry(r, r, 0.034, 16, 1, true), gold(), 0, top - k * gap, 0));
  const bars = (w: number, top: number, gap: number, z: number) => Array.from({ length: 8 }, (_, k) => add(new THREE.BoxGeometry(w, 0.02, 0.012), gold(), 0, top - k * gap, z));
  // a stone with a rounded head: the body, and a drum laid across its top
  const stone = (w: number, h: number, d: number, body: THREE.Material, head: THREE.Material) => { add(new THREE.BoxGeometry(w, h + 0.3, d), body, 0, h / 2 - 0.15, 0); add(new THREE.CylinderGeometry(w / 2, w / 2, d, 20).rotateX(Math.PI / 2), head, 0, h, 0); };
  let bands: THREE.Mesh[], lamp: THREE.PointLight | null = null, lampMat: THREE.MeshStandardMaterial | null = null;
  if (kind === 'lantern') {
    const wood = M(0x4a3426);
    add(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 10), wood, 0, 0.9, 0); add(new THREE.BoxGeometry(0.5, 0.06, 0.06), wood, -0.2, 2.02, 0);
    add(new THREE.BoxGeometry(0.56, 0.05, 0.1), M(0xeef2fa), -0.2, 2.075, 0); add(new THREE.SphereGeometry(0.075, 12, 8), M(0xeef2fa), 0, 2.12, 0);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), wood, -0.4, 1.93, 0);
    lampMat = M(0xc98a3a, { emissive: 0xff9a3c, emissiveIntensity: 0.14 });      // kept low: anything brighter is smeared by the sun-ray effect
    add(new THREE.BoxGeometry(0.13, 0.2, 0.13), lampMat, -0.4, 1.76, 0).castShadow = false;
    add(new THREE.ConeGeometry(0.11, 0.07, 4).rotateY(Math.PI / 4), wood, -0.4, 1.895, 0); add(new THREE.BoxGeometry(0.15, 0.025, 0.15), wood, -0.4, 1.65, 0);
    lamp = new THREE.PointLight(0xffb060, 9, 11, 2); lamp.position.set(-0.4, 1.76, 0.12); G.add(lamp);
    bands = rings(0.058, 1.3, 0.075);
  } else if (kind === 'milestone') {
    const s1 = M(0xb9ae93, { roughness: 1 }); stone(0.46, 0.86, 0.2, s1, s1);
    bands = bars(0.27, 0.84, 0.058, 0.102);
  } else {
    stone(0.42, 0.78, 0.24, M(0xf0ece1), M(0xe2b030, { roughness: 0.8 }));
    bands = bars(0.25, 0.74, 0.056, 0.122);
  }
  bands.forEach(m => { m.castShadow = false; m.visible = false; });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.13).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2ecdd, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  line.position.set(q.p.x, q.p.y + 0.012, q.p.z); line.rotation.y = Math.atan2(-q.r.z, q.r.x); line.renderOrder = 1;
  scene.add(G, line);
  let glow = 0, shown = -1;
  /** n: the lap being ridden, one band per lap */
  const step = (dt: number, n: number) => {
    n = Math.min(8, n);
    if (n !== shown) { shown = n; bands.forEach((m, k) => { m.visible = k < n; }); }
    if (glow > 0) glow = Math.max(0, glow - dt);
    const g = Math.min(1, glow / 2);
    bands.forEach((m, k) => { (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + (k === n - 1 ? 7 * g : 0); });
    if (lamp && lampMat) { const t = U.time.value, fl = 0.9 + 0.07 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 23.7); lamp.intensity = (9 + 22 * g) * fl; lampMat.emissiveIntensity = (0.14 + 0.16 * g) * fl; }   // the lantern flickers, and brightens as you pass
  };
  step(0, 1);
  return { step, cross: () => { glow = 5; } };
}
export type LapPost = ReturnType<typeof build>;
