// The journey map (upstream plan 27, JMAP): the whole road from above with the part ridden in gold, the loch, river and sea
// beside it, each stage, where each day ended, the finish flag and you; under it the climb profile and each stage's progress.
// Redrawn about eight times a second while open. Loaded the first time it is opened.
import { $ } from './dom';
import { st } from '../state';
import { dayOf, type Trip } from '../core/journey';
import { bounds, fit, waterRuns, labelSpot, type Box, type Rect } from './journey-map-math';

type P3 = { x: number; y: number; z: number };
let ctx: { t: Trip; P: readonly P3[]; len: number; fi: number; step: number; b: Box; c: Record<string, string>; pal: string[] } | null = null, timer = 0;

/** Opens, closes (open false) or toggles (open undefined) the map. */
export function showMap(t: Trip, P: readonly P3[], len: number, name: string, open?: boolean): void {
  if (!ctx) {
    const fi = Math.min(P.length - 1, Math.floor(t.finish / len * P.length)), step = Math.max(1, Math.floor(fi / 1600));
    const css = getComputedStyle(document.documentElement), v = (n: string) => css.getPropertyValue(n).trim();
    const c = Object.fromEntries(['map-land-1', 'map-land-2', 'map-water', 'map-river', 'map-day', 'map-glow', 'map-ridden', 'accent', 'on-accent', 'white']
      .map(k => [k, v('--c-' + k)]).concat(['white-30', 'white-75', 'white-12', 'white-60', 'shadow-55'].map(k => [k, v('--' + k)])));
    ctx = { t, P, len, fi, step, b: bounds(P, fi, step), c, pal: [1, 2, 3, 4, 5, 6, 7].map(i => v('--c-map-stage-' + i)) };
    $('jm-name').textContent = name;
    $('jm-x').addEventListener('click', () => showMap(t, P, len, name, false));
    $('jmap').addEventListener('click', e => { if (e.target === $('jmap')) showMap(t, P, len, name, false); });
  }
  const box = $('jmap'), on = open ?? box.hidden;
  box.hidden = !on; clearTimeout(timer);
  if (on) loop();
}

const loop = () => { if ($('jmap').hidden) return; draw(); timer = window.setTimeout(() => requestAnimationFrame(loop), 120); };

