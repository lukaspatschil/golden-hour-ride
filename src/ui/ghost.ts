/* Ghost: your fastest ride on this course, ridden again beside you. Every ride is traced as its distance at each whole
   second. When you stop (or leave) after at least five minutes, and the ride was faster on average than the ghost kept
   for this course, it becomes the new ghost (kept in this browser). Turned on, the ghost sets off beside you and replays
   that ride second by second. Like the pacer it is kept as a gap, so skipping along the course carries it with you, and
   it waits while you are stopped. */
import { $ } from './dom';
import { st } from '../state';
import { GHOST_MAX, ghostKmh, shouldKeep, replay, ghostResult, type GhostRide } from '../core/ghost-rules';
import { gapSecs } from '../core/gap-text';
import { loadGhost, saveGhost } from '../storage/ghost';
import { client } from '../net/client';
import { signedIn, buffering } from '../net/auth';
import { bestGhost } from '../net/rides';
import { place, type Rider } from '../scene/riders';
import { pacer } from './pacer';
import type { Route } from '../course/route';
import type * as THREE from 'three';

export const ghost = { on: false, rec: null as GhostRide | null, t0: 0, d0: 0, gap: 0, secs: 0, done: false };
const trace: number[] = [];                              // this ride: metres ridden at second 0, 1, 2, ...
let traceId = new Date().toISOString();                  // which ride the trace is, so leaving the tab mid-ride and stopping later updates one ghost
let best: GhostRide | null = null, course = '', rider: Rider;
export const hasGhost = (): boolean => !!best;

const label = () => {
  const b = $<HTMLButtonElement>('ghost');
  b.disabled = !best && !ghost.on;
  b.textContent = ghost.on ? 'Ghost: on' : best ? 'Ghost: ' + ghostKmh(best.d).toFixed(1) + ' km/h' : 'Ghost: none yet';
  b.classList.toggle('on', ghost.on);
  b.title = best
    ? `Your fastest ride here (${Math.round((best.d.length - 1) / 60)} min on ${new Date(best.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}), ridden again beside you. Beat it and your ride becomes the ghost.`
    : 'Ride here for five minutes or more, then stop, and your fastest ride comes back as a see-through rider to race.';
};
// keep this ride as the ghost if it is long enough and faster than the one kept; true when it was
const keepGhost = () => {
  if (!shouldKeep(trace, best, !!best && best.t === traceId)) return false;   // same ride: keep the longer trace of it
  best = { t: traceId, d: trace.slice() };
  if (!buffering()) saveGhost(course, best);           // signed in, the ride itself is kept, and the ghost comes from it
  label(); return true;
};
export function setGhost(on: boolean): string {
  ghost.on = on && !!best;
  if (ghost.on) { ghost.rec = best; ghost.t0 = st.time; ghost.d0 = st.dist; ghost.gap = 0; ghost.secs = 0; ghost.done = false; }
  rider.rig.visible = ghost.on;
  label();
  return ghost.on ? 'Ghost on' : 'Ghost off';
}

/** The ghost to race: signed in, the best ride on the server or waiting to upload; otherwise the one kept here. */
export async function reloadGhost(): Promise<void> {
  const g = client && signedIn() ? await bestGhost(client, course) : loadGhost(course);
  if (g) best = g;
  label();
}

export function initGhost(r: Rider, courseId: string): void {
  rider = r; course = courseId; best = signedIn() ? null : loadGhost(course);
  addEventListener('pagehide', keepGhost);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keepGhost(); });
  $('ghost').addEventListener('click', () => setGhost(!ghost.on));
  label();
  st.ghost = ghost; st.setGhost = setGhost; st.keepGhost = keepGhost; st.trace = trace;   // for testing
  st.ghostReset = () => { trace.length = 0; traceId = new Date().toISOString(); if (ghost.on) setGhost(true); };
  st.ghostResult = () => ghostResult(ghost, st.time - ghost.t0);
}

/** Trace this ride, move the ghost on, and put it on the road. */
export function updateGhost(road: Route<THREE.Vector3>, dt: number): void {
  if (!st.stopped) while (trace.length <= st.time && trace.length <= GHOST_MAX) trace.push(Math.round(st.dist * 10) / 10);
  if (!ghost.on || ghost.done || !ghost.rec) return;
  const now = replay(ghost.rec.d, st.time - ghost.t0);
  if (!now) { ghost.done = true; rider.rig.visible = false; return; }   // its ride has run out
  ghost.gap = now.dist - (st.dist - ghost.d0);
  ghost.secs = gapSecs(ghost.gap, st.v, now.v);
  if (!st.stopped && now.v > 0.3) { rider.crank += dt * Math.PI * 2 * 85 / 60; rider.pedal(); }
  road.at(st.s + ghost.gap, rider.pose);
  place(rider, st.lane + (pacer.on ? 1.6 : 0.9));   // the pacer's line, or beside it when both ride
}
