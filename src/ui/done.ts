import { $ } from './dom';
import { st } from '../state';
import { setMenu, setClean, isClean } from './menu';
import { lastSaved } from './ride-log';
import { stravaStatus, stravaButton } from '../strava/strava';
import { toast } from './toast';
import { clockTime } from '../core/gap-text';


/** Stop ride: roll to a halt and show what you did. Keep riding carries on; New ride starts the numbers (and a new log
 *  entry) again. */
export function stopRide(): void {
  if (st.stopped) return;
  st.stopped = true; setMenu(false); if (isClean()) setClean(false);
  $('d-km').textContent = (st.dist / 1000).toFixed(st.dist < 99950 ? 2 : 1); $('d-time').textContent = clockTime(st.time);
  $('d-pw').textContent = String(st.time > 1 ? Math.round(st.work / st.time) : 0); $('d-up').textContent = String(Math.round(st.climb));
  $('tcx').hidden = st.track.length < 2;
  const verdict = st.pacerResult ? st.pacerResult() : ''; $('d-pacer').hidden = !verdict; $('d-pacer').textContent = verdict;
  // the ghost's verdict first (against the ghost you rode with), then whether this ride is the new ghost
  const spooked = st.ghostResult ? st.ghostResult() : '', best = st.keepGhost ? st.keepGhost() : false;
  const gtext = [spooked, best ? 'Your fastest ride here: it is your ghost now' : ''].filter(Boolean).join('. ');
  $('d-ghost').hidden = !gtext; $('d-ghost').textContent = gtext;
  const ltext = st.lapResult ? st.lapResult() : ''; $('d-laps').hidden = !ltext; $('d-laps').textContent = ltext;
  const gtx = st.groupResult?.() ?? ''; $('d-group').hidden = !gtx; $('d-group').textContent = gtx;
  $('done').hidden = false; $('resume').focus();
  // under the summary: what became of the ride ("Saved", "Will upload when online"), once it is known
  const line = $('d-save'); line.hidden = true;
  const strava = $('d-strava'); strava.replaceChildren();
  void st.saveRide?.().then(async text => {
    line.textContent = text; line.hidden = !text;
    // on the server: "Upload to Strava", if connected (without, the summary keeps only "Download .tcx")
    const saved = lastSaved;
    if (text !== 'Saved' || !saved || !(await stravaStatus()).connected || !st.stopped) return;
    strava.replaceChildren(stravaButton(saved.id, () => st.rideFile!(saved), null, 'strava'));
  });
}
export function resumeRide(): void { st.stopped = false; $('done').hidden = true; if (st.v < 3) st.v = 3; }

/** Save a ride file that started at t0 (ms). */
export function downloadTcx(xml: string, t0: number): void {
  const d = new Date(t0), two = (n: number) => String(n).padStart(2, '0');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.garmin.tcx+xml' }));
  a.download = `golden-hour-ride-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.tcx`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** Numbers at zero and a new log entry; the ride so far stays kept. */
function resetNumbers(): void {
  if (st.newRide) st.newRide();
  st.dist = st.time = st.work = st.climb = 0; st.track = []; st.sampled = -1;
  if (st.pacerReset) st.pacerReset();
  if (st.ghostReset) st.ghostReset();
  st.yearReset?.();
  if (st.lapReset) st.lapReset();
  st.groupReset?.();
}

let start0 = 0;
/** Restart: back to the course start with the numbers at zero, without loading the page, so the trainer stays connected.
 *  The ride so far is kept as Stop keeps it (ride log, or the server buffer when signed in; both take the ride before the
 *  first await, so the reset after does not touch it) and may become the ghost. The summary is skipped, so Strava is
 *  uploaded later from the ride log on the title screen. */
export function restartRide(): void {
  setMenu(false);
  if (!st.stopped) {                                         // a stopped ride was kept by Stop already
    st.stopped = true;                                       // saved as finished, not held back as a ride still going
    try { if (st.keepGhost) st.keepGhost(); void st.saveRide?.(); } finally { st.stopped = false; }
  }
  resetNumbers();
  st.s = start0; st.v = 6; st.lapStart?.(); st.tripRestart?.();
  resumeRide(); toast('Back to the start');
}

/** The summary's buttons, and Restart in the menu. rideFile: the ride as TCX, for "Download .tcx". */
export function initDone(rideFile: NonNullable<typeof st.rideFile>): void {
  st.rideFile = rideFile;                                    // for testing
  start0 = st.s;                                             // where the page put us, before riding
  $('tcx').addEventListener('click', () => { if (st.track.length >= 2) downloadTcx(rideFile(), st.track[0]![0]); });
  $('stop').addEventListener('click', stopRide);
  $('resume').addEventListener('click', resumeRide);
  $('again').addEventListener('click', () => { resetNumbers(); resumeRide(); });
  // the button asks once, so a stray tap mid-ride costs nothing
  const b = $('restart'); let t: ReturnType<typeof setTimeout> | undefined;
  const calm = () => { clearTimeout(t); b.textContent = 'Restart'; b.classList.remove('sure'); };
  b.addEventListener('click', () => { if (b.classList.contains('sure')) { calm(); restartRide(); } else { b.textContent = 'Restart now?'; b.classList.add('sure'); t = setTimeout(calm, 3500); } });
  st.restart = restartRide;                     // for the phone and the tests
}
