import * as THREE from 'three';
import { rnd, canvas2d, GL, U, pxPerMetre } from './util';
import type { Road } from './road';
import type { Terrain } from './terrain';

const V3 = THREE.Vector3;
/** Christmas lights waiting to be drawn: positions and colours, three numbers each. Chalets and trees add to it. */
export interface Lights { p: number[]; c: number[] }
export const LIGHT_COLOURS = [[1, 0.62, 0.25], [1, 0.12, 0.08], [0.15, 0.9, 0.25], [0.2, 0.4, 1], [1, 0.75, 0.1]] as const;

/** Where a chalet stands (x, z), and the road index and side it was set beside. */
export type Chalet = [x: number, z: number, i: number, side: number];

/** Christmas: chalets with lit windows, snow on the roof and smoke from the chimney, and a string of lights under each eave.
 *  Returns where the chalets stand. */
export function buildChalets(scene: THREE.Scene, road: Road, terrain: Terrain, xl: Lights): Chalet[] {
  const { P, R, T, n: N } = road, { meshH } = terrain, chalets: Chalet[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), ps = new V3();
  const [wc, wg] = canvas2d(256, 128), [ec, eg] = canvas2d(256, 128);
  wg.fillStyle = '#3d2a1c'; wg.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 9) { wg.fillStyle = `rgba(${20 + rnd() * 30 | 0},${12 + rnd() * 16 | 0},8,0.55)`; wg.fillRect(0, y, 256, 1.5); wg.fillStyle = `rgba(110,78,48,${rnd() * 0.25})`; wg.fillRect(0, y + 2, 256, 6); }
  wg.fillStyle = '#8d8a84'; wg.fillRect(0, 100, 256, 28);                       // stone footing
  for (let i = 0; i < 260; i++) { const l = 110 + rnd() * 60 | 0; wg.fillStyle = `rgba(${l},${l},${l + 4},0.6)`; wg.fillRect(rnd() * 256, 100 + rnd() * 28, 5 + rnd() * 9, 3 + rnd() * 5); }
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 256, 128);
  for (const x of [44, 128, 212]) {
    wg.fillStyle = '#e9e2d0'; wg.fillRect(x - 21, 34, 42, 46); wg.fillStyle = '#f6c877'; wg.fillRect(x - 17, 38, 34, 38);
    wg.fillStyle = '#e9e2d0'; wg.fillRect(x - 1, 38, 2, 38); wg.fillRect(x - 17, 56, 34, 2);
    wg.fillStyle = '#dfe6f2'; wg.fillRect(x - 24, 80, 48, 5);                   // snow on the sill
    const gr = eg.createRadialGradient(x, 60, 2, x, 57, 30); gr.addColorStop(0, '#ffd28a'); gr.addColorStop(1, '#c9781e');
    eg.fillStyle = gr; eg.fillRect(x - 17, 38, 34, 38); eg.fillStyle = '#000'; eg.fillRect(x - 1, 38, 2, 38); eg.fillRect(x - 17, 56, 34, 2);
  }
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = GL.maxAniso; return t; };
  const wallMat = new THREE.MeshStandardMaterial({ map: tex(wc), emissiveMap: tex(ec), emissive: 0xffffff, emissiveIntensity: 7, roughness: 0.95 });
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  // a gable roof with deep eaves: two snowy slopes, and the timber gable ends under them
  type P3 = [number, number, number];
  const rp: number[] = [], rc: number[] = [], snowC: P3 = [0.74, 0.78, 0.86], wood: P3 = [0.2, 0.13, 0.08];
  const tri = (a: P3, b: P3, c: P3, colr: P3) => { rp.push(...a, ...b, ...c); rc.push(...colr, ...colr, ...colr); };
  const E = 0.62, O = 0.58, RY = 1;                   // eave reach, gable overhang, ridge height (all scaled per chalet)
  for (const sgn of [-1, 1]) {
    const e1: P3 = [-O, 0, sgn * E], e2: P3 = [O, 0, sgn * E], r1: P3 = [-O, RY, 0], r2: P3 = [O, RY, 0];
    if (sgn < 0) { tri(e1, r1, r2, snowC); tri(e1, r2, e2, snowC); } else { tri(e1, r2, r1, snowC); tri(e1, e2, r2, snowC); }
    const gx = sgn * 0.5; tri([gx, 0, -0.5], [gx, 0, 0.5], [gx, 0.8, 0], wood); tri([gx, 0, 0.5], [gx, 0, -0.5], [gx, 0.8, 0], wood);
  }
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); roofGeo.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  roofGeo.computeVertexNormals();
  const WANT = 14, walls = new THREE.InstancedMesh(box, wallMat, WANT), roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), WANT);
  const stacks = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0x77726b, roughness: 1 }), WANT), smokeAt: P3[] = [];
  let n = 0;
  for (let k = 0; k < WANT * 6 && n < WANT; k++) {
    const i = Math.floor(((k + 0.2 + rnd() * 0.6) / (WANT * 6)) * N) % N, side = rnd() < 0.5 ? -1 : 1, d = 21 + rnd() * 17;
    const p = P[i]!, r = R[i]!, t = T[i]!;
    const x = p.x + r.x * side * d, z = p.z + r.z * side * d, y = meshH(x, z);
    if (Math.abs(y - p.y) > 8 || chalets.some(c => (c[0] - x) ** 2 + (c[1] - z) ** 2 < 140 * 140)) continue;
    const slope = Math.hypot(meshH(x + 5, z) - meshH(x - 5, z), meshH(x, z + 5) - meshH(x, z - 5)) / 10;
    if (slope > 0.4) continue;
    const w = 9 + rnd() * 4, dp = 6.5 + rnd() * 2, h = 3.9 + rnd() * 0.8, a = Math.atan2(-t.z, t.x), lo = y - slope * 6 - 0.3;
    q.setFromAxisAngle(up, a);
    walls.setMatrixAt(n, m4.compose(ps.set(x, lo, z), q, sc.set(w, h + (y - lo), dp)));
    const top = y + h, rh = dp * 0.36;
    roofs.setMatrixAt(n, m4.compose(ps.set(x, top, z), q, sc.set(w, rh, dp)));
    const ca = Math.cos(a), sa = Math.sin(a), cx = x + ca * w * 0.25, cz = z - sa * w * 0.25;
    stacks.setMatrixAt(n, m4.compose(ps.set(cx, top + rh * 0.45, cz), q, sc.set(0.8, rh * 0.9 + 0.5, 0.8)));
    smokeAt.push([cx, top + rh * 1.35 + 0.5, cz]);
    for (const sgn of [-1, 1]) for (let s = 0; s <= 1.001; s += 1 / 26) {       // a string of warm lights under each eave
      const lx = (s - 0.5) * w * 1.14, lz = sgn * dp * 0.6;
      xl.p.push(x + ca * lx + sa * lz, top + 0.02 - 0.12 * Math.sin(s * Math.PI * 6) ** 2, z - sa * lx + ca * lz); xl.c.push(...LIGHT_COLOURS[0]);
    }
    chalets.push([x, z, i, side]); n++;
  }
  walls.count = roofs.count = stacks.count = n;
  for (const m of [walls, roofs, stacks]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const PUFFS = 26, sp = new Float32Array(n * PUFFS * 3), ph = new Float32Array(n * PUFFS);
  smokeAt.forEach((p, k) => { for (let i = 0; i < PUFFS; i++) { sp.set(p, (k * PUFFS + i) * 3); ph[k * PUFFS + i] = rnd(); } });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: U.time, uPx: { value: pxPerMetre() }, uCol: { value: new V3(0.5, 0.52, 0.6) } },
    vertexShader: `uniform float uTime, uPx; attribute float aPh; varying float vA;
      void main(){
        float age = fract(uTime * 0.07 + aPh);
        vec3 p = position + vec3(1.6, 0., 0.9) * age * 9. + vec3(sin(aPh * 40. + age * 5.) * 0.8 * age, age * 9. + age * age * 5., cos(aPh * 31. + age * 4.) * 0.8 * age);
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.7 + age * 4.5) * uPx / -mv.z;
        vA = smoothstep(0., 0.1, age) * (1. - age) * 0.35;
      }`,
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol, smoothstep(0.5, 0.1, r) * vA); }',
  }));
  smoke.frustumCulled = false; smoke.renderOrder = 3; scene.add(smoke);
  return chalets;
}

