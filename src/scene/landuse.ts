import * as THREE from 'three';
import { hook } from './util';
import { LANDUSE } from '../course/format';
import type { RealCourse } from './real-course';
import type { Terrain } from './terrain';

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
      if (cls == ${LANDUSE.farmland}.) {
        vec3 field = tone > 1.5 ? vec3(l) * vec3(1.2, 0.9, 0.62) * 0.85 : tone > 0.5 ? vec3(l) * vec3(1.45, 1.18, 0.6) : gc * vec3(0.82, 1.08, 0.55);
        float drill = 0.94 + 0.06 * sin(dot(wp, vec2(0.6, 0.8)) * 6.283 / 0.25);      // drill lines a quarter metre apart, only up close
        gc = mix(gc, field * mix(drill, 1., smoothstep(10., 40., length(vViewPosition))), on);
      } else if (cls == ${LANDUSE.residential}. || cls == ${LANDUSE.allotments}.) {
        gc = mix(gc, gc * vec3(0.88, 1.06, 0.78), on);      // mown lawn: greener, none of the meadow's dry drift
      }
    }
    vec3 r1 = texture2D(uRock`);
  });
}
