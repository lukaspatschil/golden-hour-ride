import * as THREE from 'three';
import { rnd, canvas2d, fbm, U } from './util';
import { LIGHT_COLOURS, type Lights, type Chalet } from './christmas';
import type { RealCourse } from './real-course';
import { BROAD, NEEDLE } from '../course/format';
import type { Road } from './road';
import type { Terrain } from './terrain';
import { houseFit, nearRoute, spotRandom, treesPer } from '../course/placement';
import { nearHouse } from './buildings';

const V3 = THREE.Vector3;

/** Trees: pines (a trunk plus whorls of needle cards) round the valley, English broadleaves on a real course where the
 *  map says there is woodland. At Christmas, fairy lights wound round the trees beside the road. */
export function build(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse | null, chalets: readonly Chalet[], xl: Lights, xmas: boolean, snowAt: [number, number] | null = null, lane: { clear: (x: number, z: number) => boolean } | null = null, forest = false, gardens?: readonly { b: readonly number[]; fit: { x: number; z: number } }[]) {
  const { meshH, X0, Z0, X1, Z1 } = terrain;
  const [bc, bg] = canvas2d(256, 256);
  bg.lineCap = 'round';
  bg.strokeStyle = '#2a1d12'; bg.lineWidth = 5; bg.beginPath(); bg.moveTo(0, 128); bg.lineTo(240, 128); bg.stroke();
  for (let x = 4; x < 250; x += 2.2) {
    const reach = Math.pow(1 - x / 262, 0.55) * 112 * (0.55 + rnd() * 0.45);
    for (const sgn of [-1, 1]) {
      const l = 18 + rnd() * 30 | 0;
      bg.strokeStyle = `rgb(${l * 0.75 | 0},${l + 22},${l * 0.5 | 0})`; bg.lineWidth = 1.6 + rnd() * 2.2;
      bg.beginPath(); bg.moveTo(x, 128);
      bg.quadraticCurveTo(x + reach * 0.25, 128 + sgn * reach * 0.6, x + reach * 0.5 + rnd() * 8, 128 + sgn * reach); bg.stroke();
    }
  }
  if (xmas) {                                          // snow lying along each bough, heavier on the upper side, green showing at the tips
    const edge = (x: number, k: number) => Math.pow(1 - x / 262, 0.55) * 112 * k;
    for (const [k, al] of [[0.62, 0.5], [0.46, 0.6], [0.3, 0.8]] as const) {
      bg.fillStyle = `rgba(232,238,250,${al})`; bg.beginPath(); bg.moveTo(0, 128);
      for (let x = 0; x <= 250; x += 5) bg.lineTo(x, 128 - edge(x, k) * (0.85 + rnd() * 0.3));
      for (let x = 250; x >= 0; x -= 5) bg.lineTo(x, 128 + edge(x, k * 0.6) * (0.8 + rnd() * 0.4));
      bg.fill();
    }
    for (let i = 0; i < 260; i++) { const x = rnd() * 246; bg.fillStyle = 'rgba(236,241,252,0.7)'; bg.beginPath(); bg.ellipse(x, 128 + (rnd() - 0.62) * edge(x, 1.5), 2 + rnd() * 5, 2 + rnd() * 4, 0, 0, 6.283); bg.fill(); }
  }
  const boughMap = new THREE.CanvasTexture(bc); boughMap.colorSpace = THREE.SRGBColorSpace; boughMap.anisotropy = 4;

  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
  const card = (a: number, y: number, L: number, W: number, droop: number, vertical: boolean) => {
    const ca = Math.cos(a), sa = Math.sin(a), cd = Math.cos(droop), sd = Math.sin(droop), base = pos.length / 3;
    for (const [x, w] of [[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5]] as const) {
      const yy = vertical ? w * W : 0, zz = vertical ? 0 : w * W, xx = x * L + 0.05;
      const rad = xx * cd + yy * sd, upv = -xx * sd + yy * cd;
      pos.push(rad * ca - zz * sa, y + upv, rad * sa + zz * ca); uv.push(x, w + 0.5);
      nrm.push(ca * 0.75, 0.66, sa * 0.75);            // soft, outward-and-up shading
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let k = 0; k < 15; k++) {
    const t = k / 14, y = 2.0 + t * 8.6, L = 2.9 * Math.pow(1 - t, 0.85) + 0.4, droop = 0.5 - t * 1.1, a0 = rnd() * 6.28;
    for (let b = 0; b < 5; b++) {
      const a = a0 + b * 1.2566 + (rnd() - 0.5) * 0.5, l = L * (0.8 + rnd() * 0.35);
      card(a, y + (rnd() - 0.5) * 0.3, l, l * 0.62, droop, false);
      card(a, y + (rnd() - 0.5) * 0.3, l, l * 0.5, droop, true);
    }
  }
  const geo = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setIndex(idx); return g;
  };
  const pineGeo = forest ? geo() : null;     // the Wienerwald: spruce and fir among the beech and oak
  let treeMap = boughMap;
  if (real || lane) {      // English broadleaf: a rounded crown made of leaf cards, in place of the pine boughs
    pos.length = uv.length = nrm.length = idx.length = 0;
    const [lc, lg] = canvas2d(256, 256);
    for (let i = 0; i < 760; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 116, l = 20 + rnd() * 42 | 0;
      lg.fillStyle = `rgb(${l * 0.8 | 0},${l + 30},${l * 0.42 | 0})`;
      lg.beginPath(); lg.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.88, 5 + rnd() * 7, 3 + rnd() * 4, rnd() * 3.14, 0, 6.283); lg.fill();
    }
    if (lane) {          // the Four Seasons: bare twigs over the leaves, reddish so the shader tells them apart and keeps them all year
      lg.lineCap = 'round'; lg.strokeStyle = 'rgb(74,50,36)';
      const twig = (x: number, y: number, a: number, len: number, w: number): void => {
        if (len < 9) return;
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        lg.lineWidth = w; lg.beginPath(); lg.moveTo(x, y); lg.lineTo(x2, y2); lg.stroke();
        twig(x2, y2, a + 0.3 + rnd() * 0.5, len * 0.68, w * 0.7); twig(x2, y2, a - 0.3 - rnd() * 0.5, len * 0.68, w * 0.7);
      };
      for (let k = 0; k < 5; k++) twig(128, 250, -1.571 + (k - 2) * 0.35, 60, 7);
    }
    treeMap = new THREE.CanvasTexture(lc); treeMap.colorSpace = THREE.SRGBColorSpace; treeMap.anisotropy = 4;
    const C = new V3(0, 7, 0), quad = (corners: [number, number, number][]) => {
      const base = pos.length / 3;
      corners.forEach(([x, y, z], k) => {
        pos.push(x, y, z); uv.push(k === 0 || k === 3 ? 0 : 1, k < 2 ? 0 : 1);
        const n = new V3(x, y + 1.5, z).sub(C).normalize(); nrm.push(n.x, n.y, n.z);       // shade it like a ball, not a set of cards
      });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (const a of [0, 1.047, 2.094]) { const cx = Math.cos(a) * 4.2, cz = Math.sin(a) * 4.2; quad([[-cx, 3.2, -cz], [cx, 3.2, cz], [cx, 10.8, cz], [-cx, 10.8, -cz]]); }
    if (forest) for (const [a, y] of [[0.5, 5.9], [2.6, 7.3], [4.7, 8.6]] as const) {      // the Wienerwald's beech, seen close: cards tilted 32°, never a flat shelf edge-on at eye height
      const ux = Math.cos(a) * 3.4, uz = Math.sin(a) * 3.4, vx = -Math.sin(a) * 2.88, vy = 1.8, vz = Math.cos(a) * 2.88;
      quad([[-ux - vx, y - vy, -uz - vz], [ux - vx, y - vy, uz - vz], [ux + vx, y + vy, uz + vz], [-ux + vx, y + vy, -uz + vz]]);
    }
    else for (const y of [5.6, 8.2]) quad([[-3.7, y, -3.7], [3.7, y, -3.7], [3.7, y, 3.7], [-3.7, y, 3.7]]);
  }
  const folGeo = geo();
  const folMat = new THREE.MeshStandardMaterial({ map: treeMap, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  folMat.onBeforeCompile = s => {
    s.uniforms['uTime'] = U.time;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wp = instanceMatrix * vec4(0., 0., 0., 1.);
        transformed.x += sin(uTime * 1.1 + wp.x * 0.13 + wp.z * 0.09) * 0.022 * position.y;
        transformed.z += sin(uTime * 0.9 + wp.z * 0.11) * 0.016 * position.y;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0'));
    // Wienerwald: a crown card seen edge-on fades out, so no razor-thin blade cuts through a roadside crown
    if (forest) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a *= smoothstep(0.2, 0.45, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))));\n#include <alphatest_fragment>');
  };
  const trunkGeo = real || lane ? new THREE.CylinderGeometry(0.16, 0.3, 5.2, 6).translate(0, 2.6, 0) : new THREE.CylinderGeometry(0.04, 0.25, 10.8, 6).translate(0, 5.4, 0);
  const spots: [number, number, number][] = [], spotD: number[] = [];       // spotD: a garden's or the scatter's distance to the road, as its loop saw it
  let g0 = Infinity;
  const emergent = new Set<number>();
  const inHouse = real && gardens ? nearHouse(gardens, 1.5) : () => false;
  const built = new Set<number>(), cellKey = (x: number, z: number) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  if (real) {
    for (const b of real.osm.buildings) { const [bx, bz, w0, d0] = b, w = Math.max(w0, d0);
      if (forest && !houseFit(b, (x, z) => road.nearRoad(x, z)?.d ?? null, meshH)) continue;      // a skipped house leaves no clearing
      for (let dx = -w / 2 - 4; dx <= w / 2 + 4; dx += 10) for (let dz = -w / 2 - 4; dz <= w / 2 + 4; dz += 10) built.add(cellKey(bx + dx, bz + dz)); }
    for (const [x, z] of real.osm.trees) { const nr = road.nearRoad(x, z); if (!nr || nr.d > 5.5) spots.push([x, meshH(x, z), z]); }     // mapped street and field trees
    g0 = spots.length;
    let seed = 57;      // the gardens' own sequence, so the rest of the world stays put however many tries they take
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    if (gardens) for (const { b: [, , w, d, ang], fit: { x: bx, z: bz } } of gardens) {     // a tree or three in each garden, in front of the house or behind
      const c = Math.cos(ang!), sn = Math.sin(ang!), n = 3 + Math.floor(rnd() * 4);
      for (let k = 0, got = 0; k < n * 4 && got < n; k++) {      // a few tries each: most gardens are narrow
        const u = (rnd() - 0.5) * (w! + 16), v = (rnd() < 0.5 ? -1 : 1) * (d! / 2 + 4 + rnd() * 14);
        const x = bx! + u * c - v * sn, z = bz! + u * sn + v * c;
        if (inHouse(x, z)) continue;
        const nr = road.nearRoad(x, z);
        if (nr && nr.d < 6.8) continue;      // off the pavement, and in this garden, not the next house
        spotD[spots.length] = nr ? nr.d : 1e9;
        spots.push([x, meshH(x, z), z]); got++;
      }
    }
  }
  const broad = spots.length;      // mapped and garden trees are broadleaf: walnut, lime, fruit trees
  const per = forest ? treesPer(road.len) : 1;
  const gap = forest ? 7 : 11, far = forest ? nearRoute(road.P, 250) : null;     // beyond 250 m the ground is the canopy (terrain.ts); the Wienerwald's beeches stand close to the road
  for (let n = 0; n < (real ? 320000 * per : 70000) && spots.length - emergent.size < (real ? 26000 * per : 7000); n++) {      // the far crowns have their own budget
    // on a real course most tries go within 300 m of the road, so mapped forest reads as forest where you ride
    const by = real && rnd() < 0.7 ? road.P[rnd() * road.n | 0]! : null;
    const x = by ? by.x + (rnd() - 0.5) * 600 : (X0 + X1) / 2 + (rnd() - 0.5) * (X1 - X0) * 0.78;
    const z = by ? by.z + (rnd() - 0.5) * 600 : (Z0 + Z1) / 2 + (rnd() - 0.5) * (Z1 - Z0) * 0.78, nr = road.nearRoad(x, z), d = nr ? nr.d : 999;
    if (d < gap) continue;
    if (chalets.some(c => (c[0] - x) ** 2 + (c[1] - z) ** 2 < 170)) continue;
    if (snowAt && (snowAt[0] - x) ** 2 + (snowAt[1] - z) ** 2 < 81) continue;   // keep the snowman's meadow clear
    const forest = fbm(x / 140 + 3, z / 140 + 7, 3);
    if (real) {            // trees where the map says there is woodland, and never on a building
      if (!real.wood(x, z) || built.has(cellKey(x, z))) continue;
      // beyond 250 m the raised ground is the canopy; a few big crowns poke out of it, so a wooded ridge has a ragged skyline
      if (far && !far(x, z)) { if (by || rnd() > 0.5 || emergent.size > 3000 * per || terrain.canopy(x, z) < 8) continue; emergent.add(spots.length); }
    } else if (lane?.clear(x, z) || !(forest > 0.53 || (d < 55 && rnd() < (xmas ? 0.42 : lane ? 0.3 : 0.1)))) continue;
    const y = meshH(x, z);
    if (!real && y > 240) continue;
    spotD[spots.length] = d;
    spots.push([x, y, z]);
  }
  // kind: 0 broadleaf, 2 conifer; +1 beyond 150 m of the road, where a tree casts no shadow (the forest's shadow pass would cost millions of triangles)
  const shade = forest ? nearRoute(road.P, 150) : null;
  // copses among the vineyards are oak, ash and shrubs: no spruce within 40 m of a vine
  const byVines = (x: number, z: number) => !!real && [[-40, 0], [40, 0], [0, -40], [0, 40], [0, 0]].some(([a, b]) => real.vine(x + a!, z + b!));
  // a wood the map calls needleleaved is conifer, broadleaved beech (landuse.bin); the draw is made either way, so nothing else moves
  const leaf = (x: number, z: number, r: number) => { const u = real?.use(x, z) ?? 0; return u & NEEDLE ? true : u & BROAD ? false : r < 0.25; };
  const kind = spots.map(([x, , z], i) => shade ? (leaf(x, z, rnd()) && i >= broad && !byVines(x, z) ? 2 : 0) + (shade(x, z) ? 0 : 1) : 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x33251a, roughness: 1 });
  const beechMat = forest ? new THREE.MeshStandardMaterial({ color: 0x3e3b36, roughness: 0.95 }) : trunkMat;      // the Wienerwald's beeches: smooth silver-grey bark
  const pineMat = new THREE.MeshStandardMaterial({ map: boughMap, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  const pineTrunk = new THREE.CylinderGeometry(0.06, 0.32, 10.8, 6).translate(0, 5.4, 0);
  const sets = [0, 1, 2, 3].map(k => {
    const n = kind.filter(v => v === k).length, c = k < 2;
    return { at: 0, fol: new THREE.InstancedMesh(c ? folGeo : pineGeo!, c ? folMat : pineMat, n), trunk: new THREE.InstancedMesh(c ? trunkGeo : pineTrunk, c && forest ? beechMat : trunkMat, n), shadow: !(k & 1) };
  });
  const fol = sets[0]!.fol;
  const hidden = real?.trees && forest ? realTrees(scene, real.trees, spots, spotD, g0, broad, meshH, folGeo, folMat, trunkGeo, beechMat,
    // trees.bin already leaves out every OSM house + 2 m where it is mapped: only a house houseFit moved off the road can stand on one
    gardens ? nearHouse(gardens.filter(h => h.fit.x !== h.b[0] || h.fit.z !== h.b[1]), 1.5) : () => false) : null;
  const slot = new Int32Array(spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), ps = new V3(), col = new THREE.Color();
  spots.forEach(([x, y, z], i) => {
    const s = i >= g0 && i < broad ? 0.65 + rnd() * 0.5 : (0.9 + rnd() * 0.9) * (emergent.has(i) ? 1.5 : 1);      // garden trees: fruit and ornamental, smaller than the forest's
    const set = sets[kind[i]!]!, j = slot[i] = set.at++;
    ps.set(x, y - 0.3 - (forest && kind[i]! < 2 ? 1.6 * s : 0) - (emergent.has(i) ? 7 : 0), z); q.setFromAxisAngle(up, rnd() * 6.283); sc.set(s * (0.85 + rnd() * 0.3), s, s * (0.85 + rnd() * 0.3));   // forest beech: a shorter trunk under the crown
    m4.compose(ps, q, sc); set.fol.setMatrixAt(j, m4); set.trunk.setMatrixAt(j, m4);
    if (xmas && xl.p.length < 110000 * 3) {            // fairy lights wound round the trees beside the road
      const nr = road.nearRoad(x, z);
      if (nr && nr.d < 70 && (nr.d < 45 || rnd() < 0.6)) {
        const many = rnd() < 0.4, a0 = rnd() * 6.283, w = s * (sc.x + sc.z) / (2 * s);
        for (let k = 0; k < 96; k++) {
          const t = (k + rnd() * 0.6) / 96, rad = (2.9 * Math.pow(1 - t, 0.85) + 0.4) * 0.74 * w, a = a0 + t * 58;
          xl.p.push(x + Math.cos(a) * rad, y - 0.3 + (2.0 + t * 8.6) * s - 0.25 * rad, z + Math.sin(a) * rad);
          xl.c.push(...(many ? LIGHT_COLOURS[rnd() * LIGHT_COLOURS.length | 0]! : LIGHT_COLOURS[0]));
        }
      }
    }
    set.fol.setColorAt(j, col.setRGB(0.7 + rnd() * 0.3, 0.75 + rnd() * 0.25, 0.6 + rnd() * 0.3));
  });
  if (hidden) hide(sets, kind, slot, hidden);
  for (const { fol: f, trunk: t, shadow } of sets) for (const m of [f, t]) { if (!m.count && m !== fol) continue; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  return fol;
}

/** Where a real tree stands, the game's own goes to zero scale after the draw loop, which stays as it was: the shared
 *  sequence and the instance counts don't move. */
export function hide(sets: readonly { fol: THREE.InstancedMesh; trunk: THREE.InstancedMesh }[], kind: readonly number[], slot: Int32Array, hidden: Uint8Array) {
  const m4 = new THREE.Matrix4(), zero = new V3(0, 0, 0);
  hidden.forEach((h, i) => {
    if (!h) return;
    const { fol, trunk } = sets[kind[i]!]!;
    for (const m of [fol, trunk]) { m.getMatrixAt(slot[i]!, m4); m.setMatrixAt(slot[i]!, m4.scale(zero)); }      // keeps its place, so the bounds stay
  });
}

/** The Wienerwald's real trees from the surface model (Phase 1 of docs/designs/wienerwald-realism.md), in their own
 *  instance sets with their own sequence. Returns which of the game's spots they replace: any tree within a real
 *  crown (at least 3 m), and the garden trees inside W - 20 m of the road (fading back in beyond; the build already
 *  thins the real trees over W - 20 ... W + 20). Real trees on a moved house are left out. */
export function realTrees(scene: THREE.Scene, T: NonNullable<RealCourse['trees']>, spots: readonly [number, number, number][], spotD: readonly number[], g0: number, broad: number,
  meshH: (x: number, z: number) => number, folGeo: THREE.BufferGeometry, folMat: THREE.Material, trunkGeo: THREE.BufferGeometry, barkMat: THREE.Material,
  inHouse: (x: number, z: number) => boolean) {
  const t0 = performance.now(), n = T.x.length;
  if (!n) return new Uint8Array(spots.length);
  const draw: number[] = [];
  // 8 m cells over the trees' box, each a list (head, next): a crown reaches 7 m at most, so 3 x 3 cells find it
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, T.x[i]!); x1 = Math.max(x1, T.x[i]!); z0 = Math.min(z0, T.z[i]!); z1 = Math.max(z1, T.z[i]!); }
  const C = 8, nx = Math.floor((x1 - x0) / C) + 5, nz = Math.floor((z1 - z0) / C) + 5;      // two empty cells round the box
  const head = new Int32Array(nx * nz).fill(-1), next = new Int32Array(n), cell = (x: number, z: number) => Math.floor((x - x0) / C) + 2 + (Math.floor((z - z0) / C) + 2) * nx;
  for (let i = 0; i < n; i++) {
    if (inHouse(T.x[i]!, T.z[i]!)) continue;
    draw.push(i);
    const k = cell(T.x[i]!, T.z[i]!); next[i] = head[k]!; head[k] = i;
  }
  const hidden = new Uint8Array(spots.length), inner = T.w - 20;
  for (let s = 0; s < spots.length; s++) {
    const [x, , z] = spots[s]!, cx = Math.floor((x - x0) / C) + 2, cz = Math.floor((z - z0) / C) + 2;
    if (s >= g0 && s < broad) {            // gardens: the real ones stand there inside W - 20, fading back in beyond
      const d = spotD[s] ?? 1e9;
      if (d < T.w + 20 && spotRandom(x, z) >= (d - inner) / 40) { hidden[s] = 1; continue; }
    } else if (s >= broad && spotD[s]! > T.w + 27) continue;      // scatter beyond the real trees' reach (plus a crown)
    if (cx < 1 || cz < 1 || cx > nx - 2 || cz > nz - 2) continue;          // over a cell from every real tree
    near: for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (let i = head[cx + a + (cz + b) * nx]!; i >= 0; i = next[i]!) {
      const r = Math.max(3, T.r[i]!);
      if ((T.x[i]! - x) ** 2 + (T.z[i]! - z) ** 2 < r * r) { hidden[s] = 1; break near; }
    }
  }
  // crowns: the broadleaf card crown spans 3.2-10.8 m; scaled at most 1.6x either way, a taller tree gets a second crown below
  let tall = 0;
  for (const i of draw) if (T.h[i]! > 18) tall++;
  const crowns = new THREE.InstancedMesh(folGeo, folMat, draw.length + tall), trunks = new THREE.InstancedMesh(trunkGeo, barkMat, draw.length);
  let seed = 91;      // their own sequence: the shared one, and every other tree, stay as they were
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), ps = new V3(), col = new THREE.Color();
  const q2 = new THREE.Quaternion(), turn = new THREE.Quaternion().setFromAxisAngle(up, 1.1);
  let c = 0;
  draw.forEach((i, j) => {
    const x = T.x[i]!, z = T.z[i]!, h = T.h[i]!, y = meshH(x, z), sy = Math.min(1.6, Math.max(0.5, h / 11)), w = Math.min(1.6, sy * 1.3, Math.max(0.5, T.r[i]! / 4.2));      // never a flat umbrella
    const base = y + h - 10.8 * sy;      // the crown's top at the real height
    q.setFromAxisAngle(up, rand() * 6.283);
    col.setRGB(0.7 + rand() * 0.3, 0.75 + rand() * 0.25, 0.6 + rand() * 0.3);
    crowns.setMatrixAt(c, m4.compose(ps.set(x, base, z), q, sc.set(w, sy, w))); crowns.setColorAt(c++, col);
    if (h > 18) {      // well into the upper crown, wider and turned, so the two read as one crown, not a snowman
      crowns.setMatrixAt(c, m4.compose(ps.set(x, base - 3.5 * sy, z), q2.multiplyQuaternions(q, turn), sc.set(Math.min(1.6, w * 1.15), sy, Math.min(1.6, w * 1.15)))); crowns.setColorAt(c++, col);
    }
    const stem = Math.max(1, base + 3.2 * sy - y + 1);      // up into the lowest crown
    trunks.setMatrixAt(j, m4.compose(ps.set(x, y - 0.3, z), q, sc.set(0.7 + w * 0.4, stem / 5.2, 0.7 + w * 0.4)));
  });
  for (const m of [crowns, trunks]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  console.log(`TIMING P1 trees ${Math.round(performance.now() - t0)} ms: ${draw.length} of ${n} real trees (${tall} with two crowns), ${hidden.reduce((a, v) => a + v, 0)} spots they replace`);
  return hidden;
}
