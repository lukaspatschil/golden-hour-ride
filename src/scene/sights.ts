import * as THREE from 'three';
import { canvas2d } from './util';
import { spotRandom } from '../course/placement';
import type { CourseFile } from '../course/format';

type Sight = NonNullable<NonNullable<CourseFile['landmarks']>['sights']>[number];
export const LOOKOUT = 0, RUIN = 1, TEMPLE = 2, CASTLE = 3;        // tools/landmarks.py
export const STONE = 0, TIMBER = 1, ROOFED = 2, YELLOW = 3, WHITE = 4;
/** A castle's plaster, for buildings.ts: Schönbrunn yellow or lime white. */
export const PLASTER: Record<number, [number, number, number]> = { [YELLOW]: [0.12, 0.62, 0.62], [WHITE]: [0.11, 0.12, 0.86] };

const pts = (flat: readonly number[]) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i]!, flat[2 * i + 1]!] as const);

/** An outline's box along its longest edge: centre, width along ang, depth across, ang (rotation.y = -ang). */
export function rect(flat: readonly number[]) {
  const P = pts(flat);
  let ang = 0, best = -1;
  P.forEach(([x, z], i) => { const [x2, z2] = P[(i + 1) % P.length]!, l = Math.hypot(x2 - x, z2 - z); if (l > best) { best = l; ang = Math.atan2(z2 - z, x2 - x); } });
  const c = Math.cos(ang), s = Math.sin(ang), us = P.map(([x, z]) => x * c + z * s), vs = P.map(([x, z]) => -x * s + z * c);
  const u = (Math.min(...us) + Math.max(...us)) / 2, v = (Math.min(...vs) + Math.max(...vs)) / 2;
  return { x: u * c - v * s, z: u * s + v * c, w: Math.max(...us) - Math.min(...us), d: Math.max(...vs) - Math.min(...vs), ang };
}

/** A ruin's walls along the outline as one strip 1.2 m thick, sampled every 1.5 m or less: the top rises and falls along
 *  the wall (two sines and a ragged edge), continuous through every sample and corner, so it reads worn down, not crenellated.
 *  Pushes triangles (x, y, z) into pos; the foot is 1.5 m in the ground. */
export function ruinWall(flat: readonly number[], h: number, meshH: (x: number, z: number) => number, pos: number[]) {
  const P = pts(flat), seed = spotRandom(P[0]![0], P[0]![1]) * 6;
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const perim = P.slice(1).reduce((t, [x, z], i) => t + Math.hypot(x - P[i]![0], z - P[i]![1]), 0), closed = P.length > 2 && Math.hypot(P[0]![0] - P.at(-1)![0], P[0]![1] - P.at(-1)![1]) < 0.01;
  const wave = (len: number) => closed ? perim / Math.max(1, Math.round(perim / (2 * Math.PI * len))) / (2 * Math.PI) : len;      // a closed wall's waves fit its perimeter, so the top meets itself where it closes
  const w1 = wave(6), w2 = wave(2.3);
  let run = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const [x, z] = P[i]!, [x2, z2] = P[i + 1]!, L = Math.hypot(x2 - x, z2 - z), n = Math.max(1, Math.ceil(L / 1.5));
    if (L < 0.01) continue;
    const ox = -(z2 - z) / L * 0.6, oz = (x2 - x) / L * 0.6;
    let prev: number[][] | null = null;
    for (let k = 0; k <= n; k++) {
      const f = k / n, px = x + (x2 - x) * f, pz = z + (z2 - z) * f, d = run + L * f, g = meshH(px, pz);
      const top = g + h * Math.max(0.15, 0.5 + 0.3 * Math.sin(d / w1 + seed) + 0.2 * Math.sin(d / w2 + seed * 2)) + (spotRandom(px, pz) - 0.5) * 0.5;
      const c = [[px + ox, g - 1.5, pz + oz], [px + ox, top, pz + oz], [px - ox, g - 1.5, pz - oz], [px - ox, top, pz - oz]];      // left foot, left top, right foot, right top
      if (prev) { quad(prev[0]!, c[0]!, c[1]!, prev[1]!); quad(c[2]!, prev[2]!, prev[3]!, c[3]!); quad(prev[1]!, c[1]!, c[3]!, prev[3]!); }
      if (k === 0 || k === n) quad(c[0]!, c[2]!, c[3]!, c[1]!);      // the end faces close each run and the corners
      prev = c;
    }
    run += L;
  }
}

