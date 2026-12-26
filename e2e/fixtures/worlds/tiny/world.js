// The smallest world for the tests: one coloured plane under a plain sky, on a round road of its own, built from ./ground.js.
import * as THREE from 'three';
import { ground } from './ground.js';

export const name = 'Tiny';
export const look = { sun: [0.3, 0.6, -0.7], sunColour: '#ffe0b8', sunStrength: 1.2, sky: '#b4c8ee', ground: '#5b6a3c', sounds: 'none' };
export const route = Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * Math.PI * 2) * 200, 20, Math.sin(i / 16 * Math.PI * 2) * 200]);

export default function build(kit) {
  kit.scene.background = new THREE.Color('#8fb0e0');
  kit.scene.add(ground(kit.road), new THREE.HemisphereLight('#ffffff', '#445533', 2));
}
