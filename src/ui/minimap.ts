/* Minimap: the loop seen from above, north up, bottom left above the HUD. The road is drawn once to an offscreen
   canvas; each frame copies it and adds a dot for every opponent and for you. Hidden by CSS in body.clean and on small
   windows, and then not drawn at all. */
import { $ } from './dom';
import { st } from '../state';
import { fitMap, toMap, type MapFit } from './minimap-math';
import type { Opponent } from '../core/opponents';
import type { Route, Vec3 } from '../course/route';

const SIZE = 140, PAD = 10;
let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D, road: HTMLCanvasElement, fit: MapFit, route: Route<Vec3>, dpr = 1;
let colour: Record<'pacer' | 'ghost' | 'me' | 'ring' | 'road', string>, jerseys: string[];
const pose = { p: { x: 0, y: 0, z: 0 }, t: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 } };

export function initMinimap(r: Route<Vec3>): void {
  route = r; cv = $<HTMLCanvasElement>('minimap'); ctx = cv.getContext('2d')!;
  const css = getComputedStyle(document.documentElement), v = (n: string) => css.getPropertyValue(n).trim();
  colour = { me: v('--c-white'), pacer: v('--c-warn'), ghost: v('--c-ghost'), ring: v('--panel-bg-80'), road: v('--white-60') };
  jerseys = [1, 2, 3, 4, 5, 6].map(j => v('--jersey-' + j));
  fit = fitMap(r.P, SIZE, PAD);
  road = document.createElement('canvas');
  setup();
  st.mapAt = s => { route.at(s, pose); return [...toMap(fit, pose.p.x, pose.p.z), pose.p.x, pose.p.z]; };   // for testing
}

// sharp at the screen's pixel ratio, redone when the window moves to another screen or zooms
function setup() {
  dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = cv.height = road.width = road.height = SIZE * dpr;
  const g = road.getContext('2d')!;
  g.scale(dpr, dpr); g.beginPath();
  for (const p of route.P) g.lineTo(...toMap(fit, p.x, p.z));
  g.closePath(); g.strokeStyle = colour.road; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', setup, { once: true });
}

const dot = (s: number, c: string, rad: number) => {
  route.at(s, pose);
  const [x, y] = toMap(fit, pose.p.x, pose.p.z);
  ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = colour.ring; ctx.stroke();
};

/** Draw the dots; skipped while the map is hidden. */
export function updateMinimap(list: readonly Opponent[]): void {
  if (!(cv.checkVisibility?.() ?? true)) return;      // older Safari has no checkVisibility: just draw
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(road, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dot(st.s, colour.me, 5);                                  // you underneath, so a rider level with you shows as a ringed dot inside yours
  for (const o of list) {
    ctx.globalAlpha = o.opacity;
    dot(o.s, o.kind === 'peer' ? jerseys[o.jersey! - 1]! : colour[o.kind], 3.5);
  }
  ctx.globalAlpha = 1;
}
