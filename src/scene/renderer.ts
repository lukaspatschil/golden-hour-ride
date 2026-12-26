import * as THREE from 'three';
import { GL } from './util';

/** The WebGL renderer on #c, the scene and the camera. A lost graphics context reloads the page. */
/** alpha: see-through, for a world drawn underneath (scene/world-sandbox.ts). */
export function build(canvas: HTMLCanvasElement, alpha = false) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.33;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  GL.maxAniso = renderer.capabilities.getMaxAnisotropy();
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); console.warn('ride: graphics context lost');
    const b = document.createElement('div'); b.id = 'lost'; b.textContent = 'Graphics were reset by the browser. Reloading…';
    b.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:var(--c-loading-bg);letter-spacing:.1em;font-size:13px';
    document.body.append(b);
    setTimeout(() => location.reload(), 1500);
  });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, 0.05, 9000);
  scene.add(camera);
  return { renderer, scene, camera };
}
