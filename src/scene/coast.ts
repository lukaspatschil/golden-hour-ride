/* The Atlantic Coast at dusk in a storm (upstream 4ca39d8, MIT): the headland's ground, a mirror sea, the wet road,
   lighthouses, ships, spray, posts along the drop, the bike's light, and lightning. Built only on ?course=coast. */
import * as THREE from 'three';
import { fbm, ridged, smooth, rnd, canvas2d, GL, U } from './util';
import { coastR, coastY, LIGHTS } from '../course/coast';
import { newStorm, strike, flash as flashAt } from '../core/lightning';
import { newGovernor, govern, LEVELS } from '../core/mirrors';
import type { Road } from './road';
import type { Terrain } from './terrain';
import type { SkyParts } from './sky';

/** The headland (upstream L795–808): downland on top, the road along its rim, then the cliff, stacks, and the sea floor. */
export function headlandH(x: number, z: number): number {
  const r = Math.hypot(x, z) || 1, a = Math.atan2(z, x), yr = coastY(a), dr = r - coastR(a), n1 = fbm(x / 420 + 40, z / 420, 4), rg = ridged(x / 90 + 7, z / 90 + 3, 3), fine = fbm(x / 24, z / 24, 3);
  const edge = 11 + 70 * Math.max(0, fbm(Math.cos(a) * 1.9 + 5, Math.sin(a) * 1.9 + 9, 3) - 0.38) / 0.35;      // turf between road and drop: none in the coves, a broad nose on the headlands
  const dc = dr - edge + (rg - 0.35) * 46 + (fine - 0.5) * 16;                                                  // metres past the cliff edge, made ragged
  const top = yr + (dr < 0 ? smooth(8, 340, -dr) * (22 + n1 * 120) : -smooth(5, 60, dr) * 0.32 * Math.min(dr, 110)) + (fbm(x / 70, z / 70, 3) - 0.5) * 9 * smooth(6, 40, Math.abs(dr));
  if (dc <= 0) return top;
  const fall = 18 + 26 * fine + Math.max(0, top) * 0.2, t = Math.min(1, dc / fall);
  const h = top - (top + 5) * (t * t * (3 - 2 * t)) + (rg - 0.4) * 11 * Math.sin(t * Math.PI) - Math.max(0, dc - fall) * 0.07;
  let rock = -99;
  for (const L of LIGHTS) { const d = Math.hypot(x - L.x, z - L.z); if (d < 110) rock = Math.max(rock, 15 * smooth(74, 10, d) - 4 + (rg - 0.4) * 9 * smooth(95, 30, d) + (fine - 0.5) * 5); }
  return Math.max(-40, h, rock);       // upstream computes stacks too but never uses them
}

/** A mirror: what it sees, drawn small, and the matrix that maps a world point onto it. */
const mirror = () => ({ rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
  mat: { value: new THREE.Matrix4() }, cam: new THREE.PerspectiveCamera() });
type Mirror = ReturnType<typeof mirror>;
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** The road takes Night Shift's wet surface (upstream L1214–1254): damp tarmac, standing water at the edges and in the dips,
 *  rings where the rain lands, and the sky and land held in the wet. Replaces the road's own rain rings. */
