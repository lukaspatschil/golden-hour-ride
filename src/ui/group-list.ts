// The group list (upstream plan 22): top left while others ride this road, one row per rider (you included), ahead
// first: a dot in their jersey, name, power, and the gap in words. Names go in as textContent only. Hidden in body.clean.
import { $, el } from './dom';
import { st } from '../state';
import { gapWords } from '../core/gap-text';
import { signedGap } from '../core/loop';
import { liveRiders, loopLen, myRider } from '../net/live';
import { frac, profile, xOf, yOf, type Profile } from './group-strip-math';
import type { Route, Vec3 } from '../course/route';

/** A row of the list: where they are on the road (s, gap to you in m) as well, for anything drawn along the lap. */
interface Row { name: string; jersey: number; w: number; s: number; gap: number; say: string; me?: boolean }

// the height strip (upstream plan 29): one lap's profile, worked out once per page (one course per page), with a dot per rider
const H = 34, strip = document.createElement('canvas');
let prof: Profile | null = null, len = 1, colour: Record<'fill' | 'line' | 'me' | 'ring', string>, jerseys: string[];

export function initGroupList(r: Route<Vec3>): void {
  const pose = { p: { x: 0, y: 0, z: 0 }, t: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 } };
  len = r.len; prof = profile(s => r.at(s, pose).p.y, len);
  const css = getComputedStyle(document.documentElement), v = (n: string) => css.getPropertyValue(n).trim();
  colour = { fill: v('--white-10'), line: v('--white-35'), me: v('--c-white'), ring: v('--panel-bg-70') };
  jerseys = [1, 2, 3, 4, 5, 6].map(j => v('--jersey-' + j));
}

function drawStrip(box: HTMLElement, rows: Row[]): void {
  const p = prof!, n = p.y.length - 1, w = Math.max(150, box.clientWidth - 26), dpr = Math.min(2, devicePixelRatio || 1);
  if (strip.width !== Math.round(w * dpr)) { strip.width = Math.round(w * dpr); strip.height = H * dpr; }
  const c = strip.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, H);
  c.beginPath(); c.moveTo(xOf(0, w), H);
  for (let i = 0; i <= n; i++) c.lineTo(xOf(i / n, w), yOf(i / n, p, H));
  c.lineTo(xOf(1, w), H); c.closePath(); c.fillStyle = colour.fill; c.fill();
  c.beginPath();
  for (let i = 0; i <= n; i++) c.lineTo(xOf(i / n, w), yOf(i / n, p, H));
  c.strokeStyle = colour.line; c.lineWidth = 1; c.stroke();
  for (const r of [...rows].sort((a, b) => +!!a.me - +!!b.me)) {           // you last, on top
    const f = frac(r.s, len);
    c.beginPath(); c.arc(xOf(f, w), yOf(f, p, H) - 1, r.me ? 4.2 : 3.4, 0, Math.PI * 2);
    c.fillStyle = jerseys[r.jersey - 1] ?? colour.me; c.fill();
    c.lineWidth = r.me ? 1.6 : 1; c.strokeStyle = r.me ? colour.me : colour.ring; c.stroke();
  }
}

/** Called with the HUD, four times a second. */
export function updateGroupList(): void {
  const box = $('grp-list'), others = liveRiders();
  box.hidden = !others.length;
  if (!others.length) { box.replaceChildren(); return; }
  const me = myRider(), L = loopLen();
  const rows: Row[] = [{ name: me.name + ' (you)', jersey: me.jersey, w: st.power, s: st.s, gap: 0, say: '', me: true }, ...others.map(r => {
    const gap = signedGap(st.s, r.s, L);
    return { name: r.name, jersey: r.jersey, w: r.w, s: r.s, gap, say: r.stale ? 'connection lost' : gapWords(gap, st.v, r.spd) };
  })].sort((a, b) => b.gap - a.gap);
  if (prof) drawStrip(box, rows);
  box.replaceChildren(...(prof ? [strip] : []), ...rows.map(r => {
    const row = el('div');
    row.append(el('i', undefined, 'j' + r.jersey), el('b', r.name), el('span', Math.round(r.w) + ' W'));
    if (r.say) row.append(el('small', r.say));
    return row;
  }));
}
