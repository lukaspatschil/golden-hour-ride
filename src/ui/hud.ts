import { $ } from './dom';
import { st } from '../state';
import { gapText } from '../core/gap-text';
import { bike, cadence } from '../devices/trainer';
import { strap, heartRate } from '../devices/heart-rate';
import { pacer } from './pacer';
import { ghost } from './ghost';
import { nearestGaps, type Opponent } from '../core/opponents';

let wait = 0;
/** The numbers on screen and on the head unit, four times a second. */
export function updateHud(dt: number, drawHeadUnit: (kmh: number, w: number) => void, list: readonly Opponent[]): void {
  wait -= dt;
  if (wait > 0) return;
  wait = 0.25;
  drawHeadUnit(st.v * 3.6, st.power);
  $('h-pw').textContent = st.power.toFixed(0);
  $('h-sp').textContent = (st.v * 3.6).toFixed(1);
  $('h-gr').textContent = (st.grade >= 0 ? '+' : '') + st.grade.toFixed(1);
  $('h-di').textContent = (st.dist / 1000).toFixed(2);
  const hr = heartRate(), cad = cadence();       // "–" while the source is stale or reconnecting
  $('h-hrt').hidden = !strap.seen; $('h-hr').textContent = hr === null ? '–' : String(Math.round(hr));
  $('h-cadt').hidden = !bike.cadSeen; $('h-cad').textContent = cad === null ? '–' : String(Math.round(cad));
  $('h-gear').hidden = $('gearrow').hidden = !bike.point; // gears only mean something while a trainer is taking the gradient
  $('h-pacer').hidden = !pacer.on; if (pacer.on) $('h-gap').textContent = gapText(pacer.secs);
  $('h-ghost').hidden = !ghost.on; if (ghost.on) $('h-ggap').textContent = ghost.done ? 'done' : gapText(ghost.secs);
  const riders = list.filter(o => o.kind === 'peer').length, { ahead, behind } = nearestGaps(st.s, list);
  $('h-peers').hidden = !riders;
  if (riders) {                                          // live riders: how many, and the gap to the nearest in front and behind
    $('h-pn').textContent = String(riders);
    $('h-pg').textContent = ['riders', ahead !== null && `ahead ${Math.round(ahead)} m`, behind !== null && `behind ${Math.round(-behind)} m`].filter(Boolean).join('\n');   // one per line, so the tile stays narrow
  }
  $('pwrrow').hidden = !!bike.dev;                        // and the power slider only while there is no trainer to read
  // say when the watts are not the rider's: no trainer at all, or one that has sent no power yet
  const mute = bike.dev && !bike.heard && performance.now() - bike.since > 5000;
  const pl = !bike.dev ? 'watts · no trainer' : mute ? 'watts · no reading' : 'watts';
  if ($('h-pwl').textContent !== pl) { $('h-pwl').textContent = pl; $('h-power').classList.toggle('idle', pl !== 'watts'); }
}
