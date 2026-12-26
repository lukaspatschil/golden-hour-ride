// The Highland journey on screen (upstream plan 27): the bar at the top, a banner on entering each stage, arriving, the card once
// it is done, and the map (J). Loaded only for ?journey=. The rules are in core/journey.ts; this keeps the save and draws.
import { $ } from './dom';
import { st } from '../state';
import { toast } from './toast';
import { stopRide } from './done';
import { openRoad, typing } from './menu';
import { read, write } from '../storage/local';
import { journeyKey } from '../storage/keys';
import { fileList, finishOf, readSave, startOf, newTrip, begin, stepJourney, leave, barText, dayOf, type Trip, type JourneyStage } from '../core/journey';
import type { WorldFiles } from '../scene/world-sandbox';

/** A journey's (or the challenge's) world files from its folder on this site (base: '/journeys/highlands/'), as a world folder
 *  would give them: files.json, then every file it lists (all on this site). */
export async function journeyFiles(base: string): Promise<WorldFiles> {
  const got = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`); return r; };
  const list = fileList(await (await got(base + 'files.json')).json(), base), files: WorldFiles = {};
  await Promise.all(list.map(async ([key, type, url]) => { files[key] = { type, buf: await (await got(url)).arrayBuffer() }; }));
  return files;
}

let sayT = 0;
const say = (a: string, b: string, hold: number) => { $('lapsay-a').textContent = a; $('lapsay-b').textContent = b; $('lapsay').className = 'on gold'; sayT = hold; };

/** Sets st.s to where this ride begins and puts up the bar. end: the route's last point; P, len: the ride's road. Call before
 *  anything reads st.s as the start. Gives back the step to call each frame after st.s has moved. */
export function startJourney(id: string, end: readonly number[], P: readonly { x: number; y: number; z: number }[], len: number, j: { name: string; stages: readonly JourneyStage[] }): (dt: number) => void {
  const KEY = journeyKey(id), finish = finishOf(end, P, len), name = j.name || 'Highland journey';
  const t: Trip = newTrip(readSave(read(KEY), Date.now()), finish, j.stages, 0), km = Math.round(finish / 1000);
  const persist = () => write(KEY, JSON.stringify(t.save));
  const go = (s: number) => { begin(t, s); st.s = t.s0; show(); };
  const show = () => { const [day, rest] = barText(t, st.s); $('jb-day').textContent = day; $('jb-text').textContent = rest; };
  openRoad(finish - 5);
  st.journey = t;                                                         // for testing
  st.tripRestart = () => go(st.s);                                        // Restart: this ride begins again from there
  go(startOf(t.save, finish));
  $('jbar').hidden = false;
  if (t.save.done) {             // been all the way: start again, or ride the last stretch into the harbour once more
    $('jd-text').textContent = `You rode all ${km} km of the ${name} in ${t.save.rides} ride${t.save.rides === 1 ? '' : 's'}.`;
    $('jdone').hidden = false;
    $('jd-again').onclick = () => { t.save = readSave(null, Date.now()); persist(); go(0); $('jdone').hidden = true; toast('A new journey begins'); };
    $('jd-end').onclick = () => { $('jdone').hidden = true; };
  }
  addEventListener('pagehide', () => { leave(t, st.s); persist(); });
  // the map: tap the bar or press J; Esc closes it
  const map = (open?: boolean) => void import('./journey-map').then(m => m.showMap(t, P, len, name, open));
  $('jbar').addEventListener('click', e => { e.stopPropagation(); map(true); });
  addEventListener('keydown', e => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'j' || e.key === 'J') map();
    if (e.key === 'Escape' && !$('jmap').hidden) map(false);
  });
  let shown = 0;
  return dt => {
    if (sayT > 0 && (sayT -= dt) <= 0) $('lapsay').classList.remove('on');
    if (t.arrived) { st.s = finish - 0.1; st.v = 0; return; }
    for (const e of stepJourney(t, st.s, performance.now())) {
      if (e.kind === 'persist') persist();
      if (e.kind === 'stage' && e.k >= 0) { const sg = t.stages[e.k]!; say(sg.note || `Stage ${e.k + 1} of ${t.stages.length}`, sg.name, 8); }
      if (e.kind === 'arrive') {
        st.s = finish - 0.1; st.v = 0;
        say(`Day ${dayOf(t)} · ${km} km`, 'You have arrived', 14); toast(t.stages.at(-1)?.name ?? 'The end of the road');
        setTimeout(() => { if (!st.stopped) stopRide(); }, 7000);
      }
    }
    if ((shown -= dt) <= 0 || t.arrived) { shown = 0.25; show(); }
  };
}