/** Every Christmas light is one glowing point, bright enough to bloom. Returns how many. */
export function buildLights(scene: THREE.Scene, xl: Lights): number {
  if (!xl.p.length) return 0;
  const g = new THREE.BufferGeometry(), n = xl.p.length / 3, ph = new Float32Array(n);
  for (let i = 0; i < n; i++) ph[i] = rnd();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xl.p, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(xl.c, 3)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const lights = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.time, uPx: { value: pxPerMetre() } },
    vertexShader: `uniform float uTime, uPx; attribute vec3 aCol; attribute float aPh; varying vec3 vCol;
      void main(){
        vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        float d = -mv.z, tw = 0.8 + 0.2 * sin(uTime * (1.2 + aPh * 2.5) + aPh * 40.);
        float px = 0.62 * uPx / d; gl_PointSize = clamp(px, 3., 30.);
        vCol = aCol * tw * (1. - smoothstep(450., 1100., d)) * min(1., px / 3.);
      }`,
    fragmentShader: 'varying vec3 vCol; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vCol * (pow(smoothstep(0.5, 0.0, r), 2.) * 5. + smoothstep(0.2, 0.0, r) * 30.), 1.); }',
  }));
  lights.frustumCulled = false; lights.renderOrder = 4; scene.add(lights);
  return n;
}

