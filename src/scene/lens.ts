import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { smooth, U, pxPerMetre } from './util';

/** Bloom, light shafts from the sun, and the lens: speed streaks, raindrops, vignette, grain, and the painted look. */
export function build(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, hazeLum: number, coast = false) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.6, 3.5);
  composer.addPass(bloom);
  const raysInit = { tDiffuse: { value: null }, uSunUv: { value: new THREE.Vector2(0.5, 0.5) }, uAmt: { value: 0 }, uThr: { value: hazeLum * 2.0 } };
  const rays = new ShaderPass({      // light shafts: smear the bright sky outward from the sun
    uniforms: raysInit,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uSunUv; uniform float uAmt, uThr; varying vec2 vUv;
    void main(){
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      vec2 d = uSunUv - vUv;
      float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 acc = vec3(0.); float w = 1., tot = 0.;
      for (int i = 0; i < 36; i++) {
        vec2 uv = vUv + d * ((float(i) + j) / 36.) * 0.92;
        float inb = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        vec3 c = texture2D(tDiffuse, uv).rgb;
        acc += c * smoothstep(uThr, uThr * 2.5, dot(c, vec3(0.3, 0.6, 0.1))) * w * inb;
        tot += w; w *= 0.965;
      }
      gl_FragColor = vec4(base + acc / tot * uAmt, 1.);
    }`,
  });
  composer.addPass(rays);
  const raysU = rays.uniforms as typeof raysInit;        // ShaderPass works on its own copy of the uniforms
  composer.addPass(new OutputPass());
  const lensInit = { tDiffuse: { value: null }, uTime: { value: 0 }, uSpeed: { value: 0 }, uRain: { value: 0 }, uPaint: { value: 0 }, uAspect: { value: innerWidth / innerHeight }, uBleach: { value: 0 } };
  const lens = new ShaderPass({
    uniforms: lensInit,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uSpeed, uRain, uPaint, uAspect${coast ? ', uBleach' : ''}; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 drops(vec2 uv, float t){            // water on the lens: each drop lands, sits, slides a little and dries
      vec2 off = vec2(0.); float m = 0.;
      for (int L = 0; L < 2; L++) {
        vec2 g = vec2(9. * uAspect, 9.) * (1. + float(L) * 0.7);
        vec2 p = uv * g + float(L) * 17.3, i = floor(p), f = fract(p) - 0.5;
        float h1 = h(i), h2 = h(i + 31.7);
        float life = fract(t * (0.08 + h2 * 0.1) + h1 * 9.);
        float on = step(0.6, h1) * smoothstep(0., 0.04, life) * (1. - smoothstep(0.6, 1., life));
        vec2 d = f - (vec2(h1, h2) - 0.5) * 0.5 + vec2(0., life * 0.14 * h2);
        float R = 0.08 + h2 * 0.1, k = smoothstep(R, R * 0.55, length(d)) * on;
        off -= d * k * 0.9 / g; m += k;
      }
      return vec3(off, m);
    }
${coast ? HITS : ''}
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    vec3 painted(vec2 uv){                   // rebuild the picture from overlapping dabs of paint
      float ang = floor(vn(uv * vec2(uAspect, 1.) * 2.3) * 5.) * 0.63 + 0.3, ca = cos(ang), sa = sin(ang);     // brush direction changes from patch to patch
      vec2 size = vec2(0.015, 0.0052);
      vec2 p = vec2(ca * uv.x * uAspect + sa * uv.y, -sa * uv.x * uAspect + ca * uv.y) / size;
      float row = floor(p.y); p.x += 0.5 * mod(row, 2.);
      vec2 id = floor(p), jit = (vec2(h(id), h(id + 7.3)) - 0.5) * 0.4, f = fract(p) - 0.5 - jit;
      vec2 c = id + 0.5 + jit; c.x -= 0.5 * mod(row, 2.); c *= size;
      vec3 col = texture2D(tDiffuse, vec2((ca * c.x - sa * c.y) / uAspect, sa * c.x + ca * c.y)).rgb * (0.88 + 0.24 * h(id + 3.1));
      col = mix(col, texture2D(tDiffuse, uv).rgb, 0.3);                         // keep some of the true picture so shapes stay readable
      col *= 1. - 0.22 * smoothstep(0.28, 0.55, length(f));                    // each dab is darker at its edge
      float l = dot(col, vec3(0.3, 0.6, 0.1));
      col = mix(vec3(l), col, 1.4);                                             // richer colour
      return mix(col * vec3(0.82, 0.9, 1.25), col * vec3(1.12, 1.04, 0.86), smoothstep(0.1, 0.6, l));   // blue shadows, warm lights
    }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 dir = c * r2 * (0.02 + 0.2 * uSpeed);            // edges streak with speed
      vec3 dr = uRain > 0.01 ? drops(vUv, uTime) * uRain : vec3(0.);${coast ? '\n      dr += hits(vUv, uTime) * vec3(1., 1., 1.6);' : ''}
      vec2 uv0 = vUv + dr.xy;
      vec3 col = vec3(0.);
      for (int i = 0; i < 8; i++) col += texture2D(tDiffuse, uv0 - dir * (float(i) / 7.)).rgb;
      col = col / 8. + dr.z * 0.012;
      if (uPaint > 0.01) col = mix(col, painted(uv0), uPaint);
${coast ? '      if (uBleach > 0.001) col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(0.9, 0.95, 1.1), min(0.85, uBleach));      // lightning takes the colour out of everything\n' : ''}      col *= 1. - smoothstep(0.12, 0.62, r2) * 0.55;        // vignette
      col += (h(vUv * 917. + fract(uTime) * 31.) - 0.5) * 0.035;   // grain
      gl_FragColor = vec4(col, 1.);
    }`,
  });
  composer.addPass(lens);
  const lensU = lens.uniforms as typeof lensInit;
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    lensU.uAspect.value = innerWidth / innerHeight;
    U.px.value = pxPerMetre();
  });

  const sunNdc = new THREE.Vector3(), fwd = new THREE.Vector3();
  /** Aim the light shafts at the sun and set the lens for this frame, before it is drawn. */
  function aim(sunDir: THREE.Vector3, w: { rays: number; rain: number; paint: number }, v: number) {
    sunNdc.copy(camera.position).addScaledVector(sunDir, 1000).project(camera);
    raysU.uSunUv.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    raysU.uAmt.value = 0.25 * w.rays * smooth(0.1, 0.6, camera.getWorldDirection(fwd).dot(sunDir));
    lensU.uSpeed.value = Math.min(1, v / 22);
    lensU.uTime.value = U.time.value; lensU.uRain.value = w.rain; lensU.uPaint.value = w.paint;
  }
  /** What the lens was last set to, for checking that frames move it. */
  const read = () => ({ time: lensU.uTime.value, speed: lensU.uSpeed.value, sunUv: raysU.uSunUv.value.toArray(), bleach: lensU.uBleach.value });
  return { composer, aim, read, lensU };
}

