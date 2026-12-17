import * as THREE from 'three';
import { fbm, ridged, smooth, imgTex, U, type Images } from './util';
import { demH, type RealCourse } from './real-course';
import type { Road } from './road';
import type { OpenCountry } from './seasons';
import { headlandH } from './coast';
import { nearRoute } from '../course/placement';

/** The ground: survey heights on a real course, noise hills and mountains around the valley, eased into the road. */
export function build(scene: THREE.Scene, road: Road, real: RealCourse | null, sun: { sunDir: THREE.Vector3; sunFlat: THREE.Vector3 }, img: Images, xmas: boolean, open: OpenCountry | null = null, coast = false, woods = false) {
  const { sunDir, sunFlat } = sun;
  function baseH(x: number, z: number) {
    if (real) return demH(real, x, z);
    if (open) return open.base(x, z);
    if (coast) return headlandH(x, z);
    const r = Math.hypot(x, z) || 1;
    let h = 40 + (fbm(x / 300 + 5, z / 300 + 9) - 0.5) * 110 + (fbm(x / 60, z / 60, 4) - 0.5) * 14;
    const gap = smooth(0.55, 0.95, (x * sunFlat.x + z * sunFlat.z) / r);   // valley opens toward the sun
    h += (ridged(x / 120 + 7, z / 120 + 3, 3) - 0.25) * 14;                                     // knolls and hollows on the near hills
    const mtn = smooth(720, 1500, r) * (1 - 0.92 * gap);
    h += mtn * (90 + fbm(x / 420 + 40, z / 420, 5) * 400 + ridged(x / 300 + 11, z / 300 + 5) * 300 + ridged(x / 75, z / 75, 3) * 55);
    return h;
  }
  // far woods (forest scenery): the ground rises into the canopy itself, so a wooded ridge has a forest's outline, and the
  // trees are spent near the road; it eases in from 250 m off the route and from the wood's edge
  const rings = woods && real ? [250, 290, 330, 370].map(r => nearRoute(road.P, r)) : null;
  function canopy(x: number, z: number) {
    if (!rings) return 0;
    const out = rings[3]!(x, z) ? rings.reduce((k, near) => k + (near(x, z) ? 0 : 0.25), 0) : 1;      // outside the widest ring is outside all four
    if (!out) return 0;
    let f = 0;
    for (const dx of [-20, 0, 20]) for (const dz of [-20, 0, 20]) f += real!.wood(x + dx, z + dz) ? 1 / 9 : 0;
    return out * f * f * (13 + fbm(x / 16 + 4, z / 16 + 9, 2) * 6) * smooth(0, 300, Math.min(x - X0, X1 - x, z - Z0, Z1 - z));     // down to the ground at the grid's edge, where the far ring takes over
  }
  let roadD = 1e4;          // the last terrainH's signed distance to the road, so the colour pass needn't ask again
  function terrainH(x: number, z: number) {
    const b = baseH(x, z) + canopy(x, z), n = road.nearRoad(x, z);
    roadD = n ? (n.side < 0 ? -n.d : n.d) : 1e4;
    if (!n) return open ? open.shape(x, z, b, 99) : b;
    const k = real ? smooth(6, 34, n.d) : coast ? smooth(6.5, 30, n.d) : smooth(9, 62, n.d);     // a real hillside keeps its shape closer to the road
    const h = (n.y - 0.6) * (1 - k) + b * k;
    return open ? open.shape(x, z, h, n.d) : h;
  }
  // the grid: north-west corner, spacing and points across (x) and down (z); the valley's is 3.2 km square round 0
  // the headland's is finer (480 cells; upstream 560, too slow to start), so the cliffs keep their edge
  const X0 = real ? real.x0 : -1600, Z0 = real ? real.z0 : -1600, TC = real ? real.cell : coast ? 3200 / 480 : 8, NX = real ? real.nx : coast ? 481 : 401, NZ = real ? real.nz : coast ? 481 : 401;
  const X1 = X0 + (NX - 1) * TC, Z1 = Z0 + (NZ - 1) * TC, NV = NX * NZ;
  // aRoad: signed, so it interpolates through 0 across the road; far (1e4) where no road is near, so a signed neighbour's interpolation crosses 0 only beside the near vertex
  const H = new Float32Array(NV), tRoad = new Float32Array(NV).fill(1e4);
  const tPos = new Float32Array(NV * 3), tUv = new Float32Array(NV * 2), tCol = new Float32Array(NV * 3);
  for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
    const x = X0 + ix * TC, z = Z0 + iz * TC, k = iz * NX + ix, h = terrainH(x, z);
    H[k] = h; tPos.set([x, h, z], k * 3); tUv.set([x / 4, z / 4], k * 2); if (real) tRoad[k] = roadD;
  }
  const tIdx = new Uint32Array((NX - 1) * (NZ - 1) * 6);
  for (let iz = 0, q = 0; iz < NZ - 1; iz++) for (let ix = 0; ix < NX - 1; ix++) {
    const a = iz * NX + ix, b = a + NX, c = b + 1, d = a + 1;
    tIdx[q++] = a; tIdx[q++] = b; tIdx[q++] = d; tIdx[q++] = b; tIdx[q++] = c; tIdx[q++] = d;
  }
  const h = (k: number) => H[k]!;
  // Exact height of the rendered mesh (so grass and trees sit on it, not near it).
  function meshH(x: number, z: number) {
    const fx = (x - X0) / TC, fz = (z - Z0) / TC;
    const ix = Math.min(NX - 2, Math.max(0, Math.floor(fx))), iz = Math.min(NZ - 2, Math.max(0, Math.floor(fz)));
    const u = fx - ix, v = fz - iz, a = h(iz * NX + ix), b = h((iz + 1) * NX + ix), c = h((iz + 1) * NX + ix + 1), d = h(iz * NX + ix + 1);
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  }
  // A triangle whose corners stand up a slope can lift its middle over the tarmac (20 m cells: km 10.9, 29.25):
  // lower its corners until the mesh is under the road there. It only lowers, so a point once fixed stays fixed: one pass.
  for (let i = 0; i < road.n; i++) {
    const p = road.P[i]!, r = road.R[i]!;
    for (let o = -3.5; o <= 3.5; o += 1.75) {
      const x = p.x + r.x * o, z = p.z + r.z * o, over = meshH(x, z) - (p.y - 0.3);
      if (over <= 0) continue;
      const fx = (x - X0) / TC, fz = (z - Z0) / TC, ix = Math.min(NX - 2, Math.max(0, Math.floor(fx))), iz = Math.min(NZ - 2, Math.max(0, Math.floor(fz))), a = iz * NX + ix;
      for (const k of fx - ix + fz - iz <= 1 ? [a, a + NX, a + 1] : [a + NX + 1, a + NX, a + 1]) { H[k] = H[k]! - over; tPos[k * 3 + 1] = H[k]!; }
    }
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute('uv', new THREE.BufferAttribute(tUv, 2));
  tGeo.setIndex(new THREE.BufferAttribute(tIdx, 1));
  tGeo.computeVertexNormals();
  // The meadow texture's fourth channel is the same dryness used for the ground. Write it once here.
  const meadowData = new Float32Array(NV * 4);
  const tMix = new Float32Array(NV * 2), tWood = new Float32Array(NV);
  {
    const nrm = tGeo.attributes['normal']!.array, col = new THREE.Color();
    const gA = new THREE.Color(0.8, 0.95, 0.7), gB = new THREE.Color(1.3, 1.15, 0.75), white = new THREE.Color(1, 1, 1);
    const FOREST = new THREE.Color(0.06, 0.22, 0.09), LITTER = new THREE.Color(0.2, 0.16, 0.1), gorse = new THREE.Color(1.5, 1.25, 0.3), heath = new THREE.Color(1.0, 0.72, 0.9);
    for (let k = 0; k < NV; k++) {
      const x = tPos[k * 3]!, ht = tPos[k * 3 + 1]!, z = tPos[k * 3 + 2]!, ny = nrm[k * 3 + 1]!;
      let rk = coast ? Math.max(smooth(0.76, 0.58, ny), smooth(4.5, 2.5, ht)) : smooth(0.86, 0.66, ny);
      const sn = coast ? 0 : xmas ? smooth(0.42, 0.72, ny) * 1.25 : (real ? 0 : smooth(330, 430, ht) * smooth(0.5, 0.75, ny));     // the valley's snowline; a real course's hills are as high as they are, without snow
      const dry = smooth(0.3, 0.7, fbm(x / 45, z / 45, 3));
      meadowData[k * 4 + 3] = dry;
      col.copy(gA).lerp(gB, dry * (real?.osm.vines ? 0.3 : 1));      // wine country's meadows stay green in the photos
      if (coast) col.lerp(gorse, smooth(0.6, 0.72, fbm(x / 16 + 3, z / 16 + 8, 3)) * 0.75).lerp(heath, smooth(0.58, 0.7, fbm(x / 38 + 21, z / 38 + 4, 3)) * 0.6);   // gorse in yellow drifts, heather in dusty purple
      if (woods && real!.wood(x, z)) {         // under a closed canopy the ground reads as the crowns from afar: dark, mottled green
        const rd = Math.abs(tRoad[k]!), m = fbm(x / 24 + 11, z / 24 + 5, 3);
        tWood[k] = smooth(5, 18, rd);
        col.lerp(LITTER, smooth(4, 9, rd) * 0.8);      // in the shade of the trees: last year's leaves, not meadow
        col.lerp(FOREST, tWood[k]!).multiplyScalar(0.75 + 0.5 * m);      // crowns in light and shade
        rk *= 0.15;          // a steep wooded slope is still canopy, not rock
      } else if (real && (real.vine(x, z) || (real.vine(x - TC, z) && real.vine(x + TC, z)) || (real.vine(x, z - TC) && real.vine(x, z + TC)))) {
        // a vineyard (or a track or gap between two of the map's vineyards): the rows' own colours, no dry-grass drift or rock
        col.copy(gA); rk *= 0.1;
      }
      col.lerp(white, rk);   // tint the grass, leave rock alone
      if (xmas) { const d = 0.9 + 0.2 * fbm(x / 30, z / 30, 3); col.setRGB(d, d, d * 1.04); }          // drifts: faint light and shade across the snow
      tCol.set([col.r, col.g, col.b], k * 3); tMix.set([rk, sn], k * 2);
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    tGeo.setAttribute('aMix', new THREE.BufferAttribute(tMix, 2));
    tGeo.setAttribute('aWood', new THREE.BufferAttribute(tWood, 1));
    tGeo.setAttribute('aRoad', new THREE.BufferAttribute(tRoad, 1));
    // Relief that reads from far away: gullies darker, crests lighter, and ridges casting long shadows across distant slopes.
    const shade = new Float32Array(NV);
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const k = iz * NX + ix, x = tPos[k * 3]!, hk = h(k), z = tPos[k * 3 + 2]!;
      const around = h(iz * NX + Math.max(ix - 1, 0)) + h(iz * NX + Math.min(ix + 1, NX - 1)) + h(Math.max(iz - 1, 0) * NX + ix) + h(Math.min(iz + 1, NZ - 1) * NX + ix);
      const cav = Math.min(1.2, Math.max(0.6, 1 - (around - 4 * hk) * 0.06));
      tCol[k * 3]! *= cav; tCol[k * 3 + 1]! *= cav; tCol[k * 3 + 2]! *= cav;
      let lit = 1, far = coast ? 0 : smooth(450, 650, Math.hypot(x, z));      // the coast's storm has no sun to cast them
      if (real) far = smooth(120, 220, Math.abs(tRoad[k]!));       // on a real course the road goes everywhere: bake wherever the live shadows can't reach
      if (far > 0) for (let t = 20; t < 1400; t += 22 + t * 0.06) {   // walk toward the sun, longer strides further out; does a ridge get in the way?
        const px = x + sunDir.x * t, pz = z + sunDir.z * t;
        if (px < X0 || px > X1 || pz < Z0 || pz > Z1) break;
        lit = Math.min(lit, (hk + 3 + sunDir.y * t - meshH(px, pz)) / t * 10);
        if (lit <= 0) { lit = 0; break; }
      }
      shade[k] = 1 - far * 0.58 * (1 - lit);
    }
    tGeo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  }
  const rockMap = imgTex(img.rock, true);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: imgTex(img.grass, true), normalMap: imgTex(img.grassN), roughness: 1 });
  mat.onBeforeCompile = s => {      // grass on the flats, rock on the steeps, snow up high; a second, larger sample hides the tiling
    s.uniforms['uRock'] = { value: rockMap }; s.uniforms['uSunAmt'] = U.sunAmt;
    const tp = coast ? ' varying vec3 vTP, vTN;' : '';        // the coast's cliffs are sampled from three sides
    s.vertexShader = 'attribute vec2 aMix; attribute float aShade, aWood, aRoad; varying vec2 vMix; varying float vShade, vWood, vRoad;' + tp + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMix = aMix; vShade = aShade; vWood = aWood; vRoad = aRoad;' + (coast ? ' vTP = position; vTN = normal;' : ''));
    s.fragmentShader = 'uniform sampler2D uRock; uniform float uSunAmt; varying vec2 vMix; varying float vShade, vWood, vRoad;' + tp + '\n' + s.fragmentShader.replace('#include <map_fragment>', `
    vec3 gc = mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv * 0.137).rgb, 0.15);
    gc = mix(gc, vec3(gc.g * 0.6, gc.g * 1.05, gc.g * 0.35), 0.4);                       // lean the bare ground toward the grass colour, so the meadow's edge doesn't show
    vec3 r1 = texture2D(uRock, vMapUv * 0.3).rgb, r2 = texture2D(uRock, vMapUv * 0.041).rgb, r3 = texture2D(uRock, vMapUv * 0.009).rgb;
    float l2 = dot(r2, vec3(0.333)), l3 = dot(r3, vec3(0.333));
    vec3 rc = mix(r1, r2, 0.4) * (0.35 + l2 * 1.2 + l3 * 1.6);                          // light and dark bands across whole rock faces
    ${woods && real?.landuse && !xmas ? `
    // Close up we see the forest floor, not the crowns painted on distant hills. Use the existing fine
    // grass grain for dry leaves, with patches of moss left between them. Fade before the canopy takes over.
    // Leave the sunlit verge grassy. Let the litter build up gradually under the trees.
    float forest = smoothstep(0., 1., vWood) * smoothstep(6., 18., abs(vRoad)) * (1. - smoothstep(30., 80., length(vViewPosition)));
    float leaf = smoothstep(0.04, 0.24, gc.g + (r1.r - l2) * 0.32);
    gc *= mix(vec3(1.), vec3(1.48, 0.93, 0.72), forest * (0.32 + 0.68 * leaf));` : ''}
    float rockAmt = smoothstep(0.3, 0.7, vMix.x + (l2 - 0.3) * 0.9) * (1. - vWood);                     // ragged edges where grass gives way to rock
    float snowAmt = smoothstep(0.35, 0.65, vMix.y + (l3 - 0.3) * 0.8);${coast ? CLIFF : ''}
    diffuseColor.rgb *= mix(mix(gc, rc, rockAmt), ${xmas ? 'vec3(0.66, 0.70, 0.78)' : 'vec3(0.92)'}, snowAmt) * mix(1., vShade, uSunAmt);
    {      // woodland seen from afar: crowns about 7 m across, dark gaps between, averaging out where they get finer than a pixel
      vec2 cp = vMapUv * 4. / 7., ip = floor(cp), fp = fract(cp);
      float aa = smoothstep(0.3, 1.2, length(fwidth(cp))), dmin = 9.;
      if (vWood > 0.01 && aa < 0.99) {
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 o = vec2(i, j), c = mod(ip + o, 289.);      // small arguments: sin loses precision on some GPUs
          vec2 r = o + fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453) - fp;
          dmin = min(dmin, dot(r, r));
        }
        float crown = 1. - smoothstep(0.12, 0.55, dmin);
        diffuseColor.rgb *= mix(1., mix(mix(0.45, 1.3, crown), 0.92, aa), vWood);
      } else diffuseColor.rgb *= mix(1., 0.92, vWood);
      // and clumps of crowns about 25 m across, light and dark, that still read on a hillside a kilometre or two away
      vec2 cq = vMapUv * 4. / 25., iq = floor(cq), fq = fract(cq), uq = fq * fq * (3. - 2. * fq);
      float aq = smoothstep(1.2, 3., length(fwidth(cq)));
      if (vWood > 0.01 && aq < 0.99) {
        #define HQ(o) fract(sin(dot(mod(iq + o, 289.), vec2(127.1, 311.7))) * 43758.5453)      // wrapped after the offset: no seam
        float nq = mix(mix(HQ(vec2(0)), HQ(vec2(1, 0)), uq.x), mix(HQ(vec2(0, 1)), HQ(vec2(1)), uq.x), uq.y);
        diffuseColor.rgb *= mix(1., mix(0.55 + nq * 0.75, 0.96, aq), vWood);
      }
    }`);
  };
  const mesh = new THREE.Mesh(tGeo, mat);
  mesh.receiveShadow = true; mesh.castShadow = true;
  scene.add(mesh);
  return { H, tPos, tCol, tMix, meadowData, tRoad: real ? tRoad : undefined, X0, Z0, X1, Z1, TC, NX, NZ, meshH, canopy, mat, mesh };
}
export type Terrain = ReturnType<typeof build>;

