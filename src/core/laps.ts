/* Laps and the lap target, the sums and the words. A lap runs from the course's start point once round the loop (every
   course is a closed loop, Wienerwald included). Easy, Steady and Strong are riders at a fixed power whose lap is worked
   out by riding the course with the same speed sum as yours; My best is your own best lap. A lap with a jump in it
   (a skip, joining another rider, a restart) does not count. Kept out of core/opponents.ts: a target is a time table,
   not a rider on the road. */
import { speedFor } from './physics';
import { clockTime } from './gap-text';
import { signedGap } from './loop';

/** a split every LSTEP metres */
export const LSTEP = 25;
export const LEVELS = { easy: ['Easy', 130], steady: ['Steady', 170], strong: ['Strong', 240] } as const;
export type Level = keyof typeof LEVELS;
export type LapTarget = 'off' | Level | 'best';
export const isLevel = (k: unknown): k is Level => k === 'easy' || k === 'steady' || k === 'strong';
export const isTarget = (k: unknown): k is LapTarget => k === 'off' || k === 'best' || isLevel(k);
/** more than this in one frame is a jump, not riding (40 m/s for a 0.05 s frame is 2 m) */
export const JUMP = 20;

export const lapCount = (len: number): number => Math.ceil(len / LSTEP);

/** The time at every LSTEP m of a lap ridden at steady watts. slopes[i] is the road's slope LSTEP·i m past the start,
 *  for i = 0..lapCount. Two laps, keeping the second, so it starts at speed. */
export function levelTable(slopes: ArrayLike<number>, len: number, watts: number): number[] {
  const ln = lapCount(len), T = new Array<number>(ln + 1).fill(0);
  let v = 6;
  for (let pass = 0; pass < 2; pass++) {
    let p = 0, t = 0, next = 0;
    while (p < len) {
      while (next < ln && p >= next * LSTEP) T[next++] = t;
      v = speedFor(watts, slopes[Math.min(ln, Math.round(p / LSTEP))]!, v, 0.1);
      p += v * 0.1; t += 0.1;
    }
    T[ln] = t;
  }
  return T;
}

/** The time a table says for p metres into the lap. */
export function timeAt(T: readonly number[], p: number, len: number): number {
  const ln = lapCount(len), i = Math.min(ln - 1, Math.floor(p / LSTEP)), seg = i === ln - 1 ? len - i * LSTEP : LSTEP;
  return T[i]! + (T[i + 1]! - T[i]!) * Math.min(1, (p - i * LSTEP) / seg);
}

export interface BestLap { t: number; s: number[] }
export const isBestLap = (b: unknown, ln: number): b is BestLap =>
  !!b && typeof (b as BestLap).t === 'number' && Array.isArray((b as BestLap).s) && (b as BestLap).s.length === ln + 1 && (b as BestLap).s.every(Number.isFinite) && Number.isFinite((b as BestLap).t);

export interface Lap { live: boolean; n: number; t: number; p: number | null; splits: number[]; done: number[]; said: number }
/** live: the ride starts on the line; anywhere else the first lap starts at the first crossing */
export const newLap = (live: boolean): Lap => ({ live, n: 1, t: 0, p: null, splits: [0], done: [], said: 0 });
export const startLap = (lap: Lap): void => { lap.live = true; lap.t = 0; lap.splits = [0]; lap.said = 0; };

export type LapEvent = { kind: 'finish'; n: number; t: number; splits: number[] } | { kind: 'quarter'; q: number } | null;
/** Move the lap on to p metres past the line after dt seconds of riding. A finished lap starts the next one. */
export function advanceLap(lap: Lap, p: number, dt: number, len: number): LapEvent {
  if (lap.p === null) { lap.p = p; return null; }          // just restarted: pick the road up from here
  const d = signedGap(lap.p, p, len), crossed = p < lap.p - len / 2;
  lap.p = p;
  if (Math.abs(d) > JUMP) { lap.live = false; return null; }
  if (!lap.live) { if (crossed) startLap(lap); return null; }
  lap.t += dt;
  const ln = lapCount(len);
  if (crossed) {
    const t = lap.t, splits = lap.splits;
    while (splits.length < ln) splits.push(t);
    splits[ln] = t; lap.done.push(t);
    const n = lap.n++; startLap(lap);
    return { kind: 'finish', n, t, splits };
  }
  const i = Math.floor(p / LSTEP);
  while (lap.splits.length <= i && lap.splits.length < ln) lap.splits.push(lap.t);
  const q = Math.floor(p / len * 4);
  if (q > lap.said) { lap.said = q; if (q < 4) return { kind: 'quarter', q }; }
  return null;
}

