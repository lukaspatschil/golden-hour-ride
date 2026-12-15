import * as THREE from 'three';
import { rnd, fbm, smooth, U } from './util';
import type { Road } from './road';
import type { Terrain } from './terrain';
import type { Stamp } from './sheep';

/** The meadow: a field of grass that travels with the rider and reads the terrain's height from a texture. */
export function build(scene: THREE.Scene, road: Road, terrain: Terrain, grass: { tuftGeo: THREE.BufferGeometry; map: THREE.Texture | null }, stamps: Stamp[], xmas: boolean, mown?: (x: number, z: number) => boolean, wood?: (x: number, z: number) => boolean) {
  const { H, tPos, tMix: mix, tRoad, X0, Z0, TC, NX, NZ } = terrain;
  const data = new Float32Array(NX * NZ * 4);
  if (TC * Math.SQRT2 + 1 >= 30) throw new Error(`meadow: ${TC} m cells: a cell over the tarmac would reach past the shader's 30 m signed-distance switch`);      // the diagonal, plus half the route points' 2 m spacing
  for (let k = 0; k < NX * NZ; k++) {             // per terrain vertex: height, distance to road, rock/snow, dryness
    const x = tPos[k * 3]!, z = tPos[k * 3 + 2]!, n = tRoad ? null : road.nearRoad(x, z), rd = tRoad ? tRoad[k]! : n ? (n.side < 0 ? -n.d : n.d) : 100;      // signed; a real course's terrain has it already
    data.set([H[k]!, Math.min(Math.max(rd, -100), 100), Math.max(mix[k * 2]!, mix[k * 2 + 1]!, mown?.(x, z) || wood?.(x, z) ? 1 : 0), smooth(0.3, 0.7, fbm(x / 45, z / 45, 3))], k * 4);   // none between vine rows: the ground there is mown or tilled
  }
  for (const s of stamps) {            // grazed pasture and stubble: shorter grass, or none
    const i0 = Math.round((s.x - X0) / TC), j0 = Math.round((s.z - Z0) / TC), n = Math.ceil(s.r / TC);
    for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) {
      if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      const k = j * NX + i; data[k * 4 + 2] = Math.max(data[k * 4 + 2]!, s.amt * smooth(s.r, s.r * 0.55, Math.hypot(tPos[k * 3]! - s.x, tPos[k * 3 + 2]! - s.z)));
    }
  }
  const field = new THREE.DataTexture(data, NX, NZ, THREE.RGBAFormat, THREE.FloatType); field.needsUpdate = true;
  const S = 260, COUNT = 260000, inst = new Float32Array(COUNT * 4), tall = new Float32Array(COUNT), tint = new Float32Array(COUNT * 3), col = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    inst.set([rnd() * S, rnd() * S, rnd() * 6.283, 0.6 + rnd() * 0.6], i * 4);
    tall[i] = 0.3 + rnd() * 0.6;
    col.setHSL(0.17 + rnd() * 0.09, 0.25 + rnd() * 0.25, 0.45 + rnd() * 0.25); tint.set([col.r, col.g, col.b], i * 3);
  }
  const geo = new THREE.InstancedBufferGeometry(), tuft = grass.tuftGeo;
  geo.index = tuft.index;
  for (const a of ['position', 'normal', 'uv']) geo.setAttribute(a, tuft.attributes[a]!);
  geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
  geo.setAttribute('aTall', new THREE.InstancedBufferAttribute(tall, 1));
  geo.setAttribute('color', new THREE.InstancedBufferAttribute(tint, 3));
  geo.instanceCount = COUNT;
  const mat = new THREE.MeshStandardMaterial({ map: grass.map, alphaTest: 0.45, roughness: 1, vertexColors: true });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uField: { value: field }, uMeadowC: U.meadow });
    s.vertexShader = 'uniform float uTime; uniform vec2 uMeadowC; uniform sampler2D uField; attribute vec4 aInst; attribute float aTall;\n' + s.vertexShader
      .replace('#include <color_vertex>', `
      vec2 wxz = mod(aInst.xy - uMeadowC, ${S.toFixed(1)}) - ${(S / 2).toFixed(1)} + uMeadowC;   // wrap around a point ahead of the rider
      vec2 gf = (wxz - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${TC.toFixed(4)};      // the coast's 6.667 m cells: one decimal put the meadow 10 m off by km 0.4
      ivec2 gi = clamp(ivec2(floor(gf)), ivec2(0), ivec2(${NX - 2}, ${NZ - 2}));
      vec2 gu = clamp(gf - vec2(gi), 0., 1.);
      vec4 fa = texelFetch(uField, gi, 0), fb = texelFetch(uField, gi + ivec2(0, 1), 0), fc = texelFetch(uField, gi + ivec2(1, 1), 0), fd = texelFetch(uField, gi + ivec2(1, 0), 0);
      vec4 fl = gu.x + gu.y <= 1. ? fa + (fd - fa) * gu.x + (fb - fa) * gu.y : fc + (fb - fc) * (1. - gu.x) + (fd - fc) * (1. - gu.y);
      vec4 ay = abs(vec4(fa.y, fb.y, fc.y, fd.y));
      float rd = max(max(ay.x, ay.y), max(ay.z, ay.w)) < 30. ? abs(fl.y)      // a triangle over the road: the signed distance interpolates through 0 there, so the meadow can start close to the verge
               : gu.x + gu.y <= 1. ? ay.x + (ay.w - ay.x) * gu.x + (ay.y - ay.x) * gu.y : ay.z + (ay.y - ay.z) * (1. - gu.x) + (ay.w - ay.z) * (1. - gu.y);      // further out, unsigned: no false 0 where the side flips between two roads or at the lookup's edge
      #include <color_vertex>
      vColor.rgb *= mix(vec3(0.8, 0.95, 0.7), vec3(1.3, 1.15, 0.75), fl.w${mown ? ' * 0.3' : ''}) * ${mown ? 'mix(1.7, 1.3, uv.y)' : '1.15'};                 // same green-to-dry tint as the ground beneath (wine country's: a third of it, as the terrain)`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      objectNormal = normalize(vec3(fa.x - fd.x, ${TC.toFixed(1)}, fa.x - fb.x));                  // take the hillside's light, not a flat field's`)
      .replace('#include <begin_vertex>', `
      vec2 dc = abs(wxz - uMeadowC);
      float keep = (1. - smoothstep(${(S * 0.36).toFixed(1)}, ${(S * 0.48).toFixed(1)}, max(dc.x, dc.y)))
                 * smoothstep(6.5, 9.5, rd) * (1. - ${mown ? 'smoothstep(0.32, 0.5, fl.z + smoothstep(0., 0.15, fl.z) * (sin(wxz.x * 0.21 + wxz.y * 0.13) + sin(wxz.y * 0.19 - wxz.x * 0.11)) * 0.03)' : 'smoothstep(0.15, 0.5, fl.z)'});        // thin out far away, off the road, off the rock (by the vines: short of the cell's edge, where their wavering paint may begin, on a ragged line)
      float cs = cos(aInst.z), sn = sin(aInst.z);
      vec3 loc = vec3(position.x * aInst.w, position.y * aTall, position.z * aInst.w);
      loc.xz = vec2(cs * loc.x - sn * loc.z, sn * loc.x + cs * loc.z);
      float wv = sin(uTime * 1.7 + wxz.x * 0.35 + wxz.y * 0.27) * 0.16 + sin(uTime * 3.3 + wxz.x * 1.3) * 0.05;
      loc.x += wv * uv.y; loc.z += wv * 0.6 * uv.y;
      vec3 transformed = vec3(wxz.x, fl.x - 0.03, wxz.y) + loc * keep;`);
  };
  const meadow = new THREE.Mesh(geo, mat);
  meadow.frustumCulled = false; meadow.receiveShadow = true; meadow.visible = !xmas; scene.add(meadow);
  return mat;
}