/** The landmarks the user chose from the sight line sweep (Wienerwald, course.json landmarks.sights; Phase 4): lookout
 *  towers, ruins and a temple. Castles stay houses (buildings.ts tints them). Draws nothing from the shared sequence. */
export function build(scene: THREE.Scene, sights: readonly Sight[], meshH: (x: number, z: number) => number) {
  const [sc, sg] = canvas2d(128, 128);           // rubble stone: grey-beige blocks of uneven size
  sg.fillStyle = '#7d766a'; sg.fillRect(0, 0, 128, 128);
  for (let y = 0, r = 0; y < 128; y += 9, r++) for (let x = -(r % 3) * 7; x < 128; x += 14) {
    const t = spotRandom(x * 3.1, y * 1.7); sg.fillStyle = `hsl(38, ${8 + t * 10}%, ${50 + t * 18}%)`; sg.fillRect(x + 1, y + 1, 11 + t * 3, 7);
  }
  const stoneMap = new THREE.CanvasTexture(sc); stoneMap.colorSpace = THREE.SRGBColorSpace; stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
  const [tc, tg] = canvas2d(64, 64);              // timber slats with gaps
  tg.fillStyle = '#2a2219'; tg.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 8) { tg.fillStyle = `hsl(30, 25%, ${46 + spotRandom(x, 1) * 12}%)`; tg.fillRect(x, 0, 6, 64); }
  const slats = new THREE.CanvasTexture(tc); slats.colorSpace = THREE.SRGBColorSpace; slats.wrapS = slats.wrapT = THREE.RepeatWrapping; slats.repeat.set(3, 6);
  const stone = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.95, side: THREE.DoubleSide }), timber = new THREE.MeshStandardMaterial({ map: slats, roughness: 0.9 });
  stone.onBeforeCompile = sh => {      // stone laid in world metres (courses ~0.4 m), whatever an instance's scale; the axis is picked per pixel, so a round tower has hard joins, not a smear
    sh.vertexShader = 'varying vec3 vSp, vSn;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vSp = (m * vec4(position, 1.0)).xyz - m[3].xyz; vSn = mat3(m) * normal;      // from the piece's own origin: small numbers
      }`);
    sh.fragmentShader = 'varying vec3 vSp, vSn;\n' + sh.fragmentShader.replace('#include <map_fragment>', `{
        vec3 n = abs(vSn);
        diffuseColor *= texture2D(map, (n.y > max(n.x, n.z) ? vSp.xz : vec2(n.x > n.z ? vSp.z : vSp.x, vSp.y)) / 5.7);
      }`);
  };
  const pale = new THREE.MeshStandardMaterial({ color: 0xffe0a0, roughness: 0.85 }), roofMat = new THREE.MeshStandardMaterial({ color: 0x4d4f52, roughness: 0.7 });      // pale: the Husarentempel's OSM building:colour
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cyl = new THREE.CylinderGeometry(1, 1, 1, 16).translate(0, 0.5, 0);
  const hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);      // a pyramid on a unit square
  const group = new THREE.Group(), parts = new Map<string, [THREE.BufferGeometry, THREE.Material, THREE.Matrix4[]]>();      // one instanced draw per shape and material
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, ang = 0) => {
    const key = geo.uuid + mat.uuid, list = parts.get(key) ?? parts.set(key, [geo, mat, []]).get(key)!;
    list[2].push(m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, -ang), new THREE.Vector3(sx, sy, sz)).clone());
  };
  let n = 0;
  const ruin: number[] = [];
  for (const [kind, style, h, flat] of sights) {
    if (kind === CASTLE) continue;
    n++;
    if (kind === RUIN) {
      ruinWall(flat, h, meshH, ruin);
      continue;
    }
    const r = rect(flat), y = meshH(r.x, r.z) - 1, P = pts(flat);
    if (kind === TEMPLE) {        // a plinth, columns all round, an entablature and a low hipped roof
      const ch = h * 0.55, top = y + 1 + ch;
      put(box, pale, r.x, y, r.z, r.w, 1, r.d, r.ang);
      const c = Math.cos(r.ang), s = Math.sin(r.ang), nu = Math.max(2, Math.round(r.w / 3) + 1), nv = Math.max(2, Math.round(r.d / 3) + 1);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        if (i && j && i < nu - 1 && j < nv - 1) continue;
        const u = (i / (nu - 1) - 0.5) * (r.w - 1), v = (j / (nv - 1) - 0.5) * (r.d - 1);
        put(cyl, pale, r.x + u * c - v * s, y + 1, r.z + u * s + v * c, 0.35, ch, 0.35);
      }
      put(box, pale, r.x, top, r.z, r.w + 0.4, h * 0.12, r.d + 0.4, r.ang);
      put(hip, roofMat, r.x, top + h * 0.12, r.z, r.w + 0.8, h * 0.22, r.d + 0.8, r.ang);
      continue;
    }
    // a lookout: round if the map draws it round, else square; stone with battlements, timber slats, or a roofed platform on a stone base
    const round = P.length >= 10 && Math.min(r.w, r.d) / Math.max(r.w, r.d) > 0.8, rad = (r.w + r.d) / 4;
    const shaft = style === ROOFED ? h * 0.6 : h, mat = style === TIMBER ? timber : stone;
    if (round) put(cyl, mat, r.x, y, r.z, rad, shaft + 1, rad); else put(box, mat, r.x, y, r.z, r.w, shaft + 1, r.d, r.ang);
    const top = y + 1 + shaft;
    if (style === STONE) {      // merlons round the top
      const k = Math.max(8, Math.round((round ? 2 * Math.PI * rad : 2 * (r.w + r.d)) / 1.6));
      for (let i = 0; i < k; i += 2) {
        const t = i / k;
        let u: number, v: number;
        if (round) { u = Math.cos(t * 2 * Math.PI) * (rad - 0.3); v = Math.sin(t * 2 * Math.PI) * (rad - 0.3); }
        else { const per = 2 * (r.w + r.d), q = t * per; [u, v] = q < r.w ? [q - r.w / 2, -r.d / 2] : q < r.w + r.d ? [r.w / 2, q - r.w - r.d / 2] : q < 2 * r.w + r.d ? [r.w * 1.5 + r.d - q, r.d / 2] : [-r.w / 2, per - q - r.d / 2]; }
        const c = Math.cos(r.ang), s = Math.sin(r.ang);
        put(box, stone, r.x + u * c - v * s, top, r.z + u * s + v * c, 0.8, 0.9, 0.8, r.ang);
      }
    } else if (style === ROOFED) {      // four posts and a pyramid roof over the platform
      const c = Math.cos(r.ang), s = Math.sin(r.ang);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) put(box, roofMat, r.x + (u * c - v * s) * (r.w / 2 - 0.2), top, r.z + (u * s + v * c) * (r.d / 2 - 0.2), 0.2, h * 0.3, 0.2, r.ang);
      put(hip, roofMat, r.x, top + h * 0.3, r.z, r.w + 0.6, h * 0.15, r.d + 0.6, r.ang);
    }
  }
  for (const [geo, mat, list] of parts.values()) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im);
  }
  if (ruin.length) {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ruin, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ruin.length / 3 * 2), 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, stone); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  }
  scene.add(group);
  return { sights: n, draws: group.children.length };
}
