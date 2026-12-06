// A Supabase in the test, for the `gate` project: the gate build points at FAKE_URL, and page.route answers it from a
// store the test can read and change. No network, no Docker. The `net` project uses the real one (fixtures/supabase.ts).
import { gzipSync } from 'node:zlib';
import type { Page, Route, WebSocketRoute } from '@playwright/test';

export const FAKE_URL = 'http://fake-supabase.invalid';
export const STRAVA_URL = 'https://www.strava.com';
export const AUTH_KEY = 'golden-hour-ride-auth';
export const USER = { id: '00000000-0000-4000-8000-0000000000a1', email: 'anna@example.com' };
export const PASSWORD = 'pedal-hard';

export interface FakeRide { id: string; course_id: string; started_at: string; duration_s: number; distance_m: number; track_path: string; [k: string]: unknown }
export interface FakeServer {
  rides: FakeRide[];
  tracks: Map<string, Buffer>;
  profile: { id: string; display_name: string; jersey: number };
  /** every call answers 503 */
  down: boolean;
  /** Realtime: the page's sockets, who is on `riders` (presence entries by uid), and the positions the page sent */
  sockets: Set<WebSocketRoute & { topics: Map<string, string> }>;
  presence: Record<string, object>;
  /** other riders' profiles, as `profiles` holds them */
  others: { id: string; display_name: string; jersey: number }[];
  sent: Record<string, unknown>[];
  /** the edge functions strava-connect and strava-upload: connected or not, the state handed out, the rides uploaded */
  strava: { connected: boolean; state: string; uploads: string[]; limited: number };
}

