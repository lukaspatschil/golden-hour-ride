import * as THREE from 'three';
import { U } from './util';

/** A high layer of cloud whose sun-side edges glow. */
export function build(scene: THREE.Scene, sunFlat: THREE.Vector3) {
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.time, uCloud: U.cloud, uLid: U.lid, uSun: { value: sunFlat }, uHaze: U.cloudHaze, uLit: U.cloudLit, uDark: U.cloudDark },
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
    fragmentShader: `
      uniform float uTime, uCloud, uLid; uniform vec3 uSun, uHaze, uLit, uDark; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = 0.5; for (int i = 0; i < 6; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      float dens(vec2 p){ return smoothstep(0.46, 0.8, fbm(p)); }
      void main(){
        vec2 p = vW.xz * 0.00034 + uTime * 0.004;
        float d = dens(p), d2 = dens(p + uSun.xz * 0.07);
        vec3 col = mix(uDark, uLit, clamp(0.5 + (d - d2) * 1.7, 0., 1.));     // sun-side edges glow
        float fade = 1. - smoothstep(3200., 8500., length(vW.xz - cameraPosition.xz));
        gl_FragColor = vec4(mix(uHaze, col, 0.25 + 0.75 * fade), d * fade * 0.92 * uCloud * mix(1., smoothstep(0.25, 0.6, (vW.y - cameraPosition.y) / length(vW - cameraPosition)), uLid));
      }`,
  }));
  clouds.position.y = 1400; clouds.frustumCulled = false; clouds.renderOrder = 2; scene.add(clouds);
}