/** Three girls building a snowman by lantern light in the meadow below the first chalet with a flat one: small and well
 *  back from the road, like a page in a picture book. Draws no random numbers, so nothing built after it moves. The
 *  lantern glows by itself, with no point light (that would cost every lit pixel all ride). */
export function buildSnowman(scene: THREE.Scene, road: Road, terrain: Terrain, chalets: readonly Chalet[]): { at: [number, number] | null; step(t: number): void } {
  const { P, R, n: N, len } = road, { meshH } = terrain, back = Math.round(26 / (len / N));
  let spot: [number, number, number, number, number] | null = null;
  for (const c of chalets) {
    const j = ((c[2] - back) % N + N) % N, sd = c[3], p = P[j]!, r = R[j]!, x = p.x + r.x * sd * 15, z = p.z + r.z * sd * 15, y = meshH(x, z);
    const sl = Math.hypot(meshH(x + 3, z) - meshH(x - 3, z), meshH(x, z + 3) - meshH(x, z - 3)) / 6;
    if (sl > 0.16 || Math.abs(y - p.y) > 2.5) continue;
    spot = [x, z, j, sd, y]; break;
  }
  if (!spot) return { at: null, step: () => {} };
  const [x, z, j, sd, y] = spot, G = new THREE.Group(), mats: Record<string, THREE.MeshStandardMaterial> = {};
  const M = (c: number, em?: number) => mats[c + ':' + (em ?? '')] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 1, ...(em ? { emissive: em, emissiveIntensity: 2 } : {}) });
  const sph = new THREE.SphereGeometry(1, 20, 14), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), cube = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 10);
  const coatG = new THREE.CylinderGeometry(0.13, 0.26, 0.64, 14), capG = new THREE.SphereGeometry(0.146, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), ring = new THREE.TorusGeometry(0.115, 0.045, 8, 16).rotateX(Math.PI / 2);
  // small and 15 m off the road: they take shadows but cast none, to keep the shadow pass as it was
  const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, col: number, px: number, py: number, pz: number, sx = 1, sy = sx, sz = sx, em?: number) => {
    const m = new THREE.Mesh(geo, M(col, em)); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.receiveShadow = true; to.add(m); return m;
  };
  const SNOW = 0xf2f5fb, SKIN = 0xe9c1a6, BOOT = 0x2c211b, LEG = 0x3b3650;
  const kid = (h: number, coat: number, hat: number, scarf: number, hair: number, armL: [number, number], armR: [number, number]) => {
    const k = new THREE.Group(), arms: THREE.Group[] = []; k.scale.setScalar(h / 1.36);
    for (const s of [-1, 1]) { add(k, cube, BOOT, s * 0.075, 0.045, 0.02, 0.1, 0.09, 0.19); add(k, cyl, LEG, s * 0.075, 0.23, 0, 0.055, 0.3, 0.055); }
    add(k, coatG, coat, 0, 0.66, 0); add(k, ring, scarf, 0, 0.985, 0);
    add(k, sph, SKIN, 0, 1.12, 0, 0.135); add(k, sph, hair, 0, 1.02, -0.085, 0.12, 0.2, 0.07);
    add(k, capG, hat, 0, 1.15, 0); add(k, ring, hat, 0, 1.16, 0, 1.22, 0.7, 1.22); add(k, sph, 0xf3efe6, 0, 1.325, 0, 0.055);
    [armL, armR].forEach((r, n) => { const a = new THREE.Group(); a.position.set((n ? 1 : -1) * 0.155, 0.93, 0); a.rotation.set(r[0], 0, (n ? 1 : -1) * r[1]); add(a, cyl, coat, 0, -0.18, 0, 0.052, 0.36, 0.052); add(a, sph, hat, 0, -0.39, 0, 0.06); k.add(a); arms.push(a); });
    return { k, arms };
  };
  const put = (o: THREE.Object3D, px: number, pz: number, tx: number, tz: number) => { o.position.set(px, 0, pz); o.rotation.y = Math.atan2(tx - px, tz - pz); G.add(o); return o; };
  // the snowman so far: two balls, coal buttons, stick arms; the eldest is lifting the head on
  add(G, sph, SNOW, 0, 0.36, 0, 0.44, 0.4, 0.44); add(G, sph, SNOW, 0, 0.93, 0, 0.31, 0.29, 0.31);
  for (const by of [0.86, 1.0]) add(G, sph, 0x1d1a1a, 0, by, 0.3, 0.028);
  for (const s of [-1, 1]) { const b = add(G, cyl, 0x3a271a, s * 0.47, 1.02, 0, 0.014, 0.5, 0.014); b.rotation.z = -s * 1.1; }
  const eldest = kid(1.5, 0xa5283a, 0xf0e9dc, 0xf0e9dc, 0x5a3a22, [-2.55, 0.12], [-2.55, 0.12]); put(eldest.k, 0.66, 0.06, 0, 0);
  const head = add(eldest.k, sph, SNOW, 0, 1.3, 0.42, 0.2);
  // the middle one rolls the next ball in, leaning into it
  const middle = kid(1.28, 0xd49a2c, 0x7a2638, 0x7a2638, 0x6b4526, [-1.15, 0.1], [-1.15, 0.1]); put(middle.k, -2.05, 0.75, -1.2, 0.55); middle.k.rotation.x = 0.3; middle.k.rotation.order = 'YXZ';
  const ball = add(G, sph, SNOW, -1.48, 0.27, 0.62, 0.29, 0.27, 0.29);
  // the youngest holds the carrot up, ready
  const young = kid(1.05, 0x2f807b, 0xd49a2c, 0xf0e9dc, 0x8a5a2e, [-2.7, 0.25], [0.1, 0.12]); put(young.k, 1.5, 0.95, 0.2, 0.2);
  const carrot = add(young.k, cone, 0xe07a22, -0.2, 1.36, 0.17, 0.03, 0.17, 0.03); carrot.rotation.x = -0.5;
  // a lantern in the snow, and the sledge they came on
  add(G, cube, 0x2a2018, 1.05, 0.03, 1.55, 0.2, 0.05, 0.2); const glass = add(G, cube, 0xffc56e, 1.05, 0.17, 1.55, 0.15, 0.23, 0.15, 0xffa040); add(G, cone, 0x2a2018, 1.05, 0.34, 1.55, 0.15, 0.1, 0.15);
  const lamp = glass.material as THREE.MeshStandardMaterial;
  const sl = new THREE.Group(); sl.position.set(-3.5, 0, -0.5); sl.rotation.y = 0.5; G.add(sl);
  add(sl, cube, 0x9a6a38, 0, 0.2, 0, 1.0, 0.035, 0.36); for (const s of [-1, 1]) { add(sl, cube, 0x7a2638, 0, 0.03, s * 0.17, 1.15, 0.03, 0.03); for (const lx of [-0.3, 0.3]) add(sl, cube, 0x7a2638, lx, 0.11, s * 0.17, 0.03, 0.16, 0.03); }
  const r = R[j]!;
  G.position.set(x, y - 0.03, z); G.rotation.y = Math.atan2(-sd * r.x, -sd * r.z);
  G.updateMatrixWorld(true);
  const w = new V3();
  for (const o of G.children) { o.getWorldPosition(w); o.position.y += meshH(w.x, w.z) - y; }     // each thing on the snow where it stands, not on one flat plane
  scene.add(G);
  // small, slow movement, so they are alive without pulling the eye: a lift, a push, a wave, a flicker
  const y0 = young.k.position.y, mx = middle.k.position.x, bx = ball.position.x;
  return { at: [x, z], step: t => {
    const lift = Math.sin(t * 0.9) * 0.5 + 0.5, push = Math.sin(t * 1.3), hop = Math.max(0, Math.sin(t * 2.6)) ** 2;
    for (const a of eldest.arms) a.rotation.x = -2.4 - lift * 0.22;
    head.position.y = 1.24 + lift * 0.09; head.position.z = 0.44 - lift * 0.03;
    middle.k.rotation.x = 0.27 + push * 0.06; middle.k.position.x = mx + push * 0.035; ball.position.x = bx + push * 0.035;
    young.k.position.y = y0 + hop * 0.05; young.arms[0]!.rotation.z = -0.25 + Math.sin(t * 5.2) * 0.22 * (0.4 + 0.6 * hop);
    lamp.emissiveIntensity = 2 * (0.88 + 0.08 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7));
  } };
}