export const newFakeServer = (): FakeServer => ({ rides: [], tracks: new Map(), profile: { id: USER.id, display_name: 'anna', jersey: 1 }, down: false,
  sockets: new Set(), presence: {}, sent: [], others: [], strava: { connected: false, state: '', uploads: [], limited: 0 } });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: USER.id, email: USER.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, role: 'authenticated', aud: 'authenticated', exp })}.fake`;
  return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'fake-refresh', user };
}
/** localStorage holding a signed-in session, as supabase-js keeps it: login(page) without the round trip. */
export const sessionStorageItems = (): Record<string, string> => ({ [AUTH_KEY]: JSON.stringify(session()) });

// the app is on another origin, so every answer carries CORS headers, as Kong's do
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const reply = (route: Route, status: number, body?: string | Buffer, contentType?: string) => route.fulfill({ status, headers: CORS, body, contentType });
const json = (route: Route, body: unknown, status = 200) => reply(route, status, JSON.stringify(body), 'application/json');

/** Answer every request to FAKE_URL from the store. */
export async function routeFakeSupabase(page: Page, s: FakeServer): Promise<void> {
  await page.route(FAKE_URL + '/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname, method = req.method();
    if (method === 'OPTIONS') return reply(route, 204);
    if (s.down) return json(route, { message: 'Service Unavailable' }, 503);
    if (path === '/auth/v1/token') {
      if (url.searchParams.get('grant_type') === 'refresh_token') return json(route, session());
      const { email, password } = req.postDataJSON() as { email: string; password: string };
      return email === USER.email && password === PASSWORD ? json(route, session())
        : json(route, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    }
    if (path === '/auth/v1/user') return json(route, session().user);
    if (path === '/auth/v1/logout') return reply(route, 204);
    if (path === '/rest/v1/profiles') {
      if (method === 'PATCH') { Object.assign(s.profile, req.postDataJSON()); return reply(route, 204); }
      const ids = url.searchParams.get('id')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',');
      if (ids) return json(route, [s.profile, ...s.others].filter(p => ids.includes(p.id)));
      const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
      return json(route, single ? s.profile : [s.profile]);
    }
    if (path === '/rest/v1/rides') {
      if (method === 'POST') {
        const row = req.postDataJSON() as FakeRide;
        if (!s.rides.some(r => r.id === row.id)) s.rides.push({ ...row, avg_mps: row.distance_m / row.duration_s, strava_activity_id: null });
        return reply(route, 201);
      }
      const course = url.searchParams.get('course_id')?.replace(/^eq\./, ''), limit = +(url.searchParams.get('limit') ?? 1000);
      const id = url.searchParams.get('id')?.replace(/^eq\./, '');
      const rows = s.rides.filter(r => (!course || r.course_id === course) && (!id || r.id === id)).sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, limit);
      return json(route, rows);
    }
    if (path === '/functions/v1/strava-connect') {
      const b = req.postDataJSON() as { action: string; code?: string; state?: string };
      if (b.action === 'status') return json(route, { connected: s.strava.connected, available: true });
      if (b.action === 'start') {
        s.strava.state = 'state-' + Date.now();
        return json(route, { url: `${STRAVA_URL}/oauth/authorize?scope=activity:write,activity:read&state=${s.strava.state}`, state: s.strava.state });
      }
      if (b.state !== s.strava.state || b.code !== 'fake-code') return json(route, { error: 'bad state' }, 403);
      s.strava.connected = true; return json(route, { connected: true });
    }
    if (path === '/functions/v1/strava-upload') {
      const id = (req.postDataBuffer() ?? Buffer.alloc(0)).toString('latin1').match(/name="ride_id"\r\n\r\n([0-9a-f-]{36})/)?.[1];
      const ride = s.rides.find(r => r.id === id);
      if (!ride) return json(route, { error: 'not your ride' }, 403);
      if (!s.strava.connected) return json(route, { error: 'Strava not connected' }, 409);
      if (s.strava.limited > 0) { s.strava.limited--; return json(route, { error: 'Strava rate limit, try again later' }, 429); }
      if (!ride['strava_activity_id']) { s.strava.uploads.push(ride.id); ride['strava_activity_id'] = 9000 + s.strava.uploads.length; }
      return json(route, { status: 'done', activity_id: ride['strava_activity_id'] });
    }
    const obj = path.match(/^\/storage\/v1\/object\/(?:authenticated\/)?tracks\/(.+)$/);
    if (obj) {
      const key = decodeURIComponent(obj[1]!);
      if (method === 'GET') return s.tracks.has(key) ? reply(route, 200, s.tracks.get(key)!, 'application/gzip') : json(route, { message: 'not found' }, 400);
      s.tracks.set(key, req.postDataBuffer() ?? Buffer.alloc(0));
      return json(route, { Key: 'tracks/' + key });
    }
    return json(route, { message: 'not faked: ' + method + ' ' + path }, 404);
  });
}

/** A finished ride on the fake server, with its track, as the app would have uploaded it. */
export function addRide(s: FakeServer, id: string, course: string, startedAt: string, seconds: number, mps: number): void {
  const t0 = Date.parse(startedAt), rows = Array.from({ length: seconds + 1 }, (_, i) => [t0 + i * 1000, 0, 0, 0, i * mps, mps, 200, i * mps, null, null]);
  const path = `${USER.id}/${id}.json.gz`;
  s.tracks.set(path, gzipSync(JSON.stringify({ v: 1, rows })));
  s.rides.push({ id, course_id: course, course_version: 1, started_at: startedAt, duration_s: seconds, distance_m: seconds * mps, work_kj: 0, climb_m: 0,
    avg_w: 200, has_hr: false, has_cadence: false, track_path: path, avg_mps: mps, strava_activity_id: null });
}

// Realtime as supabase-js 2.120 speaks it (vsn 2.0.0): JSON arrays [join_ref, ref, topic, event, payload] both ways,
// except a broadcast the page sends, which is binary; the JSON part of it is all the fake reads. Frames as recorded
// from the local Supabase.
type Frame = [string | null, string | null, string, string, unknown];
const push = (ws: WebSocketRoute, f: Frame) => ws.send(JSON.stringify(f));
const metas = (s: FakeServer, uids: string[]) => Object.fromEntries(uids.map(u => [u, { metas: [{ phx_ref: 'ref-' + u, ...s.presence[u] }] }]));

/** Answer the page's Realtime socket from the store. */
export async function routeFakeRealtime(page: Page, s: FakeServer): Promise<void> {
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, raw => {
    const ws = Object.assign(raw, { topics: new Map<string, string>() });
    s.sockets.add(ws);
    ws.onClose(() => s.sockets.delete(ws));
    ws.onMessage(msg => {
      if (typeof msg !== 'string') {                   // a position, binary: its JSON payload is the tail
        const text = msg.toString('utf8'), at = text.indexOf('{"v"');
        if (at >= 0) s.sent.push(JSON.parse(text.slice(at)) as Record<string, unknown>);
        return;
      }
      const [jr, ref, topic, event] = JSON.parse(msg) as Frame;
      const ok = (response: object = {}) => push(ws, [jr, ref, topic, 'phx_reply', { status: 'ok', response }]);
      if (event === 'phx_join') {
        ws.topics.set(topic, jr!); ok({ postgres_changes: [] });
        if (topic === 'realtime:riders') push(ws, [jr, null, topic, 'presence_state', metas(s, Object.keys(s.presence))]);
      } else if (event === 'phx_leave') { ws.topics.delete(topic); ok(); }
      else if (event === 'heartbeat' || event === 'presence' || event === 'access_token') ok();
    });
  });
}

/** Someone comes online (or changes what they announce). Their profile matches the announced name and jersey, unless
 *  profile is false (a key nobody has) or names another. */
export function fakeJoin(s: FakeServer, uid: string, meta: { name: string; jersey: number } & object, profile: { display_name: string; jersey: number } | false = { display_name: meta.name, jersey: meta.jersey }): void {
  s.presence[uid] = { uid, ...meta };
  if (profile && !s.others.some(p => p.id === uid)) s.others.push({ id: uid, ...profile });
  for (const ws of s.sockets) if (ws.topics.has('realtime:riders')) push(ws, [null, null, 'realtime:riders', 'presence_diff', { joins: metas(s, [uid]), leaves: {} }]);
}

/** A position on topic riders:<topicUid> (the sender's own, unless a test forges one). */
export function fakePos(s: FakeServer, topicUid: string, pos: object): void {
  const topic = 'realtime:riders:' + topicUid;
  for (const ws of s.sockets) if (ws.topics.has(topic)) push(ws, [null, null, topic, 'broadcast', { type: 'broadcast', event: 'pos', payload: pos }]);
}
