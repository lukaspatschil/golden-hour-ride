// A small journey for the tests: an open road on a half circle (about 6.3 km, the ride closes it by a 4 km chord), three stages.
import * as THREE from 'three';

export const name = 'Little journey';
export const look = { sun: [0.3, 0.6, -0.7], sky: '#b4c8ee', ground: '#5b6a3c', sounds: 'none' };
export const route = Array.from({ length: 121 }, (_, i) => [Math.cos(i / 120 * Math.PI) * 2000, 20, Math.sin(i / 120 * Math.PI) * 2000]);
export const journey = { name: 'Little journey', stages: [{ at: 0, name: 'The loch', note: 'Along the loch', water: 'left' }, { at: 2500, name: 'The pass', note: 'Up to the pass' }, { at: 5000, name: 'The harbour', note: 'Down to the harbour', water: 'right' }] };

export default function build(kit) {
  kit.scene.background = new THREE.Color('#8fb0e0');
  kit.scene.add(new THREE.HemisphereLight('#ffffff', '#445533', 2));
}
