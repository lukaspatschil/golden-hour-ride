/* Laps and the lap target on screen: the menu's choice, a line of text at each quarter and at the line, the lap bar along
   the top and, with a target on, the gap at the bottom right. Quiet by design: gold when ahead, plain when behind, never red. */
import { $ } from './dom';
import { st } from '../state';
import { wrap } from '../core/loop';
import { clockTime } from '../core/gap-text';
import { LEVELS, isLevel, lapCount, levelTable, timeAt, newLap, startLap, advanceLap, quarterLine, gapLine, finishLine, lapResult, lapNote, levelSub, targetName,
  type LapTarget, type BestLap, type Say } from '../core/laps';
import { loadBestLap, saveBestLap, loadLapTarget, saveLapTarget } from '../storage/laps';
import { lapBell } from '../audio/wind';
import type { LapPost } from '../scene/lap-post';

interface Opts { course: string; len: number; start: number; slope: (s: number) => number; post: LapPost; hoodX: () => number }
let o: Opts, high = false, ln = 0, best: BestLap | null = null, sayT = 0, gapT = 0, word = '';
const tables: Partial<Record<LapTarget, number[]>> = {};
/** the lap state; start and len for the tests */
export const lap = { ...newLap(true), target: 'off' as LapTarget, start: 0, len: 1 };

const table = (): number[] | null => {
  if (lap.target === 'best') return best?.s ?? null;
  if (!isLevel(lap.target)) return null;
  // the slopes are sampled on first use, every 25 m round the lap
  return tables[lap.target] ??= levelTable(Array.from({ length: ln + 1 }, (_, i) => o.slope(o.start + i * 25)), o.len, LEVELS[lap.target][1]);
};
const say = (s: Say) => { $('lapsay-a').textContent = s.a; $('lapsay-b').textContent = s.b; $('lapsay').className = 'on' + (s.gold ? ' gold' : ''); sayT = s.hold; };

const label = () => {
  const T = isLevel(lap.target) ? table() : null;
  $('lapv').textContent = lap.target === 'off' ? 'Off' : lap.target === 'best' ? 'My best' : LEVELS[lap.target][0];
  $('lapnote').textContent = lapNote(lap.target, T ? T[ln]! : null, best?.t ?? null);
  for (const b of [...$('laptarget').children] as HTMLElement[]) {
    const k = b.dataset['l'] ?? '', sub = levelSub(k, best?.t ?? null);
    if (sub) (b.querySelector('small') ?? b.appendChild(document.createElement('small'))).textContent = sub;
    b.classList.toggle('on', k === lap.target); if (k === 'best') b.hidden = !best;
  }
};
/** The lap gap's words ("ahead of best lap"), empty while quiet; for the streaming strip. */
export const lapWord = (): string => word;

export function setLapTarget(k: LapTarget): string {
  if (k === 'best' && !best) return 'No best lap yet';
  lap.target = k; saveLapTarget(k); label();
  return k === 'off' ? 'Lap target off' : 'Lap target: ' + (k === 'best' ? 'my best' : LEVELS[k][0]);
}

export function initLaps(opts: Opts): void {
  o = opts; ln = lapCount(o.len); lap.start = o.start; lap.len = o.len;
  best = loadBestLap(o.course, ln);
  const k = loadLapTarget(); lap.target = k === 'best' && !best ? 'off' : k;
  lap.live = wrap(st.s - o.start, o.len) < 1;             // joined someone mid-course: the first lap starts at the line
  for (const b of [...$('laptarget').children] as HTMLElement[]) b.addEventListener('click', () => setLapTarget(b.dataset['l'] as LapTarget));
  label();
  st.lap = lap; st.setLapTarget = setLapTarget;                       // for testing
  st.lapStart = () => { lap.p = null; startLap(lap); lap.live = wrap(st.s - lap.start, lap.len) < 1; };   // Restart: a fresh lap, if at the line
  st.lapReset = () => { lap.done = []; lap.n = 1; };                 // New ride: the count starts again; the lap in progress carries on
  st.lapResult = () => lapResult(lap.done, best?.t ?? null);
}

/** Every frame after the ride has moved. gazeTurned: the head is turned, so the hood is not where the bars are. */
export function updateLaps(dt: number, gazeTurned: boolean): void {
  o.post.step(dt, lap.n);
  if (sayT > 0 && (sayT -= dt) <= 0) $('lapsay').classList.remove('on');
  const p = wrap(st.s - o.start, o.len);
  if (!st.stopped) {
    const ev = advanceLap(lap, p, dt, o.len), T = ev ? table() : null;
    if (ev?.kind === 'quarter' && T) say(quarterLine(ev.q, timeAt(T, p, o.len) - lap.t, targetName(lap.target), lap.t));
    if (ev?.kind === 'finish') {
      const prev = best?.t ?? null;
      say(finishLine(ev.t, prev, T && lap.target !== 'best' ? T[ln]! : null, lap.target, targetName(lap.target), ev.n));
      if (prev === null || ev.t < prev) { best = { t: +ev.t.toFixed(1), s: ev.splits.map(x => +x.toFixed(1)) }; saveBestLap(o.course, best); label(); }
      o.post.cross(); lapBell();
    }
  }
  const show = lap.target !== 'off' && lap.live, lg = $('lapgap');
  if ($('lapbar').hidden === show) $('lapbar').hidden = lg.hidden = !show;
  if (!show) return;
  $('lapfill').style.transform = `scaleX(${(p / o.len).toFixed(4)})`;
  if ((gapT -= dt) > 0) return;
  gapT = 1;                                                 // once a second, in whole seconds
  const name = targetName(lap.target), T = table(), g = gapLine(T ? timeAt(T, p, o.len) - lap.t : null, lap.t, name);
  $('lg-n').textContent = g.text; lg.classList.toggle('gold', g.gold); word = g.word;
  $('lg-l').textContent = g.word || name[0]!.toUpperCase() + name.slice(1);
  $('lg-t').textContent = `Lap ${lap.n} · ${clockTime(lap.t)}`;
  // never over the right-hand hood (a narrow window moves it up above the bars), nor over the map credit
  if (!gazeTurned) high = innerWidth - 30 - o.hoodX() < 150;
  lg.style.bottom = (high ? 132 : 26) + ($('credit').textContent ? $('credit').offsetHeight + 10 : 0) + 'px';
}