// The coast's cliffs (upstream 4ca39d8 L939–956, MIT): rock sampled from three sides so it never stretches, in beds, with
// dark joints, warm grey-brown slate, lichen higher up, dark and wet where the sea reaches, and pale sand in the coves.
const CLIFF = `
    {
      vec3 tn = normalize(vTN), bw = pow(abs(tn), vec3(5.)); bw /= bw.x + bw.y + bw.z;
      #define TRI(sc) (texture2D(uRock, vTP.zy * sc).rgb * bw.x + texture2D(uRock, vTP.xz * sc).rgb * bw.y + texture2D(uRock, vTP.xy * sc).rgb * bw.z)
      vec3 t1 = TRI(0.085), t2 = TRI(0.0125), t3 = TRI(0.0027);
      float m2 = dot(t2, vec3(0.333)), m3 = dot(t3, vec3(0.333));
      rc = mix(t1, t2, 0.4) * (0.4 + m2 * 1.1 + m3 * 1.5);
      rc *= 0.88 + 0.2 * smoothstep(-0.5, 0.5, sin(vTP.y * 0.11 + m3 * 7. + m2 * 3.));
      rc *= mix(0.5, 1.08, smoothstep(0.16, 0.36, dot(t1, vec3(0.333)) * 0.5 + m2 * 0.5));
      rc = mix(rc, vec3(dot(rc, vec3(0.333))) * vec3(0.95, 0.95, 1.0), 0.65);
      snowAmt = 0.; rockAmt = max(smoothstep(0.3, 0.7, vMix.x + (m2 - 0.3) * 0.9), smoothstep(0.7, 0.52, tn.y + (m2 - 0.33) * 0.4));
      rc = mix(rc * vec3(1.12, 1.0, 0.86), rc, 0.35) * 0.82;
      rc = mix(rc, rc * vec3(0.5, 0.52, 0.4), smoothstep(0.55, 0.75, m3 + m2 * 0.5) * smoothstep(9., 30., vTP.y));
      rc *= mix(0.42, 1., smoothstep(0.5, 7., vTP.y + m2 * 4.));
      rc = mix(rc, vec3(0.78, 0.69, 0.5) * (0.85 + 0.3 * m2), smoothstep(5.2, 2.2, vTP.y) * smoothstep(0.55, 0.85, tn.y));
    }`;
