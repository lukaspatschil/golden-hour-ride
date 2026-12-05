/* Minimap: the loop seen from above, north up, bottom left above the HUD. The road is drawn once to an offscreen
   canvas; each frame copies it and adds a dot for every opponent and for you. Hidden by CSS in body.clean and on small
   windows, and then not drawn at all. */
import { $ } from './dom';
import { st } from '../state';
import { fitMap, toMap, type MapFit } from './minimap-math';
import { opponents, type OpponentKind } from '../core/opponents';
import { pacer } from './pacer';
import { ghost } from './ghost';
import type { Route, Vec3 } from '../course/route';

const SIZE = 140, PAD = 10;
let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D, road: HTMLCanvasElement, fit: MapFit, route: Route<Vec3>, dpr = 1;
let colour: Record<OpponentKind | 'me', string>;
const pose = { p: { x: 0, y: 0, z: 0 }, t: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 } };

export function initMinimap(r: Route<Vec3>): void {
  route = r; cv = $<HTMLCanvasElement>('minimap'); ctx = cv.getContext('2d')!;
  dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = cv.height = SIZE * dpr;
  const css = getComputedStyle(document.documentElement), v = (n: string) => css.getPropertyValue(n).trim();
  colour = { me: v('--c-white'), pacer: v('--c-warn'), ghost: v('--c-ghost') };
  fit = fitMap(r.P, SIZE, PAD);
  road = document.createElement('canvas'); road.width = road.height = SIZE * dpr;
  const g = road.getContext('2d')!;
  g.scale(dpr, dpr); g.beginPath();
  for (const p of r.P) g.lineTo(...toMap(fit, p.x, p.z));
  g.closePath(); g.strokeStyle = v('--white-60'); g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
}

const dot = (s: number, c: string, rad: number) => {
  route.at(s, pose);
  const [x, y] = toMap(fit, pose.p.x, pose.p.z);
  ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
};

/** Draw the dots; skipped while the map is hidden. */
export function updateMinimap(): void {
  if (!cv.checkVisibility()) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(road, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const o of opponents(st.s, pacer, ghost)) dot(o.s, colour[o.kind], 3.5);
  dot(st.s, colour.me, 4.5);                                // you on top
}
