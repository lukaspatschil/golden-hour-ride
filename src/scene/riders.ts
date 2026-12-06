import * as THREE from 'three';
import { laneAt, type Opponent } from '../core/opponents';

const V3 = THREE.Vector3;

/** A rider on a bike in the scene, pedalling. */
export interface Rider { rig: THREE.Group; crank: number; pedal(): void; pose: { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3 } }

/** A rider on a bike, built from tubes. The pacer is solid with an amber jersey; the ghost is the same rider, see-through;
 *  a live rider wears their jersey colour. You have no model of your own: you look out from the cockpit. */
export function buildRider(scene: THREE.Scene, ghost: boolean, colour = 0xffb347): Rider {
  const rig = new THREE.Group(), legs: { x: number; thigh: THREE.Mesh; shin: THREE.Mesh }[] = [];
  const mat = (c: number, r = 0.8) => ghost
    ? new THREE.MeshStandardMaterial({ color: 0xcfe6ff, emissive: 0x3f7fd0, emissiveIntensity: 0.9, roughness: 0.5, transparent: true, opacity: 0.62, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const dark = mat(0x16181b, 0.6), jersey = mat(colour), skin = mat(0xc08a68), helmet = mat(0xf2f0ea, 0.5);
  const Y = new V3(0, 1, 0), d = new V3(), stick = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {            // lay a unit-high cylinder from a to b
    d.subVectors(b, a); const len = d.length();
    m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(Y, d.divideScalar(len)); return m;
  };
  type P3 = readonly [number, number, number];
  const tube = (a: P3, b: P3, r: number, m: THREE.Material) => { const t = stick(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), m), new V3(...a), new V3(...b)); rig.add(t); return t; };
  for (const z of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 22), dark); w.rotation.y = Math.PI / 2; w.position.set(0, 0.34, z); rig.add(w); }
  const bb: P3 = [0, 0.3, -0.05], seat: P3 = [0, 0.95, -0.25], head: P3 = [0, 0.92, 0.38];
  for (const [a, b] of [[bb, seat], [seat, head], [bb, head], [bb, [0, 0.34, -0.5]], [seat, [0, 0.34, -0.5]], [head, [0, 0.34, 0.5]]] as const) tube(a, b, 0.018, dark);
  tube([-0.2, 0.98, 0.42], [0.2, 0.98, 0.42], 0.016, dark);                                     // handlebars
  tube([0, 1.0, -0.22], [0, 1.27, 0.24], 0.15, jersey);                                         // back, bent over the bars
  for (const x of [-0.17, 0.17]) tube([x, 1.26, 0.22], [x, 0.99, 0.42], 0.045, jersey);         // arms
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), helmet); h.position.set(0, 1.42, 0.36); rig.add(h);
  for (const x of [-0.1, 0.1]) legs.push({ x, thigh: tube([x, 1, -0.2], [x, 0.6, 0.1], 0.065, dark), shin: tube([x, 0.6, 0.1], [x, 0.3, 0], 0.045, skin) });
  rig.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = !ghost; o.frustumCulled = false; } });   // a ghost casts no shadow
  rig.visible = false; scene.add(rig);
  const hip = new V3(), knee = new V3(), foot = new V3();
  const who: Rider = {
    rig, crank: 0, pose: { p: new V3(), t: new V3(), r: new V3() },
    pedal() {                                      // each foot goes round the crank; the knee sits where thigh and shin can both reach
      legs.forEach((leg, i) => {
        const a = who.crank + i * Math.PI;
        hip.set(leg.x, 1, -0.2); foot.set(leg.x, 0.3 + 0.17 * Math.cos(a), -0.05 + 0.17 * Math.sin(a));
        const reach = Math.min(0.86, hip.distanceTo(foot)), up = Math.sqrt(Math.max(0, 0.44 * 0.44 - reach * reach / 4));
        knee.lerpVectors(hip, foot, 0.5); knee.z += up * 0.9; knee.y += up * 0.3;
        stick(leg.thigh, hip, knee); stick(leg.shin, knee, foot);
      });
    },
  };
  who.pedal();
  return who;
}

const tagAt = new V3();
/** Put a rider on the road at its pose, offset to the side, facing along it. */
export function place(who: Rider, side: number): void {
  const pp = who.pose;
  who.rig.position.copy(pp.p).addScaledVector(pp.r, side);
  tagAt.copy(who.rig.position).add(pp.t); who.rig.lookAt(tagAt);
}

/** Fade a live rider who has gone quiet (opacity below 1), or make them solid again. */
export function fade(who: Rider, opacity: number): void {
  who.rig.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (m.opacity === opacity) return;
    m.transparent = opacity < 1; m.opacity = opacity; m.depthWrite = opacity >= 1; m.needsUpdate = true; o.castShadow = opacity >= 1;
  });
}

/** Live riders in the scene: built on first sight, one per rider and jersey, hidden when no longer listed. */
export function liveRiderRigs(scene: THREE.Scene): (road: { at(s: number, out: Rider['pose']): unknown }, list: readonly Opponent[], lane: number, dt: number) => { name: string; jersey: number; opacity: number; p: THREE.Vector3 }[] {
  const css = getComputedStyle(document.documentElement), pool = new Map<string, Rider>();
  return (road, list, lane, dt) => {
    const shown = new Set<Rider>(), tags: { name: string; jersey: number; opacity: number; p: THREE.Vector3 }[] = [];
    for (const o of list) {
      if (o.kind !== 'peer') continue;
      const key = o.uid + ':' + o.jersey;
      let r = pool.get(key);
      if (!r) {
        if (pool.size >= 12) for (const [k, old] of pool) if (!old.rig.visible) { scene.remove(old.rig); pool.delete(k); }   // riders long gone
        r = buildRider(scene, false, new THREE.Color(css.getPropertyValue('--jersey-' + o.jersey).trim()).getHex()); pool.set(key, r);
      }
      shown.add(r); r.rig.visible = true;
      fade(r, o.opacity);
      if (o.opacity >= 1) { r.crank += dt * Math.PI * 2 * 85 / 60; r.pedal(); }
      road.at(o.s, r.pose); place(r, laneAt(lane, o.lane));
      tags.push({ name: o.name!, jersey: o.jersey!, opacity: o.opacity, p: r.rig.position });
    }
    for (const r of pool.values()) if (!shown.has(r)) r.rig.visible = false;
    return tags;
  };
}