function wetRoad(mat: THREE.MeshStandardMaterial): Mirror {
  const wet = mirror();
  mat.roughnessMap = null; mat.envMapIntensity = 0.25;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uTexMat: wet.mat, uRefl: { value: wet.rt.texture } });
    s.vertexShader = 'varying vec3 vWp; varying vec4 vRc; uniform mat4 uTexMat;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp4 = modelMatrix * vec4(transformed, 1.); vWp = wp4.xyz; vRc = uTexMat * wp4;');
    s.fragmentShader = `varying vec3 vWp; varying vec4 vRc; uniform float uTime; uniform sampler2D uRefl;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    vec2 ripples(vec2 p, float t){
      vec2 acc = vec2(0.);
      for (int L = 0; L < 3; L++) { vec2 g = p * (1.5 + float(L) * 0.9) + float(L) * 7.3, i = floor(g), f = fract(g);
        float h1 = h21(i + float(L)), h2 = h21(i + 19.7), ph = fract(t * (1.1 + 0.6 * h2) + h1), rad = ph * 0.46;
        vec2 d = f - (0.3 + 0.4 * vec2(h1, h2)); float r = length(d);
        acc += d / max(r, 1e-3) * sin((r - rad) * 46.) * smoothstep(0.08, 0., abs(r - rad)) * (1. - ph) * (1. - ph); }
      return acc; }
  ` + s.fragmentShader.replace('#include <map_fragment>', `
      float wn = vn(vWp.xz * 0.075) * 0.55 + vn(vWp.xz * 0.21 + 3.1) * 0.3 + vn(vWp.xz * 0.8) * 0.15;
      wn += (abs(vMapUv.x - 0.5) - 0.27) * 0.3;                     // the crown sheds water: puddles lie along the edges and in the dips
      float wet = smoothstep(0.5, 0.6, wn);
      float damp = 0.55 + 0.45 * vn(vWp.xz * 0.9 + 11.);
      #include <map_fragment>
      diffuseColor.rgb *= mix(0.95, 0.45, wet) * (0.8 + 0.4 * vn(vWp.xz * 0.04 + 7.));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.34 * damp + 0.08, 0.03, wet);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, wet * 0.94));
      vec2 rp = ripples(vWp.xz, uTime) * wet * 0.3 * smoothstep(70., 12., length(vWp - cameraPosition));
      normal = normalize(normal + (viewMatrix * vec4(rp.x, 0., rp.y, 0.)).xyz);`)
      .replace('#include <opaque_fragment>', `
      vec3 Nw = normalize((vec4(normal, 0.) * viewMatrix).xyz), Vw = normalize(cameraPosition - vWp);
      float fr = 0.03 + 0.97 * pow(1. - max(dot(Nw, Vw), 0.), 5.);
      vec2 ruv = vRc.xy / vRc.w + Nw.xz * vec2(0.05, 0.11) * mix(0.22, 1., wet);
      float spread = mix(0.11, 0.006, wet);                         // damp tarmac smears the light into a streak; a puddle holds it sharp
      vec3 rc = vec3(0.); float tw = 0.;
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      for (int i = 0; i < 14; i++) { float k = (float(i) + jit) / 14. - 0.5, w = 1. - abs(k) * 1.6; rc += texture2D(uRefl, clamp(ruv + vec2(0., k * spread), 0.001, 0.999)).rgb * w; tw += w; }
      outgoingLight = outgoingLight * mix(1., 0.7, wet) + rc / tw * fr * mix(0.6, 1.7, wet);
      #include <opaque_fragment>`);
  };
  return wet;
}

/** The sea (upstream L1050–1113): deep offshore, turquoise over sand, surf in sets round every rock, swell from the sunset,
 *  and a true mirror of the sky and the lights, broken by the swell into a path of light. */
