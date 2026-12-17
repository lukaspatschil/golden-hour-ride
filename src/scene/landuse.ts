import * as THREE from 'three';
import { hook } from './util';
import { LANDUSE } from '../course/format';
import type { RealCourse } from './real-course';
import type { Terrain } from './terrain';

const STRAW = 'vec3(1.45, 1.18, 0.6)', EARTH = 'vec3(1.02, 0.765, 0.527)', GREEN = 'vec3(0.82, 1.08, 0.55)';      // a field's straw and bare earth over its grey, green crop over the meadow (Phase 2's, ground.png's too)

/** Painted under the meadow, vineyard and wood: on fields their crop, stubble or bare earth as the orthophoto shows each
 *  field, in villages and allotments mown lawn (docs/designs/wienerwald-realism.md Phase 2). Edges waver as the
 *  vineyards' do, and fade out by the road, so neither a field's edge nor a village's lawn steps or crosses the tarmac. */
export function paint(terrain: Terrain, real: RealCourse) {
  const { x0, z0, cell, nx, nz, landuse } = real;
  if (!landuse) return;
  const tex = new THREE.DataTexture(landuse, nx, nz, THREE.RedFormat, THREE.UnsignedByteType); tex.needsUpdate = true;
  hook(terrain.mat, '|landuse', s => {
    s.uniforms['uUse'] = { value: tex };
    s.fragmentShader = 'uniform sampler2D uUse;\n' + s.fragmentShader.replace('vec3 r1 = texture2D(uRock', `
    {
      vec2 wp = vMapUv * 4.;
      vec2 wj = wp + vec2(sin(wp.y * 0.13 + sin(wp.x * 0.05) * 2.), sin(wp.x * 0.13 + sin(wp.y * 0.05) * 2.)) * 3.;     // the vineyards' waver
      ivec2 ci = clamp(ivec2(floor((wj - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / ${cell.toFixed(1)} + 0.5)), ivec2(0), ivec2(${nx - 1}, ${nz - 1}));
      float code = floor(texelFetch(uUse, ci, 0).r * 255. + 0.5), cls = mod(code, 8.), tone = mod(floor(code / 32.), 4.);
      float on = smoothstep(5., 9., abs(vRoad)) * (1. - vWood), l = dot(gc, vec3(0.333));
      // Near the bike the blades shade their roots. Soften the pale patches between the verge and meadow
      // without extending the tufts onto the road, lawns, or tilled ground.
      if (cls == ${LANDUSE.meadow}. || cls == ${LANDUSE.none}.) {
        float verge = smoothstep(4., 6., abs(vRoad)) * (1. - smoothstep(9., 16., abs(vRoad)));
        gc *= 1. - 0.32 * verge * (1. - vWood) * (1. - smoothstep(25., 65., length(vViewPosition)));
      }
      if (cls == ${LANDUSE.farmland}.) {
        vec3 field = tone > 1.5 ? vec3(l) * ${EARTH} : tone > 0.5 ? vec3(l) * ${STRAW} : gc * ${GREEN};
        float drill = 0.94 + 0.06 * sin(dot(wp, vec2(0.6, 0.8)) * 6.283 / 0.25);      // drill lines a quarter metre apart, only up close
        gc = mix(gc, field * mix(drill, 1., smoothstep(10., 40., length(vViewPosition))), on);
      } else if (cls == ${LANDUSE.residential}. || cls == ${LANDUSE.allotments}.) {
        gc = mix(gc, gc * vec3(0.88, 1.06, 0.78), on);      // mown lawn: greener, none of the meadow's dry drift
      }
    }
    vec3 r1 = texture2D(uRock`);
  });
}

/** Phase 3: the ground near the road classed from the orthophoto (ground.png, tools/ground.py): straw or stubble (red),
 *  bare earth (green), else green ground; over the landuse paint. Straw, earth and green ground take Phase 2's
 *  field colours (green crop over the game's meadow), all at the brightness the game and its paint give (lit for golden hour). Not on woods,
 *  vine rows (alpha 0 there), the tarmac or the verge's first metres. Uploaded here, before the first frame. */
export function ground(terrain: Terrain, real: RealCourse, gl: THREE.WebGLRenderer) {
  const { x0, z0, cell, nx, nz, ground: img } = real;
  if (!img) return;
  const tex = new THREE.Texture(img); tex.premultiplyAlpha = false; tex.flipY = false; tex.needsUpdate = true;      // classes, not colours: no sRGB decode
  const step = (nx - 1) * cell / (img.width - 1);
  if (Math.abs((nz - 1) * cell / (img.height - 1) - step) > 1e-6) throw new Error(`ground.png is ${img.width} x ${img.height}, not the grid's shape`);
  gl.initTexture(tex);
  hook(terrain.mat, '|ground', s => {
    s.uniforms['uGround'] = { value: tex };
    const lean = 'gc = mix(gc, vec3(gc.g * 0.6, gc.g * 1.05, gc.g * 0.35), 0.4);';      // terrain.ts: the meadow, before the landuse paint
    if (!s.fragmentShader.includes(lean)) throw new Error('ground: the terrain shader has changed');
    s.fragmentShader = 'uniform sampler2D uGround;\n' + s.fragmentShader.replace(lean, lean + ' vec3 gc0 = gc;').replace('vec3 r1 = texture2D(uRock', `
    {
      vec4 o = texture2D(uGround, ((vMapUv * 4. - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / ${step.toFixed(3)} + 0.5) / vec2(${img.width}., ${img.height}.));
      float w = o.a * smoothstep(5., 9., abs(vRoad)) * (1. - vWood), g0 = dot(gc0, vec3(0.333));
      vec3 t = mix(mix(gc0 * ${GREEN}, vec3(g0) * ${STRAW}, o.r), vec3(g0) * ${EARTH}, o.g);      // the photo's class wins over the landuse paint's hue; green ground as Phase 2's green crop, not the bare texture's khaki
      gc = mix(gc, t * dot(gc, vec3(0.333)) / max(dot(t, vec3(0.333)), 1e-4), w);      // at the brightness the game and its paint give
    }
    vec3 r1 = texture2D(uRock`);
  });
}
