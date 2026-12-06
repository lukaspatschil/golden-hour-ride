// Strava (CUJ 5): connect once, then "Upload to Strava" per ride. Everything goes through the edge functions
// strava-connect and strava-upload; the tokens never reach the page. Strava is optional: any failure here leaves the
// ride saved and "Download .tcx" working.
import { client } from '../net/client';
import { onSignedOut } from '../net/auth';
import { loadTrack } from '../net/rides';
import { report } from '../diag/ring';
import { rideToTcx, type TcxCourse, type TrackPoint } from '../export/tcx';
import { latLonAt, latLonAlong } from '../course/route';
import { loadCourse, type CourseFile } from '../course/format';
import { courseById } from '../course/registry';
import { line, type Road } from '../scene/road';
import { el } from '../ui/dom';
import { toast } from '../ui/toast';

const STATE_KEY = 'golden-hour-ride-strava-state';
const MAX_BYTES = 5 * 1024 * 1024;

/** The ride file's positions for a course: the true ones where it has them, none for an invented course. */
export function tcxCourse(name: string, f: CourseFile, road: Road): TcxCourse {
  const { lat, lon, s } = f.route;
  return { name, latLonAt: f.origin ? x => latLonAt(road, f.origin!, x) : lat && lon ? x => latLonAlong({ s, lat, lon }, road.len, x) : undefined };
}

/** A ride on the server as TCX, its course loaded for the positions. */
export async function tcxOfRecord(r: { course_id: string; track_path: string; duration_s: number; distance_m: number }): Promise<string> {
  const entry = courseById(r.course_id), [c, t] = await Promise.all([loadCourse(entry), loadTrack(client!, r)]);
  return rideToTcx({ track: t.rows as TrackPoint[], time: r.duration_s, dist: r.distance_m }, tcxCourse(entry.name, c.file, line(c.file)));
}

/** The error text an edge function sent, or the error's own. */
async function why(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  try { if (ctx) return ((await ctx.json()) as { error?: string }).error ?? 'failed'; } catch { /* no JSON: the message below */ }
  return (error as Error).message || 'failed';
}
async function call<T>(name: string, body: object | FormData): Promise<T> {
  const { data, error } = await client!.functions.invoke(name, { body });
  if (error) throw new Error(await why(error));
  return data as T;
}

export interface StravaStatus { connected: boolean; available: boolean }
let status: Promise<StravaStatus> | null = null;
onSignedOut(() => { status = null; });
/** Is this rider connected (asked once per page, or after connecting)? A server that cannot say means no. */
export function stravaStatus(): Promise<StravaStatus> {
  if (!client) return Promise.resolve({ connected: false, available: false });
  status ??= call<StravaStatus>('strava-connect', { action: 'status' }).catch(err => { report('strava', err); status = null; return { connected: false, available: false }; });
  return status;
}

/** To Strava's consent page; it sends the rider back to /?strava=callback. */
export async function connectStrava(): Promise<void> {
  const { url, state } = await call<{ url: string; state: string }>('strava-connect', { action: 'start' });
  sessionStorage.setItem(STATE_KEY, state);
  location.assign(url);
}

/** Back from Strava (?strava=callback&code&state&scope): check the state, hand the code to the server, clean the URL.
 *  null when this is not a return from Strava, else what to tell the rider. */
export async function finishConnect(): Promise<string | null> {
  const p = new URLSearchParams(location.search);
  if (p.get('strava') !== 'callback') return null;
  history.replaceState(null, '', location.pathname);
  const want = sessionStorage.getItem(STATE_KEY), code = p.get('code'), state = p.get('state');
  sessionStorage.removeItem(STATE_KEY);
  if (p.get('error') || !code || !want || state !== want) return 'Strava not connected';
  try {
    await call('strava-connect', { action: 'callback', code, state, scope: p.get('scope') ?? '' });
    status = null;
    return 'Strava connected';
  } catch (err) { report('strava', err); return 'Strava not connected: ' + (err as Error).message; }
}

type Upload = { status: 'done'; activity_id: number } | { status: 'processing' };
/** Send a ride (the server's ride id and its TCX) to Strava. Asking again after "processing" goes on with that upload. */
export async function uploadRide(rideId: string, tcx: string): Promise<Upload> {
  const gz = await new Response(new Blob([tcx]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
  if (gz.size > MAX_BYTES) throw new Error('ride file over 5 MB');
  const form = new FormData();
  form.set('ride_id', rideId); form.set('file', gz, rideId + '.tcx.gz');
  return call<Upload>('strava-upload', form);
}

const done = (activity: number) => {
  const a = el('a', 'On Strava ✓', 'strava-done');
  a.href = 'https://www.strava.com/activities/' + activity; a.target = '_blank'; a.rel = 'noopener';
  return a;
};
/** "Upload to Strava" for one ride, showing how it went; the tick and a link once it is there. */
export function stravaButton(rideId: string, tcx: () => Promise<string> | string, activity: number | null, id?: string): HTMLElement {
  if (activity) return done(activity);
  const b = el('button', 'Upload to Strava'); b.type = 'button'; if (id) b.id = id;
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Uploading…';
    try {
      const r = await uploadRide(rideId, await tcx());
      if (r.status === 'done') { b.replaceWith(done(r.activity_id)); return; }
      b.textContent = 'Strava is busy, check again';
    } catch (err) {
      report('strava', err); toast((err as Error).message);             // e.g. "Strava rate limit, try again later"
      b.textContent = 'Upload failed, try again'; b.title = (err as Error).message;
      if (/connect again|not connected/.test((err as Error).message)) status = null;
    }
    b.disabled = false;
  };
  return b;
}

/** "Connect Strava" (or that it is connected) for the profile; nothing when the server has no Strava app. */
export function stravaProfile(box: HTMLElement): void {
  void stravaStatus().then(s => {
    if (s.connected) { box.replaceChildren(el('span', 'Strava connected ✓', 'muted')); return; }
    if (!s.available) { box.replaceChildren(); return; }
    const b = el('button', 'Connect Strava'); b.id = 't-strava'; b.type = 'button';
    b.onclick = () => { b.disabled = true; connectStrava().catch(err => { report('strava', err); b.disabled = false; b.textContent = 'Strava not reachable, try again'; }); };
    box.replaceChildren(b);
  });
}