function buildSea(scene: THREE.Scene, ground: Terrain, sunFlat: THREE.Vector3) {
  const { H, NX, NZ, X0, Z0, X1, Z1 } = ground;
  const dep = new Uint8Array(NX * NZ * 4);
  for (let k = 0; k < NX * NZ; k++) { const v = Math.max(0, Math.min(255, Math.round((2 - H[k]!) / 40 * 255))); dep[k * 4] = dep[k * 4 + 1] = dep[k * 4 + 2] = v; dep[k * 4 + 3] = 255; }
  const dt = new THREE.DataTexture(dep, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType); dt.magFilter = dt.minFilter = THREE.LinearFilter; dt.needsUpdate = true;
  const [wc, wg] = canvas2d(256, 256);
  wg.fillStyle = 'rgb(128,128,255)'; wg.fillRect(0, 0, 256, 256);          // flat until the waves are drawn, after the first frame
  const WH = (x: number, y: number) => { let s = 0; for (const [fx, fy, a] of [[2, 5, 1], [5, 9, 0.5], [11, 17, 0.25], [23, 31, 0.12]] as const) s += a * Math.sin((x * fx + y * fy * 0.4) / 256 * 6.2832 + fx) * Math.cos((y * fy - x * fx * 0.3) / 256 * 6.2832 + fy); return s; };
  const waves = () => {
    const im = wg.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; im.data[i] = 128 + (WH(x + 1, y) - WH(x - 1, y)) * 150; im.data[i + 1] = 128 + (WH(x, y + 1) - WH(x, y - 1)) * 150; im.data[i + 2] = 235; im.data[i + 3] = 255; }
    wg.putImageData(im, 0, 0); wn.needsUpdate = true;
  };
  const wn = new THREE.CanvasTexture(wc); wn.wrapS = wn.wrapT = THREE.RepeatWrapping; wn.repeat.set(230, 230); wn.anisotropy = GL.maxAniso;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.27, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.3 });
  const wet = mirror();
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.time, uDepth: { value: dt }, uG0: { value: new THREE.Vector2(X0, Z0) }, uGS: { value: new THREE.Vector2(X1 - X0, Z1 - Z0) },
      uSwD: { value: new THREE.Vector2(sunFlat.x, sunFlat.z) }, uSeaMat: wet.mat, uSeaRefl: { value: wet.rt.texture } });
    sh.vertexShader = 'varying vec2 vSeaP; varying vec4 vSeaRc; uniform mat4 uSeaMat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 swp = modelMatrix * vec4(position, 1.); vSeaP = swp.xz; vSeaRc = uSeaMat * swp;');
    sh.fragmentShader = `uniform float uTime; uniform sampler2D uDepth, uSeaRefl; uniform vec2 uSwD, uG0, uGS; varying vec2 vSeaP; varying vec4 vSeaRc;
      float sh1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float sn1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh1(i), sh1(i + vec2(1, 0)), f.x), mix(sh1(i + vec2(0, 1)), sh1(i + vec2(1, 1)), f.x), f.y); }
      float foamAmt = 0., seaFar = 0., swPh = 0., swAmt = 0.;\n` + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 duv = (vSeaP - uG0) / uGS; float inb = step(0., duv.x) * step(duv.x, 1.) * step(0., duv.y) * step(duv.y, 1.);
      float dep = mix(42., texture2D(uDepth, duv).r * 40. - 2., inb);
      vec3 wcol = mix(vec3(0.07, 0.36, 0.36), vec3(0.025, 0.17, 0.22), smoothstep(0.6, 8., dep));
      wcol = mix(wcol, vec3(0.012, 0.06, 0.1), smoothstep(6., 30., dep));
      wcol = mix(vec3(0.5, 0.47, 0.34), wcol, smoothstep(-0.3, 1.8, dep));
      seaFar = smoothstep(80., 900., length(vViewPosition));
      float n = sn1(vSeaP * 0.045 + uTime * 0.02), lace = mix(sn1(vSeaP * 0.9 + vec2(uTime * 0.25, 0.)) * 0.6 + sn1(vSeaP * 2.7 - uTime * 0.2) * 0.4, 0.46, smoothstep(0.04, 0.55, seaFar));
      { float slow = (38. - min(dep, 38.)) * 0.16;
        swPh = dot(vSeaP, uSwD) * 0.072 + uTime * 0.55 + n * 3.2 - slow;
        float ph2 = dot(vSeaP, vec2(uSwD.x * 0.94 - uSwD.y * 0.34, uSwD.y * 0.94 + uSwD.x * 0.34)) * 0.118 + uTime * 0.72 + n * 5. - slow * 1.4;
        float crest = pow(0.5 + 0.5 * sin(swPh), 3.) * 0.7 + pow(0.5 + 0.5 * sin(ph2), 2.) * 0.3;
        swAmt = 1. - smoothstep(1400., 4200., length(vViewPosition));
        wcol *= 1. + (crest - 0.3) * 0.75 * swAmt; }
      float sets = 0.55 + 0.45 * sin(uTime * 0.13 + n * 5.);
      float roll = sin(dep * 0.9 + uTime * 1.1 + n * 7.);
      float surge = 3.4 + 3.2 * sets * (0.5 + 0.5 * sin(uTime * 0.6 + n * 9.));
      foamAmt = smoothstep(0.2, 0.9, roll) * smoothstep(9. + 7. * sets, 0.6, dep) * smoothstep(0.2, 0.55, lace) * (0.6 + 0.4 * sets) + smoothstep(surge, 0.1, dep) * (0.55 + 0.45 * lace);
      foamAmt += smoothstep(0.6, 0.74, sn1(vSeaP * 0.02 + uTime * 0.03) * 0.6 + lace * 0.5) * 0.75 * smoothstep(3., 12., dep) * (1. - smoothstep(0.08, 0.4, seaFar));
      foamAmt = clamp(foamAmt, 0., 1.);
      foamAmt *= 1. - 0.6 * seaFar;
      diffuseColor.rgb *= mix(wcol, vec3(0.95), foamAmt);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + 0.08 * seaFar, 0.95, foamAmt);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 a = vec2(0.8, 0.6), b = vec2(-0.3, 0.95), c = vec2(0.95, -0.25);
          float wob = sn1(vSeaP * 0.012) * 9. + sn1(vSeaP * 0.031 + 4.) * 5.;
          vec2 sw = a * cos(dot(vSeaP, a) * 0.085 + uTime * 0.5 + wob) * 0.5 + b * cos(dot(vSeaP, b) * 0.16 + uTime * 0.7 + 1.3 - wob * 0.7) * 0.32 + c * cos(dot(vSeaP, c) * 0.29 + uTime * 0.9 + 4. + wob * 1.3) * 0.2;
          normal = normalize(mix(normal, nonPerturbedNormal, 0.88 * smoothstep(0.02, 0.45, seaFar)) + (viewMatrix * vec4(sw.x, 0., sw.y, 0.)).xyz * 0.06 * (1. - smoothstep(900., 3200., length(vViewPosition))) + (viewMatrix * vec4(uSwD.x, 0., uSwD.y, 0.)).xyz * cos(swPh) * 0.07 * swAmt); }`)
      .replace('#include <opaque_fragment>', `
        { vec3 Nw = normalize((vec4(normal, 0.) * viewMatrix).xyz), Vw = normalize(cameraPosition - vec3(vSeaP.x, 0., vSeaP.y));
          float fr = min(0.03 + 0.97 * pow(1. - max(dot(Nw, Vw), 0.), 5.), 0.7);
          vec2 ruv = vSeaRc.xy / vSeaRc.w + Nw.xz * vec2(0.07, 0.3);
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), spr = mix(0.05, 0.14, seaFar);
          vec3 rc = vec3(0.); float tw = 0.;
          for (int i = 0; i < 10; i++) { float k = (float(i) + jit) / 10. - 0.5, w = 1. - abs(k) * 1.5; rc += texture2D(uSeaRefl, clamp(ruv + vec2(0., k * spr), 0.001, 0.999)).rgb * w; tw += w; }
          outgoingLight = outgoingLight * (1. - 0.55 * fr) + rc / tw * fr * (1. - foamAmt) * 0.8 * (0.72 + 0.56 * sn1(vSeaP * vec2(0.05, 0.3) + uTime * 0.25)); }
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `
        { float dS = length(vViewPosition); vec2 huv = vSeaRc.xy / vSeaRc.w; vec3 hz = vec3(0.);      // far water takes the sky just above it, so the horizon is soft
          for (int i = 0; i < 6; i++) hz += texture2D(uSeaRefl, clamp(huv + vec2((float(i) - 2.5) * 0.012, 0.006 + float(i) * 0.004), 0.001, 0.999)).rgb;
          hz *= 0.86 / 6.;
          float fogF = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, hz, smoothstep(400., 2400., dS)), fogF);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, 0.8 * smoothstep(2200., 9000., dS)); }`);
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000).rotateX(-Math.PI / 2), mat);
  scene.add(sea);
  return { sea, normals: wn, wet, waves };
}