export interface Say { a: string; b: string; gold: boolean; hold: number }
const secs = (x: number) => Math.max(1, Math.round(x)) + ' s';
const WHERE = ['', 'A quarter round', 'Halfway', 'Three quarters'];

/** The line at each quarter. gap: seconds ahead of the target (minus behind). */
export function quarterLine(q: number, gap: number, name: string, lapT: number): Say {
  const a = WHERE[q] ?? '', hold = 6;
  if (gap >= 1.5) return { a, b: `${secs(gap)} ahead of ${name}`, gold: true, hold };
  if (gap > -1.5) return { a, b: `Level with ${name}`, gold: true, hold };
  if (gap > -60) return { a, b: `${secs(-gap)} to find`, gold: false, hold };
  return { a, b: `${clockTime(lapT)} so far`, gold: false, hold };           // too far back to be worth counting
}

/** The gap at the bottom right: the size in whole seconds and the words for which side of name; quiet for the first 20 s
 *  of a lap and past a minute behind. */
export function gapLine(gap: number | null, lapT: number, name: string): { text: string; word: string; gold: boolean } {
  if (gap === null || lapT < 20 || gap < -60) return { text: '—', word: '', gold: false };
  const n = Math.round(gap);
  return { text: n ? Math.abs(n) + ' s' : '—', word: (n > 0 ? 'ahead of ' : n < 0 ? 'behind ' : 'level with ') + name, gold: n >= 0 };
}

/** The end of a lap is good news or no news. */
export function finishLine(t: number, prevBest: number | null, targetT: number | null, target: LapTarget, name: string, n: number): Say {
  if (target === 'off') return { a: `Lap ${n}`, b: clockTime(t), gold: false, hold: 6 };
  const good = prevBest === null ? 'Your first lap here' : t < prevBest ? `Your best here, by ${secs(prevBest - t)}`
    : targetT !== null && target !== 'best' && t < targetT ? `${secs(targetT - t)} inside ${name}` : '';
  return good ? { a: `Lap ${n} · ${clockTime(t)}`, b: good, gold: true, hold: 8 } : { a: `Lap ${n}`, b: clockTime(t), gold: false, hold: 8 };
}

/** The summary's line: the last eight laps and the best here. */
export const lapResult = (done: readonly number[], best: number | null): string =>
  done.length ? `Lap${done.length > 1 ? 's' : ''}: ${done.slice(-8).map(clockTime).join(' · ')}${best !== null ? `. Your best here: ${clockTime(best)}` : ''}` : '';

/** Who the target is, in a sentence. */
export const targetName = (target: LapTarget): string => target === 'best' ? 'your best' : isLevel(target) ? LEVELS[target][0] : '';

/** The note under the buttons. levelT: the chosen level's lap time. */
export function lapNote(target: LapTarget, levelT: number | null, bestT: number | null): string {
  return [isLevel(target) && levelT !== null ? `${LEVELS[target][0]} is a rider holding ${LEVELS[target][1]} watts all the way round, who laps here in ${clockTime(levelT)}.`
    : target === 'off' ? 'A rider at a steady power to race round the lap. Four times a lap you are told how you are doing.' : '',
  bestT !== null ? `Your best lap here is ${clockTime(bestT)}.` : ''].filter(Boolean).join(' ');
}

/** What each button says under its name: the watts that rider holds, or the time of your best lap. */
export const levelSub = (key: string, bestT: number | null): string => isLevel(key) ? LEVELS[key][1] + ' W' : key === 'best' && bestT !== null ? clockTime(bestT) : '';
