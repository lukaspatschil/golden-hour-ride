/* Pacer: a computer rider who holds a steady power on the same road. The pacer is kept as a gap in metres from you
   (plus = up the road), so skipping along the course carries them with you. Their speed comes from the same sum as
   yours. Their watts sit under the gap, bottom left; the amber jersey is the only marker on the road. */
import { $ } from './dom';
import { st } from '../state';
import { stepPacer, pacerResult, pacerWatts, type Pacer } from '../core/pacer';
import { place, type Rider } from '../scene/riders';
import { LANE } from '../scene/cockpit';
import type { Route } from '../course/route';
import type * as THREE from 'three';

export const pacer: Pacer & { set: boolean } = { on: false, watts: 180, pw: 180, v: 6, gap: 0, wait: true, secs: 0, set: false };
let rider: Rider;

const label = () => { $('h-pw2').textContent = 'pacer · ' + pacer.watts + ' W'; $('pacer').textContent = pacer.on ? 'Pacer: ' + pacer.watts + ' W' : 'Pacer: off'; $('pacer').classList.toggle('on', pacer.on); };
export function setPacer(on: boolean): void {
  pacer.on = on;
  if (on) {                                                // they start beside you, at your speed; the first time, at about your own effort
    if (!pacer.set) { pacer.set = true; pacer.watts = pacerWatts(st.time > 60 ? st.work / st.time : st.power); }
    pacer.gap = 6; pacer.v = st.v; pacer.pw = pacer.watts; pacer.secs = 0;   // a bike length or two up the road, where you can see them
  }
  rider.rig.visible = on;
  label();
}
const setWatts = (w: number) => { pacer.watts = pacerWatts(w); pacer.set = true; label(); };

export function initPacer(r: Rider): void {
  rider = r;
  $('pacer').addEventListener('click', () => setPacer(!pacer.on));
  $('pless').addEventListener('click', () => setWatts(pacer.watts - 10));
  $('pmore').addEventListener('click', () => setWatts(pacer.watts + 10));
  for (const b of [...$('pwait').children] as HTMLElement[]) b.addEventListener('click', () => { pacer.wait = b.dataset['wait'] === '1'; for (const c of $('pwait').children) c.classList.toggle('on', c === b); });
  st.pacer = pacer; st.setPacer = setPacer;                  // for testing, and the phone shifter
  st.pacerReset = () => { if (pacer.on) setPacer(true); };
  st.pacerResult = () => pacerResult(pacer, st.dist);
}

/** Move the pacer on by dt and put them on the road. */
export function updatePacer(road: Route<THREE.Vector3>, dt: number): void {
  if (!pacer.on) return;
  const pp = road.at(st.s + pacer.gap, rider.pose);
  if (!st.stopped) {
    stepPacer(pacer, pp.t.y, st.v, dt);
    rider.crank += dt * Math.PI * 2 * 85 / 60; rider.pedal();
  }
  road.at(st.s + pacer.gap, pp);
  place(rider, LANE + 0.9);   // a little nearer the middle of the road than you, so you can ride past
}