interface Parts {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; road: Road; ground: Terrain & { mesh: THREE.Mesh };
  roadMat: THREE.MeshStandardMaterial; sky: SkyParts; dome: THREE.Object3D;
  storm: { uFlash: { value: number }; uStars: { value: number } }; lensU: { uSpeed: { value: number }; uBleach: { value: number } };
  /** pose of the road where you are: p on the road, t ahead, r to the right */ pose: { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3 };
  /** ?calm: lightning only when asked */ calm: boolean;
  thunder: (delay: number, loud: number) => void;
}

/** Everything else on the coast (upstream L3328–3393). step() runs each frame just before the picture is drawn. */
export function build({ renderer, scene, camera, road, ground, roadMat, sky: S, dome, storm, lensU, pose, calm, thunder }: Parts) {
  const { hazeLum } = S, meshH = ground.meshH;
  S.sun.castShadow = false;                             // no sun in the storm: no shadow pass, which pays for much of the mirrors
  const roadWet = wetRoad(roadMat);
  const { sea, normals, wet: seaWet, waves } = buildSea(scene, ground, S.sunFlat);
  const glow = (() => { const [c, g] = canvas2d(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.08, 'rgba(255,255,255,.5)'); r.addColorStop(0.3, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const K = hazeLum * 14, dark = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.5 });
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uK: { value: hazeLum } },
    vertexShader: 'varying vec3 vN, vV; varying float vT; void main(){ vT = position.x; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uK; varying vec3 vN, vV; varying float vT; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 2.5) * exp(-vT * 4.) * smoothstep(0., 0.02, vT) * smoothstep(40., 260., length(vV)); gl_FragColor = vec4(vec3(1., 0.94, 0.8) * a * uK * 1.1, 1.); }' });
  const beamGeo = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2);
  const houses = LIGHTS.map((L, i) => {
    const y0 = meshH(L.x, L.z) - 1, G = new THREE.Group();
    const [c, g] = canvas2d(64, 256); g.fillStyle = '#e4e1d8'; g.fillRect(0, 0, 64, 256);
    if (i) { g.fillStyle = '#8a1d16'; g.fillRect(0, 60, 64, 50); g.fillRect(0, 160, 64, 50); }
    g.fillStyle = '#12161c'; for (const y of [36, 128, 226]) g.fillRect(28, y, 7, 13);
    const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; G.add(m); };
    add(new THREE.CylinderGeometry(2.3, 3.6, 28, 24), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6 }), 14); add(new THREE.CylinderGeometry(3.3, 3.3, 0.4, 24), dark, 28.2);
    add(new THREE.CylinderGeometry(1.7, 1.7, 2.8, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(K, K * 0.92, K * 0.7), fog: false }), 29.8); add(new THREE.ConeGeometry(2.1, 1.9, 16), dark, 32.2);
    const beam = new THREE.Group();
    for (const dir of [1, -1]) { const m = new THREE.Mesh(beamGeo, beamMat); m.scale.set(dir * 800, 13, 13); m.frustumCulled = false; beam.add(m); }
    beam.position.y = 29.8; beam.rotation.z = -0.008; G.add(beam);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(K, K * 0.92, K * 0.72), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    sp.position.y = 29.8; G.add(sp);
    G.position.set(L.x, y0, L.z); scene.add(G);
    return { G, beam, sp, p: new THREE.Vector3(L.x, y0 + 29.8, L.z), w: i ? 0.42 : -0.55 };
  });
  // a few ships a long way out, riding the weather
  const ships = Array.from({ length: 7 }, (_, i) => {
    const a = i * 0.9 + 0.3, r = 2300 + 700 * rnd(), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(K * 0.5, K * 0.42, K * 0.3), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    sp.position.set(Math.cos(a) * r, 9, Math.sin(a) * r); sp.scale.setScalar(26); scene.add(sp); return sp;
  });
  // spray: where the swell meets a cliff it goes up white, hangs, and falls back
  const sprayTex = (() => { const [c, g] = canvas2d(128, 128); for (let i = 0; i < 46; i++) { const x = 64 + (rnd() - 0.5) * 70, y = 70 + (rnd() - 0.5) * 80, r = 10 + rnd() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.1 + rnd() * 0.16})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const sprays: { sp: THREE.Sprite; ph: number; per: number; big: number }[] = [], built = { lighthouses: houses.length, ships: ships.length, sprays: 0 };
  const sprayUp = () => { for (let k = 0; k < 150; k++) {
    const a = k / 150 * Math.PI * 2 + rnd() * 0.03; let r0 = 0;
    for (let r = coastR(a); r < coastR(a) + 260; r += 3) if (meshH(Math.cos(a) * r, Math.sin(a) * r) < 0.4) { r0 = r; break; }
    if (!r0 || meshH(Math.cos(a) * (r0 - 14), Math.sin(a) * (r0 - 14)) < 9) continue;                    // only where rock stands up out of the water
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, color: new THREE.Color(hazeLum * 0.62, hazeLum * 0.6, hazeLum * 0.66), transparent: true, depthWrite: false, opacity: 0 }));
    sp.center.set(0.5, 0.12); sp.position.set(Math.cos(a) * (r0 + 1), 0.5, Math.sin(a) * (r0 + 1)); scene.add(sp);
    sprays.push({ sp, ph: rnd() * 40, per: 6.5 + rnd() * 5, big: 0.6 + rnd() * 0.8 });
  } built.sprays = sprays.length; };      // after the first frame: the search down every cliff is the slowest part
  // white posts with a black band along the seaward edge: they pick up the bike's light and count off the drop
  {
    const idx: number[] = []; for (let i = 0; i < road.n; i += 7) idx.push(i);
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.6 }), idx.length);
    const b = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), new THREE.MeshStandardMaterial({ color: 0x111111 }), idx.length), M = new THREE.Matrix4();
    idx.forEach((i, k) => { const P = road.P[i]!, R = road.R[i]!, x = P.x - R.x * 4.6, z = P.z - R.z * 4.6, y = meshH(x, z); m.setMatrixAt(k, M.makeTranslation(x, y + 0.36, z)); b.setMatrixAt(k, M.makeTranslation(x, y + 0.6, z)); });
    scene.add(m, b);
  }
  const head = new THREE.SpotLight(0xe6ecff, 330, 55, 0.4, 0.9, 1.5); scene.add(head, head.target);
  // what the mirrors hold: the sky, the land, the sea, the lighthouses and the ships (not the rain, the grass or the bike); the lights too, or the mirrors would be lit differently
  for (const o of [dome, ground.mesh, sea, ...houses.map(h => h.G), ...ships, S.sun, S.hemi, head]) o.traverse(c => c.layers.enable(2));
  roadWet.cam.layers.set(2); seaWet.cam.layers.set(2);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = newStorm(U.time.value, Math.random()), gov = newGovernor();
  let asked = false, last = performance.now(), size = -1, frameNo = 0;
  const tv = new THREE.Vector3(), mn = new THREE.Vector3(), mp = new THREE.Vector3(), mt = new THREE.Vector3(), mu = new THREE.Vector3(), fw = new THREE.Vector3(), dp = new THREE.Vector3();
  const refl = (v: THREE.Vector3, pt: boolean) => { const d = pt ? tv.copy(v).sub(pose.p).dot(mn) : v.dot(mn); return v.addScaledVector(mn, -2 * d); };
  const sizeMirrors = (scale: number) => {
    const pr = renderer.getPixelRatio(), w = Math.max(4, Math.round(innerWidth * pr * scale)), h = Math.max(4, Math.round(innerHeight * pr * scale));
    roadWet.rt.setSize(w, h); seaWet.rt.setSize(w, h);
  };
  addEventListener('resize', () => sizeMirrors(LEVELS[gov.level]!.scale));
  const draw = (m: Mirror, at: THREE.Vector3) => {
    m.mat.value.multiplyMatrices(BIAS, m.cam.projectionMatrix).multiply(m.cam.matrixWorldInverse);
    dp.copy(dome.position); dome.position.copy(at); dome.updateMatrixWorld(); storm.uStars.value = 0;      // no stars in the wet: points that faint would not survive it
    renderer.setRenderTarget(m.rt); renderer.render(scene, m.cam); renderer.setRenderTarget(null);
    storm.uStars.value = 1; dome.position.copy(dp); dome.updateMatrixWorld();
  };

  function step(): void {
    const now = U.time.value, t = performance.now(), level = govern(gov, (t - last) / 1000); last = t; frameNo++;
    if (frameNo === 2) { sprayUp(); waves(); }
    if (level !== size) { size = level; sizeMirrors(LEVELS[level]!.scale); }
    lensU.uSpeed.value *= 0.3;                       // easy on the speed streaks: they drag the road's reflections into lines
    head.position.copy(camera.position).addScaledVector(pose.t, 1.0); head.position.y -= 0.45;      // the lamp on the bars lights the lane you ride
    head.target.position.copy(camera.position).addScaledVector(pose.t, 12); head.target.position.y -= 1.6; head.target.updateMatrixWorld();
    for (const h of houses) {
      h.beam.rotation.y = now * h.w; tv.copy(camera.position).sub(h.p); const d = tv.length(); tv.normalize();
      const a = h.beam.rotation.y, hit = Math.pow(Math.abs(tv.x * Math.cos(a) - tv.z * Math.sin(a)), 400);
      h.sp.scale.setScalar(10 + d * 0.035 + hit * (40 + d * 0.16)); h.sp.material.opacity = 0.5 + 0.5 * hit;       // the lamp flares as the beam comes round to you
    }
    for (const q of sprays) {
      const u = ((now + q.ph) / q.per) % 1, up = Math.min(1, u * 3.2), h = (9 + 15 * q.big) * (1 - (1 - up) * (1 - up)) * (1 - 0.45 * Math.max(0, u - 0.4));
      q.sp.scale.set((7 + 9 * q.big) * (0.5 + u * 1.3), Math.max(0.5, h * 1.25), 1); q.sp.material.opacity = Math.sin(Math.PI * Math.min(1, u * 1.6)) * (u < 0.62 ? 0.85 : 0);
    }
    for (let i = 0; i < ships.length; i++) ships[i]!.material.opacity = 0.55 + 0.35 * Math.sin(now * 0.7 + i * 2.1);
    if (strike(sky, now, Math.random(), asked, calm)) thunder(1 + Math.random() * 4, 0.3 + Math.random() * 0.3);
    asked = false;
    const fl = flashAt(now - sky.t0, reduced.matches);
    storm.uFlash.value = fl; lensU.uBleach.value = fl * 1.3;
    normals.offset.set(now * 0.009, now * 0.016);                // the swell moves
    camera.getWorldDirection(fw);
    const alt = LEVELS[level]!.alternate, odd = frameNo % 2 === 1;
    if (!alt || odd) {      // the road's mirror: the view from the far side of the road's own surface, tilted with the hill
      const mc = roadWet.cam; mn.crossVectors(pose.r, pose.t).normalize(); if (mn.y < 0) mn.negate();
      mc.fov = camera.fov; mc.aspect = camera.aspect; mc.near = 0.3; mc.far = 9000; mc.updateProjectionMatrix();
      refl(mp.copy(camera.position), true); refl(mt.copy(camera.position).add(fw), true); refl(mu.set(0, 1, 0).applyQuaternion(camera.quaternion), false);
      mc.position.copy(mp); mc.up.copy(mu); mc.lookAt(mt); mc.updateMatrixWorld();
      draw(roadWet, mp);
    }
    if (!alt || !odd) {     // the sea's: the same view from as far below the water as you are above it
      const mc = seaWet.cam, cp = camera.position;
      mc.fov = camera.fov; mc.aspect = camera.aspect; mc.near = 1; mc.far = 9000; mc.updateProjectionMatrix();
      mc.position.set(cp.x, -cp.y, cp.z); mu.set(0, 1, 0).applyQuaternion(camera.quaternion); mc.up.set(mu.x, -mu.y, mu.z); mc.lookAt(mt.set(cp.x + fw.x, -(cp.y + fw.y), cp.z + fw.z)); mc.updateMatrixWorld();
      sea.visible = false; draw(seaWet, mc.position); sea.visible = true;
    }
    if (fl > 0.002) { S.hemi.intensity += fl * 3.5; const k = fl * hazeLum; S.fog.color.setRGB(S.fog.color.r + k * 0.5, S.fog.color.g + k * 0.55, S.fog.color.b + k * 0.75); }
  }
  return { step, flash: () => { asked = true; }, built, mirrorLevel: () => gov.level };
}
