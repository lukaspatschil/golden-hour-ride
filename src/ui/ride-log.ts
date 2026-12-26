import { $, el } from './dom';
import { courseById, type CourseEntry } from '../course/registry';
import { st } from '../state';
import { loadLog, saveLogRide, clearLog, LOG_MIN, type LogRide } from '../storage/log';
import { putPending, allPending, type Pending } from '../storage/pending';
import { client } from '../net/client';
import { buffering, storedUserId } from '../net/auth';
import { flush, recent, holdRide, releaseRide } from '../net/rides';
import { setStatus } from './status-dot';
import { report } from '../diag/ring';
import type { TrackPoint } from '../export/tcx';

/* The ride, kept. Signed in, it goes into the upload buffer every 30 s and at Stop, and from there to the server.
   Signed out (or with no server), it goes into this browser's ride log as before M7. Rides under 100 m are not kept. */

// Signed in: this ride's id, and where it began in the ride's numbers. Once a stopped ride is on the server it cannot
// change, so riding on after that starts a new ride from the stop.
let id = crypto.randomUUID(), course: CourseEntry, logRide: LogRide | null = null;
/** Start time of this ride's entry in the local log (signed out), which the buffer takes over at sign-in. */
export const currentLogRide = (): string | undefined => logRide?.t;
/** The ride last saved to the server from this page, for "Upload to Strava" on the summary. */
export let lastSaved: { id: string; track: TrackPoint[]; time: number; dist: number } | null = null;
let base = { time: 0, dist: 0, work: 0, climb: 0, n: 0 };
const mark = () => ({ time: st.time, dist: st.dist, work: st.work, climb: st.climb, n: st.track.length });

// Your worlds (plan 26) live only in this browser, so their rides do too: never uploaded, kept in the local log. So does a
// journey (plan 27) or the downhill challenge (plan 28): its progress is local, and the server and title screen know no such course.
const server = () => buffering() && !/^(world|journey|challenge)-/.test(course.id);
const regionOf = (c: string) => c.startsWith('world-') ? 'Your world' : c.startsWith('journey-') ? 'Highland journey' : c.startsWith('challenge-') ? 'Downhill challenge' : courseById(c).region;

function entry(): Pending | null {
  const rows = st.track.slice(base.n), dist = st.dist - base.dist;
  if (dist < LOG_MIN || !rows.length) return null;
  const dur = Math.round(st.time - base.time), work = st.work - base.work;
  return { id, uid: storedUserId(), track: { v: 1, rows }, row: {
    id, course_id: course.id, course_version: course.version, started_at: new Date(rows[0]![0]).toISOString(),
    duration_s: dur, distance_m: Math.round(dist), work_kj: Math.round(work) / 1000, climb_m: Math.round(st.climb - base.climb),
    avg_w: dur ? Math.round(work / dur) : null, has_hr: rows.some(r => r[8] != null), has_cadence: rows.some(r => r[9] != null),
  } };
}

/** Signed in: buffer this ride, then send what waits; a ride still going stays back.
 *  'sent', 'waiting' or '' (nothing to keep, or signed out). */
export async function sync(): Promise<'sent' | 'waiting' | ''> {
  if (!client || !server()) return '';
  const e = entry(), stopped = st.stopped, at = mark(), mine = id;
  if (stopped) releaseRide(mine); else holdRide(mine);   // a stopped ride may go; one being ridden stays with this tab
  if (e && !await putPending(e)) return 'waiting';
  const r = await flush(client, stopped ? undefined : mine);
  setStatus(r.ok, r.left);
  if (!e || !stopped) return '';
  if ((await allPending()).some(p => p.id === mine)) return 'waiting';
  lastSaved = { id: mine, track: e.track.rows as TrackPoint[], time: e.row.duration_s, dist: e.row.distance_m };
  if (id === mine) { id = crypto.randomUUID(); base = at; holdRide(id); }
  return 'sent';
}