// Rain striking the lens on the coast (upstream 4ca39d8 L2875–2892, MIT): a drop lands with a small burst, beads, hangs, then runs down the glass.
const HITS = `
    vec3 hits(vec2 uv, float t){
      vec2 off = vec2(0.); float m = 0.;
      for (int L = 0; L < 2; L++) {
        vec2 g = vec2(5. * uAspect, 3.) * (1. + float(L) * 0.7), sq = vec2(1., g.x / (g.y * uAspect));
        vec2 p = uv * g + float(L) * 11.7, i = floor(p), f = fract(p) - 0.5;
        float h1 = h(i + 5.1), h2 = h(i + 71.3), on = step(0.38, h1);
        float life = fract(t * (0.1 + h2 * 0.12) + h1 * 13.), run = smoothstep(0.3, 1., life); run = run * run * 0.8;
        vec2 c = vec2((h2 - 0.5) * 0.6 + sin(life * 16. + h2 * 6.) * 0.035 * run, 0.38 - run), d = (f - c) * sq;
        float R = 0.04 + h2 * 0.05, r = length(d * vec2(1., 0.82));
        float bead = smoothstep(R, R * 0.35, r);
        float tail = smoothstep(R * 0.5, 0., abs(d.x)) * step(0., d.y) * smoothstep(run * sq.y + 0.02, 0., d.y) * 0.45;
        float ring = smoothstep(0.07, 0., life) * smoothstep(0.012, 0., abs(r - R * (1. + life * 26.)));
        float fade = smoothstep(0., 0.012, life) * (1. - smoothstep(0.86, 1., life)) * on;
        off -= d / sq * bead * fade * 1.5 / g; off.y -= tail * fade * 0.003;
        m += (bead * (0.5 + 0.9 * smoothstep(R * 0.2, R * 0.9, r)) + tail * 0.5 + ring * 1.5) * fade;
      }
      return vec3(off, m);
    }`;
