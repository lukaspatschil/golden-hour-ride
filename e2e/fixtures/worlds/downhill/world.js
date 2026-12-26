// A small downhill for the tests: 1.2 km up at 5 %, a right hairpin of 15 m radius, 1.2 km back down. The summit (stage 3) is at 1000 m.
import * as THREE from 'three';

export const name = 'Downhill challenge';
export const look = { sun: [0.3, 0.6, -0.7], sky: '#b4c8ee', ground: '#5b6a3c', sounds: 'none' };
const up = Array.from({ length: 61 }, (_, i) => [i * 20, i, 0]);
const pin = Array.from({ length: 23 }, (_, i) => { const a = -Math.PI / 2 + (i + 1) / 24 * Math.PI; return [1200 + 15 * Math.cos(a), 60, 15 + 15 * Math.sin(a)]; });
const down = Array.from({ length: 61 }, (_, i) => [1200 - i * 20, 60 - i, 30]);
export const route = [...up, ...pin, ...down];
export const journey = { name: 'Downhill challenge', stages: [{ at: 0, name: 'The loch', note: '' }, { at: 300, name: 'The climb', note: '' }, { at: 1000, name: 'The pass', note: 'Now down' }] };

export default function build(kit) {
  kit.scene.background = new THREE.Color('#8fb0e0');
  kit.scene.add(new THREE.HemisphereLight('#ffffff', '#445533', 2));
}
