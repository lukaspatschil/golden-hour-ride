// Name tags over live riders: DOM labels placed where the rider's head is on screen. Text goes in as textContent only.
// Hidden in body.clean by CSS.
import * as THREE from 'three';
import { $, el } from './dom';

const FAR_M = 150, MAX_TAGS = 3, at = new THREE.Vector3();
const tags: HTMLElement[] = [];

/** One tag per rider (the nearest 3; the list comes nearest first), at p (the rider's place on the road), faded like the rider. */
export function updateNameTags(camera: THREE.Camera, all: readonly { name: string; jersey: number; opacity: number; p: THREE.Vector3 }[]): void {
  const box = $('tags'), riders = all.slice(0, MAX_TAGS);   // nearest first: more tags only stack up in the distance
  while (tags.length < riders.length) { const t = el('div', '', 'tag'); tags.push(t); box.append(t); }
  tags.forEach((t, i) => {
    const r = riders[i];
    at.copy(r?.p ?? at).y += 1.9;
    const far = !r || at.distanceTo(camera.position) > FAR_M;
    at.project(camera);
    if (far || at.z > 1 || Math.abs(at.x) > 1.1 || Math.abs(at.y) > 1.1) { t.hidden = true; return; }
    t.hidden = false;
    if (t.textContent !== r.name) t.textContent = r.name;
    t.className = 'tag j' + r.jersey;
    t.style.opacity = String(r.opacity);
    t.style.transform = `translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - at.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
  });
}
