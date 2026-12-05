import * as THREE from 'three';
import { rnd, U } from './util';

/** Dust motes in the low sun, in a cloud that travels with the rider. */
export function build(scene: THREE.Scene, hazeLum: number) {
  const n = 700, a = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) a[i] = rnd() * 40;
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.time, uMote: U.mote, uCol: { value: new THREE.Vector3(2.4, 1.8, 1.1).multiplyScalar(hazeLum) } },
    vertexShader: `uniform float uTime; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.3 + position.y) * 0.6, uTime * 0.08, cos(uTime * 0.25 + position.x) * 0.6);
        p = mod(p - cameraPosition, 40.) - 20. + cameraPosition;                // the cloud of motes travels with the rider
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float d = -mv.z; gl_PointSize = clamp(60. / d, 1., 4.);
        vA = smoothstep(20., 12., d) * smoothstep(0.6, 3., d);
      }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uMote; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol, smoothstep(0.5, 0.1, r) * vA * 0.12 * uMote); }',
  }));
  motes.frustumCulled = false; motes.renderOrder = 3; scene.add(motes);
}
