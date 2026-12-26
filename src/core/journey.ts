/** A journey (upstream plan 27): one long open road ridden over several days. The world's route is open, the ride closes it
 *  into a loop, and the journey never rides the closing stretch: it ends at `finish`, a little short of the route's last point.
 *  Pure: the DOM side (ui/journey.ts) renders the bar and banners and keeps the save in localStorage. */

export interface JourneyStage { at: number; name: string; note: string; water: string }
/** What is kept between rides: where the last ride stopped, how many rides, when it was done (0 if not), when it began, and
 *  where each day ended (metres along the road). */
export interface JourneySave { s: number; rides: number; done: number; began: number; ends: number[] }
export interface Trip { save: JourneySave; finish: number; stages: readonly JourneyStage[]; s0: number; replay: boolean; counted: boolean; stage: number; arrived: boolean; prev: number; last: number }
export type JourneyEvent = { kind: 'counted' } | { kind: 'stage'; k: number } | { kind: 'arrive' } | { kind: 'persist' };

export const ARRIVE_SHORT = 40, COUNT_AFTER = 1500, PERSIST_MS = 4000, LAST_FEW = 4000;

/** files.json of a journey: [key, type, url?] for each file. The key is what the world asks for; the url, if given, must be a
 *  path on this site (one leading /), so a journey can never make the page fetch from another host. */
export function fileList(json: unknown, base: string): [string, string, string][] {
  if (!Array.isArray(json)) throw new Error('files.json is not a list');
  return json.map(e => {
    const [key, type, url] = Array.isArray(e) ? e as unknown[] : [];
    if (typeof key !== 'string' || !key || typeof type !== 'string' || /^\/|\.\.|:|\/\//.test(key)) throw new Error('A bad entry in files.json');
    if (url !== undefined && (typeof url !== 'string' || !/^\/(?!\/)[^:\\\s]*$/.test(url) || url.includes('..') || new URL(url, 'http://own.invalid').host !== 'own.invalid')) throw new Error('A file in files.json is not on this site');
    return [key, type, url ?? base + key];
  });
}

/** Where you arrive: ARRIVE_SHORT metres before the ride's point nearest the route's end. P: the ride's evenly spaced points. */
export function finishOf(end: readonly number[], P: readonly { x: number; z: number }[], len: number): number {
  let bi = 0, bd = Infinity;
  for (let i = P.length - 1; i > 0; i--) { const d = (P[i]!.x - end[0]!) ** 2 + (P[i]!.z - end[2]!) ** 2; if (d < bd) { bd = d; bi = i; } }
  return bi * len / P.length - ARRIVE_SHORT;
}

/** The stage s metres along is in (stages sorted by at), or -1 before the first. */
export const stageAt = (stages: readonly { at: number }[], s: number): number => { let k = -1; for (let i = 0; i < stages.length; i++) if (s >= stages[i]!.at) k = i; return k; };

/** A save read back from localStorage, or a fresh journey. */
export function readSave(raw: string | null, now: number): JourneySave {
  let o: Partial<JourneySave> | null = null;
  try { o = JSON.parse(raw ?? 'null') as Partial<JourneySave> | null; } catch { /* damaged: begin again */ }
  const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!o || typeof o !== 'object' || !n(o.s)) return { s: 0, rides: 0, done: 0, began: now, ends: [] };
  return { s: o.s!, rides: n(o.rides) ? Math.floor(o.rides!) : 0, done: n(o.done) ? o.done! : 0, began: n(o.began) ? o.began! : now,
    ends: Array.isArray(o.ends) ? o.ends.map(v => n(v) ? v as number : 0) : [] };
}

/** Where a ride begins: where the last stopped (never quite at the finish), or the last few km once the journey is done. */
export const startOf = (save: JourneySave, finish: number): number => Math.max(0, Math.min(save.done ? finish - LAST_FEW : save.s, finish - 30));

export function newTrip(save: JourneySave, finish: number, stages: readonly JourneyStage[], s0: number): Trip {
  const sorted = stages.slice().sort((a, b) => a.at - b.at);
  return { save, finish, stages: sorted, s0, replay: !!save.done, counted: false, stage: stageAt(sorted, s0), arrived: false, prev: s0, last: 0 };
}

/** Start the trip again from s (a new journey, or the last few km once more). */
export function begin(t: Trip, s: number): void { t.s0 = t.prev = Math.max(0, Math.min(s, t.finish - 30)); t.replay = !!t.save.done; t.stage = stageAt(t.stages, t.s0); t.arrived = false; }

const endDay = (t: Trip, s: number) => { if (t.counted) t.save.ends[t.save.rides - 1] = s; };

/** One frame: s is where the rider is now (now: a monotonic ms clock for the save timer; date: epoch ms, kept in the save).
 *  The day counts once 1.5 km are ridden; entering a stage, arriving (at the finish, or wrapping round from near it) and
 *  saving (at most every 4 s) are told back as events. Riding the last few km again (replay) counts no day and moves no save. */
export function stepJourney(t: Trip, s: number, now: number, date = Date.now()): JourneyEvent[] {
  if (t.arrived) return [];
  const ev: JourneyEvent[] = [];
  if (s >= t.finish || (t.prev > t.finish - 500 && s < 500)) {           // past the end the road would wrap back to the start
    t.arrived = true; t.stage = t.stages.length - 1;
    if (t.replay) return [{ kind: 'arrive' }];
    t.save.s = t.finish; t.save.done = date;
    if (!t.counted) { t.counted = true; t.save.rides++; ev.push({ kind: 'counted' }); }
    endDay(t, t.finish);
    return [...ev, { kind: 'arrive' }, { kind: 'persist' }];
  }
  t.prev = s;
  if (!t.counted && !t.replay && s - t.s0 > COUNT_AFTER) { t.counted = true; t.save.rides++; ev.push({ kind: 'counted' }); }
  const k = stageAt(t.stages, s); if (k !== t.stage) { t.stage = k; ev.push({ kind: 'stage', k }); }
  if (!t.replay && now - t.last > PERSIST_MS) { t.last = now; t.save.s = s; endDay(t, s); ev.push({ kind: 'persist' }); }
  return ev;
}

/** The page is going: keep where the rider is (unless the journey is done). */
export function leave(t: Trip, s: number): void { if (!t.save.done) { t.save.s = Math.min(s, t.finish); endDay(t, t.save.s); } }

/** ["Day 3", " · 41.2 of 99 km · The pass"] */
export function barText(t: Trip, s: number): [string, string] {
  const at = (Math.min(s, t.finish) / 1000).toFixed(1);
  return [`Day ${dayOf(t)}`, ` · ${at} of ${Math.round(t.finish / 1000)} km` + (t.stage >= 0 ? ' · ' + t.stages[t.stage]!.name : '')];
}
/** Which day of the journey this ride is. */
export const dayOf = (t: Trip): number => t.save.rides + (t.counted ? 0 : 1);