function draw() {
  const { t, P, len, fi, step, b, c, pal } = ctx!, sv = t.save, at = Math.min(st.s, t.finish), N = P.length;
  const idx = (s: number) => Math.max(0, Math.min(fi, Math.round(s / len * N))), colour = (i: number) => pal[i % pal.length]!;
  const cv = $<HTMLCanvasElement>('jm-c'), dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, pad = 26;
  const { k, ox, oz, H } = fit(b, W, innerHeight * 0.52, pad), X = (p: P3) => ox + (p.x - b.x0) * k, Y = (p: P3) => oz + (p.z - b.z0) * k;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, c['map-land-1']!); bg.addColorStop(1, c['map-land-2']!); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const path = (a: number, z: number) => { g.beginPath(); for (let i = a; i <= z; i += step) { const p = P[Math.min(i, z)]!; if (i === a) g.moveTo(X(p), Y(p)); else g.lineTo(X(p), Y(p)); } g.lineTo(X(P[z]!), Y(P[z]!)); };
  // a line beside the road, off px to its left (negative: right)
  const side = (a: number, z: number, off: number) => { g.beginPath(); for (let i = a; i <= z; i += step) { const j = Math.min(i, z), q = P[Math.min(fi, j + 60)]!, o = P[Math.max(0, j - 60)]!, dx = q.x - o.x, dz = q.z - o.z, L = Math.hypot(dx, dz) || 1, p = P[j]!;
    const x = X(p) + dz / L * off, y = Y(p) - dx / L * off; if (i === a) g.moveTo(x, y); else g.lineTo(x, y); } };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  for (const r of waterRuns(t.stages, idx, fi)) {
    const L = r.w.endsWith('left') ? 1 : -1;
    if (r.w.startsWith('river')) { side(r.a, r.b, -L * 4); g.strokeStyle = c['map-river']!; g.lineWidth = 1.5; g.stroke(); continue; }
    const w = r.first ? Math.max(18, 950 * k) : 160; side(r.a, r.b, L * (w / 2 + 4)); g.strokeStyle = c['map-water']!; g.lineWidth = w; g.stroke();   // a loch at the start, open sea later
  }
  g.lineCap = 'round';
  path(0, fi); g.strokeStyle = c['shadow-55']!; g.lineWidth = 7; g.stroke(); g.strokeStyle = c['white-30']!; g.lineWidth = 3; g.stroke();
  const ai = idx(at);
  if (ai > 0) { path(0, ai); g.strokeStyle = c['accent']!; g.lineWidth = 4; g.shadowColor = c['map-glow']!; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0; }
  g.font = '600 11px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textBaseline = 'middle';
  const used: Rect[] = [];
  t.stages.forEach((sg, i) => {
    const p = P[idx(sg.at)]!, x = X(p), y = Y(p);
    g.fillStyle = colour(i); g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); g.strokeStyle = c['shadow-55']!; g.lineWidth = 1.5; g.stroke();
    const tw = g.measureText(sg.name).width, lx = x + 9 + tw > W - 6 ? x - 9 - tw : x + 9;
    used.push([lx - 2, y - 8, tw + 4, 16], [x - 6, y - 6, 12, 12]);
    g.fillStyle = c['shadow-55']!; g.fillText(sg.name, lx + 1, y + 1); g.fillStyle = at >= sg.at ? c['white']! : c['white-75']!; g.fillText(sg.name, lx, y);
  });
  g.font = '10px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
  sv.ends.forEach((s, i) => {                     // where each day ended (not today's, while it is still being ridden)
    if (!(s > 0) || (i === sv.ends.length - 1 && !sv.done && t.counted)) return;
    const p = P[idx(s)]!, x = X(p), y = Y(p), lab = 'Day ' + (i + 1), tw = g.measureText(lab).width, [dx, dy] = labelSpot(x, y, tw, used, W);
    g.fillStyle = c['accent']!; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
    used.push([x + dx, y + dy - 6, tw, 12]); g.fillStyle = c['shadow-55']!; g.fillText(lab, x + dx + 1, y + dy + 1); g.fillStyle = c['map-day']!; g.fillText(lab, x + dx, y + dy);
  });
  const fp = P[fi]!; g.fillStyle = c['white']!; g.fillRect(X(fp) - 1, Y(fp) - 14, 2, 14);       // the finish flag
  g.fillStyle = c['accent']!; g.beginPath(); g.moveTo(X(fp) + 1, Y(fp) - 14); g.lineTo(X(fp) + 11, Y(fp) - 10); g.lineTo(X(fp) + 1, Y(fp) - 6); g.fill();
  const me = P[ai]!; g.globalAlpha = 0.25 + 0.2 * Math.sin(performance.now() / 250); g.fillStyle = c['white']!; g.beginPath(); g.arc(X(me), Y(me), 10, 0, 7); g.fill(); g.globalAlpha = 1;
  g.beginPath(); g.arc(X(me), Y(me), 5, 0, 7); g.fill(); g.strokeStyle = c['on-accent']!; g.lineWidth = 2; g.stroke();
  // the climb profile, with the stages coloured underneath
  const e = $<HTMLCanvasElement>('jm-e'), EW = e.clientWidth, EH = 84; e.width = EW * dpr; e.height = EH * dpr;
  const h = e.getContext('2d')!; h.setTransform(dpr, 0, 0, dpr, 0, 0);
  const ex = (i: number) => 4 + i / fi * (EW - 8), ey = (y: number) => EH - 16 - (y - b.y0) / Math.max(1, b.y1 - b.y0) * (EH - 30);
  const prof = (a: number, z: number) => { h.beginPath(); h.moveTo(ex(a), EH - 16); for (let i = a; i <= z; i += step) h.lineTo(ex(i), ey(P[i]!.y)); h.lineTo(ex(z), ey(P[z]!.y)); h.lineTo(ex(z), EH - 16); h.closePath(); };
  prof(0, fi); h.fillStyle = c['white-12']!; h.fill(); if (ai > 0) { prof(0, ai); h.fillStyle = c['map-ridden']!; h.fill(); }
  const end = (i: number) => i + 1 < t.stages.length ? t.stages[i + 1]!.at : t.finish;
  t.stages.forEach((sg, i) => { const a = idx(sg.at), z = idx(end(i)); h.fillStyle = colour(i); h.fillRect(ex(a), EH - 12, ex(z) - ex(a) - 1, 4); });
  h.fillStyle = c['white']!; h.fillRect(ex(ai) - 1, 6, 2, EH - 20);
  let hi = 0; for (let i = 0; i <= fi; i += step) if (P[i]!.y > P[hi]!.y) hi = i;
  h.font = g.font; h.fillStyle = c['white-60']!; h.textBaseline = 'top'; h.fillText(Math.round(P[hi]!.y - b.y0) + ' m up', Math.min(ex(hi) + 4, EW - 50), Math.max(0, ey(P[hi]!.y) - 12));
  const left = Math.max(0, t.finish - at) / 1000;
  $('jm-sub').textContent = sv.done && left < 0.1 ? `All ${Math.round(t.finish / 1000)} km ridden in ${sv.rides} ride${sv.rides === 1 ? '' : 's'}`
    : `Day ${dayOf(t)} · ${(at / 1000).toFixed(1)} km ridden · ${left.toFixed(1)} km to go`;
  // each stage: its colour, name, a progress bar and what is left
  $('jm-st').replaceChildren(...t.stages.map((sg, i) => {
    const z = end(i), f = Math.max(0, Math.min(1, (at - sg.at) / (z - sg.at)));
    const row = document.createElement('div'), dot = document.createElement('i'), bar = document.createElement('div'), fill = document.createElement('div'), note = document.createElement('small');
    row.style.opacity = f > 0 ? '1' : '.6'; dot.style.background = colour(i);
    bar.className = 'bar'; fill.style.width = f * 100 + '%'; bar.append(fill);
    note.textContent = `${((z - sg.at) / 1000).toFixed(0)} km` + (f >= 1 ? ' · done' : f > 0 ? ' · ' + ((z - Math.max(at, sg.at)) / 1000).toFixed(1) + ' km left' : '');
    row.append(dot, sg.name, bar, note); return row;
  }));
}