/** The ride log panel, and saving the ride. */
export function initRideLog(entryOf: CourseEntry): void {
  course = entryOf;
  const ride: LogRide = { t: new Date().toISOString(), c: course.id, m: 0, s: 0 };
  logRide = ride; holdRide(id);
  let last = performance.now(), ok = true;
  const save = () => {                                           // signed out: the browser's ride log
    const now = performance.now();
    if (!document.hidden && !st.stopped) ride.s += Math.min(10, (now - last) / 1000);
    last = now; ride.m = Math.round(st.dist);
    if (ride.m < LOG_MIN || server()) return;
    ok = saveLogRide(ride);
  };
  st.saveRide = async () => {
    if (!server()) { save(); return ''; }
    const r = await sync();
    return r === 'sent' ? 'Saved' : r === 'waiting' ? 'Will upload when online' : '';
  };
  st.newRide = () => {                                           // the ride so far stays kept; a new one begins
    save(); ride.t = new Date().toISOString(); ride.s = 0; ride.m = 0; last = performance.now();
    releaseRide(id); id = crypto.randomUUID(); holdRide(id); base = { time: 0, dist: 0, work: 0, climb: 0, n: 0 };
  };
  const km = (m: number) => (m / 1000).toFixed(m < 99950 ? 1 : 0), box = $('log'), btn = $('logbtn');
  const day = (t: string) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const mins = (s: number) => s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.round(s % 3600 / 60) + ' min';
  const total = (n: string, what: string) => { const d = el('div'); d.append(el('b', n), el('span', what)); return d; };
  // signed in: the rides on the server and those waiting, oldest first, without this one
  const kept = async (): Promise<(LogRide & { strava?: boolean })[]> => {
    const asLog = (r: { id: string; started_at: string; course_id: string; distance_m: number; duration_s: number; strava_activity_id?: number | null }) =>
      ({ id: r.id, t: r.started_at, c: r.course_id, m: r.distance_m, s: r.duration_s, strava: !!r.strava_activity_id });
    const waiting = (await allPending()).map(p => asLog(p.row));
    let server: ReturnType<typeof asLog>[] = [];
    try { server = (await recent(client!, 300)).map(asLog); } catch (err) { report('upload', err); }
    return [...server, ...waiting.filter(w => !server.some(s => s.id === w.id))]
      .filter(r => r.id !== id).sort((a, b) => a.t.localeCompare(b.t));
  };
  const draw = async () => {
    const net = server(), all: (LogRide & { strava?: boolean })[] = net ? await kept() : loadLog().filter(r => r.t !== ride.t);
    const now = net ? { t: new Date(st.track[base.n]?.[0] ?? Date.now()).toISOString(), m: Math.round(st.dist - base.dist), s: st.time - base.time }
      : { t: ride.t, m: Math.round(st.dist), s: ride.s };
    if (now.m >= LOG_MIN) all.push({ ...now, c: course.id });
    const today = new Date().toDateString(), sum = (f: (r: LogRide) => boolean) => all.filter(f).reduce((a, r) => a + r.m, 0);
    const tot = el('div', undefined, 'tot');
    tot.append(total(km(sum(r => new Date(r.t).toDateString() === today)), 'km today'), total(km(sum(() => true)), 'km in total'), total(String(all.length), 'rides'));
    const parts: HTMLElement[] = [el('h3', 'Ride log'), tot];
    const rows = all.slice(-10).reverse().map(r => {
      const tr = el('tr');
      tr.append(el('td', day(r.t)), el('td', regionOf(r.c), 'muted'), el('td', mins(r.s), 'muted'), el('td', km(r.m) + ' km'), el('td', r.strava ? '✓' : '', 'muted'));
      if (r.strava) tr.title = 'On Strava';
      return tr;
    });
    if (rows.length) { const table = el('table'); table.append(...rows); parts.push(table); }
    else parts.push(el('div', 'Rides appear here after the first 100 m.', 'muted'));
    if (!ok) { const warn = el('div', 'This browser is not letting the page save, so the log will not be kept.', 'muted'); warn.style.marginTop = '8px'; parts.push(warn); }
    if (all.length && !net) {
      const clear = el('button', 'Clear log'); clear.id = 'logclear';
      clear.onclick = () => { if (confirm('Delete the whole ride log from this browser?')) { clearLog(); st.dist = 0; ride.s = 0; void draw(); } };
      parts.push(clear);
    }
    box.replaceChildren(...parts);
  };
  btn.onclick = () => { box.hidden = !box.hidden; btn.classList.toggle('on', !box.hidden); if (!box.hidden) void draw(); };
  setInterval(() => { save(); if (!box.hidden) void draw(); }, 5000);
  setInterval(() => { if (buffering()) void sync(); }, 30_000);   // also retries what waits (the spec asks for 60 s)
  addEventListener('online', () => void sync());
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', save);
}
