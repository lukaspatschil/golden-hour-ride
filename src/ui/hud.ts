import { $ } from './dom';
import { st } from '../state';
import { gapNum, gapSide, clockTime } from '../core/gap-text';
import { hudFit } from '../core/hud-fit';
import { bike, cadence } from '../devices/trainer';
import { strap, heartRate } from '../devices/heart-rate';
import { pacer } from './pacer';
import { ghost } from './ghost';
import { updateStream } from './stream';
import { updateGroupList } from './group-list';
import { TOUCH } from './menu';
import { nearestGaps, type Opponent } from '../core/opponents';

let wait = 0, creditAt = 0, creditW = 0, avail = 150, key = '', at = 0;
/** The numbers on screen and on the head unit, four times a second. leftHood: the left hood's screen x; gazeTurned: the
 *  head is turned, so the bars slide across the screen and the last fit stands. */
export function updateHud(dt: number, drawHeadUnit: (kmh: number, w: number) => void, list: readonly Opponent[], leftHood: () => number, gazeTurned: boolean): void {
  wait -= dt;
  if (wait > 0) return;
  wait = 0.25;
  drawHeadUnit(st.v * 3.6, st.power);
  // down here is the ride so far: average watts and time ridden. Right now (speed, watts) is on the bike computer.
  $('h-pw').textContent = (st.time > 3 ? st.work / st.time : st.power).toFixed(0);
  $('h-sp').textContent = clockTime(st.time);
  $('h-gr').textContent = (st.grade >= 0 ? '+' : '') + st.grade.toFixed(1);
  $('h-di').textContent = (st.dist / 1000).toFixed(2);
  const hr = heartRate(), cad = cadence();       // "–" while the source is stale or reconnecting
  $('h-hrt').hidden = !strap.seen; $('h-hr').textContent = hr === null ? '–' : String(Math.round(hr));
  $('h-cadt').hidden = !bike.cadSeen; $('h-cad').textContent = cad === null ? '–' : String(Math.round(cad));
  $('h-gear').hidden = $('gearrow').hidden = $('hills').hidden = !bike.point; // gears and hills only mean something while a trainer is taking the gradient
  $('h-pacer').hidden = !pacer.on;
  if (pacer.on) { $('h-gap').textContent = gapNum(pacer.secs); $('h-pw2').textContent = gapSide(pacer.secs, 'the ' + pacer.watts + ' W pacer'); $('h-pacer').classList.toggle('lead', Math.round(pacer.secs) < 0); }
  $('h-ghost').hidden = !ghost.on;
  if (ghost.on) { $('h-ggap').textContent = ghost.done ? '—' : gapNum(ghost.secs); $('h-gw').textContent = ghost.done ? 'ghost has finished' : gapSide(ghost.secs, 'ghost'); }
  const riders = list.filter(o => o.kind === 'peer').length, { ahead, behind } = nearestGaps(st.s, list);
  $('h-peers').hidden = !riders;
  if (riders) {                                          // live riders: how many, and the gap to the nearest in front and behind
    $('h-pn').textContent = String(riders);
    $('h-pg').textContent = ['riders', ahead !== null && `ahead ${Math.round(ahead)} m`, behind !== null && `behind ${Math.round(-behind)} m`].filter(Boolean).join('\n');   // one per line, so the tile stays narrow
  }
  $('pwrrow').hidden = !!bike.dev || !TOUCH;              // power only with no trainer to read: a slider on a touch screen,
  $('pwrkeys').hidden = !!bike.dev || TOUCH;              // − and + with a mouse and keys;
  $('connrow').hidden = !!bike.dev;                       // and until a bike is connected, the way to connect one
  $('pacerv').textContent = [pacer.on && pacer.watts + ' W', ghost.on && 'Ghost'].filter(Boolean).join(' · ') || 'Off';
  // say when the watts are not the rider's: no trainer at all, or one that has sent no power yet
  const mute = bike.dev && !bike.heard && performance.now() - bike.since > 5000;
  const pl = !bike.dev ? 'no trainer' : mute ? 'no reading' : '';
  if ($('h-pwn').textContent !== pl) { $('h-pwn').textContent = pl; $('h-pwn').hidden = !pl; $('h-power').classList.toggle('idle', !!pl); }
  updateStream();
  updateGroupList();
  fitHud(leftHood, gazeTurned);
}

/** The numbers never sit over the handlebars: one row up to the left hood, drawn smaller when tight, split into even
 *  rows (at six tenths) only when one row at six tenths will not fit (on a phone, below 480 px, across the whole width). The minimap stands
 *  on top of whatever height that gives. */
function fitHud(leftHood: () => number, gazeTurned: boolean): void {
  const hud = $('hud'), kids = ([...hud.children] as HTMLElement[]).filter(d => !d.hidden), now = performance.now();
  if (innerWidth !== creditAt) { creditAt = innerWidth; creditW = $('credit').textContent ? $('credit').offsetWidth : 0; }   // the credit is set once at load; it reflows only with the width
  if (!gazeTurned) avail = innerWidth <= 480 ? innerWidth - 60 - (creditW ? creditW - 2 : 0) : Math.max(150, leftHood() - 30 - 14);   // a phone: the whole width, less the map credit's column
  const k = kids.length + ':' + Math.round(avail / 8);
  if ((k === key && now - at < 1000) || !(hud.checkVisibility?.() ?? true)) return;   // once a second, as the numbers grow longer; not while hidden (H)
  key = k; at = now;
  hud.style.transform = ''; hud.style.gridTemplateColumns = `repeat(${kids.length}, auto)`;
  const fit = hudFit(avail, hud.offsetWidth, kids.map(d => d.offsetWidth), 22, 58, innerWidth <= 480 ? 1 : 0.6);
  hud.style.gridTemplateColumns = `repeat(${fit.cols}, auto)`;
  if (fit.scale < 1) hud.style.transform = `scale(${fit.scale.toFixed(3)})`;
  $('minimap').style.bottom = Math.round(26 + hud.getBoundingClientRect().height + 14) + 'px';
}
