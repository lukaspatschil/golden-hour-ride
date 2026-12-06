import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const V3 = THREE.Vector3;

/** Sky, sun and haze. ?theme=christmas has the last low sun of a winter dusk. */
export function build(renderer: THREE.WebGLRenderer, scene: THREE.Scene, xmas: boolean) {
  const SUN_ELEV = xmas ? 4.5 : 11, SUN_AZ = -24;
  const sunDir = new V3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - SUN_ELEV), THREE.MathUtils.degToRad(SUN_AZ));
  const sunFlat = new V3(sunDir.x, 0, sunDir.z).normalize();

  const sky = new Sky();
  sky.scale.setScalar(450000);
  const su = sky.material.uniforms;
  Object.assign(su['turbidity']!, { value: xmas ? 5 : 7 });
  Object.assign(su['rayleigh']!, { value: xmas ? 3.2 : 2.2 });
  Object.assign(su['mieCoefficient']!, { value: 0.004 });
  Object.assign(su['mieDirectionalG']!, { value: 0.82 });
  (su['sunPosition']!.value as THREE.Vector3).copy(sunDir);

  const envScene = new THREE.Scene();
  envScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = { rt: pmrem.fromScene(envScene) };
  scene.environment = env.rt.texture;

  // Read the sky's own horizon colour so the haze melts into it.
  function sampleSky(dir: THREE.Vector3) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType });
    const cam = new THREE.PerspectiveCamera(2, 1, 0.1, 10);
    cam.lookAt(dir);
    renderer.setRenderTarget(rt);
    renderer.render(envScene, cam);
    const px = new Float32Array(64);
    renderer.readRenderTargetPixels(rt, 0, 0, 4, 4, px);
    renderer.setRenderTarget(null);
    rt.dispose();
    const ok = isFinite(px[0]!) && px[0]! + px[1]! + px[2]! > 0.01;
    return ok ? new THREE.Color(px[0]!, px[1]!, px[2]!) : new THREE.Color(0.9, 0.62, 0.42);
  }
  const hazeDir = new V3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(88), THREE.MathUtils.degToRad(SUN_AZ + 55));
  const hazeCol = sampleSky(hazeDir);
  scene.add(sky);
  const fog = new THREE.FogExp2(hazeCol, 0.0007);
  scene.fog = fog;

  const sun = new THREE.DirectionalLight(0xffb070, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 700 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(xmas ? 0xa6b4ea : 0xa9b8ee, xmas ? 0x9aa2b6 : 0x6b563a, 2.2);
  scene.add(hemi);
  const hazeLum = (hazeCol.r + hazeCol.g + hazeCol.b) / 3;
  return { sky, envScene, pmrem, env, sunDir, sunFlat, sunAz: SUN_AZ, hazeCol, hazeLum, fog, sun, hemi };
}
export type SkyParts = ReturnType<typeof build>;
