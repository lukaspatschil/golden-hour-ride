// Strava for Golden Hour Ride: the OAuth connection and the upload, as plain handlers (Request in, Response out) so the
// Deno tests call them directly against a fake Strava. No imports: Deno's fetch, crypto and Web APIs only.
// Tokens live in public.strava_tokens, which only the service role reaches; nothing here ever returns a token.

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  STRAVA_CLIENT_ID?: string;
  STRAVA_CLIENT_SECRET?: string;
  /** where Strava sends the rider back: the app's address with ?strava=callback */
  STRAVA_REDIRECT_URI?: string;
  /** https://www.strava.com unless the tests point it at a fake */
  STRAVA_API_BASE?: string;
}
/** How long to wait between upload status reads, and for how long at most (the spec: every 2 s, up to 30 s). */
export interface Timing { pollMs: number; maxMs: number; sleep: (ms: number) => Promise<unknown> }
export const TIMING: Timing = { pollMs: 2000, maxMs: 30_000, sleep: ms => new Promise(r => setTimeout(r, ms)) };

export const MAX_BYTES = 5 * 1024 * 1024;
const STATE_TTL_MS = 15 * 60_000;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS' };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
class Fail extends Error { constructor(public status: number, msg: string) { super(msg); } }
/** Strava no longer accepts this rider's tokens: the row is deleted, so the app offers "Connect Strava" again. */
class Revoked extends Fail { constructor() { super(409, 'Strava access was revoked, connect again'); } }

const base = (env: Env) => (env.STRAVA_API_BASE || 'https://www.strava.com').replace(/\/$/, '');
const admin = (env: Env) => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json' });

/** The signed-in rider's id, checked by Auth; a missing or bad token is a 401. */
async function userOf(req: Request, env: Env): Promise<string> {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) throw new Fail(401, 'not signed in');
  const res = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: auth } });
  const id = res.ok ? ((await res.json()) as { id?: string }).id : undefined;
  if (!id) throw new Fail(401, 'not signed in');
  return id;
}

/** PostgREST as the service role. */
async function rest(env: Env, path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(env.SUPABASE_URL + '/rest/v1/' + path, { ...init, headers: { ...admin(env), ...init.headers as Record<string, string> } });
  if (!res.ok) { console.error('database', res.status, await res.text()); throw new Fail(500, 'database error'); }
  return res.status === 204 || res.status === 201 ? null : res.json();
}

/** Strava, with its failures mapped: unreachable or 5xx is 502, its rate limit 429 (the rider tries later). */
async function strava(env: Env, path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  let res: Response;
  try { res = await fetch(base(env) + path, init); } catch { throw new Fail(502, 'Strava not reachable'); }
  if (res.status === 429) throw new Fail(429, 'Strava rate limit, try again later');
  if (res.status >= 500) throw new Fail(502, 'Strava not reachable');
  const body = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (res.status === 401) throw new Revoked();
  if (!res.ok && !(path.startsWith('/api/v3/uploads') && body['error'])) throw new Fail(400, `Strava refused (${res.status})`);
  return body;
}

// state = issued-at "." nonce "." HMAC(user, issued-at, nonce): bound to the rider, unforgeable, and short-lived; no table
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function sign(env: Env, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('state:' + env.STRAVA_CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}
export async function makeState(env: Env, uid: string, now = Date.now()): Promise<string> {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  return `${now}.${nonce}.${await sign(env, `${uid}.${now}.${nonce}`)}`;
}
export async function checkState(env: Env, uid: string, state: string, now = Date.now()): Promise<boolean> {
  const [at, nonce, mac] = state.split('.');
  if (!at || !nonce || !mac || !(now - +at >= 0 && now - +at < STATE_TTL_MS)) return false;
  const want = await sign(env, `${uid}.${at}.${nonce}`);
  let diff = mac.length ^ want.length;                               // constant time
  for (let i = 0; i < want.length; i++) diff |= (mac.charCodeAt(i) || 0) ^ want.charCodeAt(i);
  return diff === 0;
}

interface Tokens { access_token: string; refresh_token: string; expires_at: number; athlete?: { id: number } }
const tokenRow = (t: Tokens) => ({ access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(t.expires_at * 1000).toISOString() });
/** A new connection replaces any old one. */
async function saveTokens(env: Env, uid: string, t: Tokens, athleteId: number): Promise<void> {
  await rest(env, 'strava_tokens?on_conflict=user_id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ ...tokenRow(t), user_id: uid, athlete_id: athleteId }) });
}
const dropTokens = (env: Env, uid: string) => rest(env, `strava_tokens?user_id=eq.${uid}`, { method: 'DELETE' });
type Row = { access_token: string; refresh_token: string; expires_at: string };
const readTokens = async (env: Env, uid: string) =>
  (await rest(env, `strava_tokens?user_id=eq.${uid}&select=access_token,refresh_token,expires_at`) as Row[])[0];
const tokenCall = (env: Env, fields: Record<string, string>) => strava(env, '/oauth/token', { method: 'POST',
  body: new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID ?? '', client_secret: env.STRAVA_CLIENT_SECRET ?? '', ...fields }) });

/** A valid access token for the rider, refreshed when it ends within a minute; null when not connected. */
/** A valid access token for the rider, refreshed once 10 minutes or less remain; null when not connected.
 *  Two uploads may refresh at once and Strava then refuses the older refresh token: the save only matches the token it
 *  refreshed, and the loser takes what the winner stored. */
async function accessToken(env: Env, uid: string): Promise<string | null> {
  const t = await readTokens(env, uid);
  if (!t) return null;
  if (Date.parse(t.expires_at) > Date.now() + 10 * 60_000) return t.access_token;
  const fresh = await tokenCall(env, { grant_type: 'refresh_token', refresh_token: t.refresh_token })
    .catch(err => { if (err instanceof Fail && err.status === 400) return {}; throw err; }) as unknown as Tokens;
  if (fresh.access_token) {
    const saved = await rest(env, `strava_tokens?user_id=eq.${uid}&refresh_token=eq.${encodeURIComponent(t.refresh_token)}`,
      { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify(tokenRow(fresh)) }) as unknown[];
    if (saved.length) return fresh.access_token;
  }
  // someone else may be refreshing: Strava has already dropped the old token, the new one may not be stored yet
  for (let i = 0; i < 6; i++) {
    const now = await readTokens(env, uid);
    if (!now) throw new Fail(409, 'Strava not connected');
    if (now.refresh_token !== t.refresh_token) return now.access_token;
    if (fresh.access_token) break;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Revoked();
}

const configured = (env: Env) => !!(env.STRAVA_CLIENT_ID && env.STRAVA_CLIENT_SECRET && env.STRAVA_REDIRECT_URI);
async function guard(req: Request, fn: () => Promise<Response>): Promise<Response> {
  // the preflight gets back the headers it asks for, whatever supabase-js sends
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS, 'access-control-allow-headers': req.headers.get('access-control-request-headers') ?? CORS['access-control-allow-headers'] } });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try { return await fn(); } catch (err) {
    if (err instanceof Fail) return json({ error: err.message }, err.status);
    console.error(err); return json({ error: 'server error' }, 500);
  }
}

/** strava-connect. Body { action }:
 *  status → { connected, available }; start → { url, state } (to Strava's consent page); callback { code, state, scope }
 *  → { connected: true } once the tokens are stored. */
export function connect(req: Request, env: Env): Promise<Response> {
  return guard(req, async () => {
    const uid = await userOf(req, env);
    const body = await req.json().catch(() => ({})) as { action?: string; code?: string; state?: string; scope?: string };
    if (body.action === 'status') {
      const rows = await rest(env, `strava_tokens?user_id=eq.${uid}&select=athlete_id`) as unknown[];
      return json({ connected: rows.length > 0, available: configured(env) });
    }
    if (!configured(env)) throw new Fail(503, 'Strava is not set up on this server');
    if (body.action === 'start') {
      const state = await makeState(env, uid);
      const q = new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID!, redirect_uri: env.STRAVA_REDIRECT_URI!, response_type: 'code',
        approval_prompt: 'auto', scope: 'activity:write,activity:read', state });
      return json({ url: `${base(env)}/oauth/authorize?${q}`, state });
    }
    if (body.action === 'callback') {
      if (!body.code || !body.state || !await checkState(env, uid, body.state)) throw new Fail(403, 'bad state');
      if (!(body.scope ?? '').split(',').includes('activity:write')) throw new Fail(400, 'Strava upload permission not granted');
      const t = await tokenCall(env, { grant_type: 'authorization_code', code: body.code }) as unknown as Tokens;
      if (!t.access_token || !t.athlete?.id) throw new Fail(400, 'Strava refused the code');
      await saveTokens(env, uid, t, t.athlete.id);
      return json({ connected: true });
    }
    throw new Fail(400, 'unknown action');
  });
}

/** The body, refused with 413 as soon as it passes 5 MB (and some room for the form), whatever content-length said. */
async function capped(req: Request): Promise<Uint8Array> {
  const parts: Uint8Array[] = []; let n = 0;
  for await (const c of req.body ?? new ReadableStream<Uint8Array>()) {
    n += c.length;
    if (n > MAX_BYTES + 4096) { await req.body?.cancel().catch(() => {}); throw new Fail(413, 'ride file over 5 MB'); }
    parts.push(c);
  }
  const out = new Uint8Array(n); let at = 0;
  for (const c of parts) { out.set(c, at); at += c.length; }
  return out;
}

interface RideIds { user_id: string; strava_upload_id: number | null; strava_activity_id: number | null }
type Result = { status: 'done'; activity_id: number } | { status: 'processing' };

/** strava-upload. multipart form: ride_id, and file (the ride as gzipped TCX; may be left out to go on with an upload
 *  already started). → { status: 'done', activity_id } or 202 { status: 'processing' } (the rider asks again later). */
export function upload(req: Request, env: Env, timing: Timing = TIMING): Promise<Response> {
  return guard(req, async () => {
    if (+(req.headers.get('content-length') ?? 0) > MAX_BYTES + 4096) throw new Fail(413, 'ride file over 5 MB');
    const uid = await userOf(req, env);
    const form = await new Response(await capped(req), { headers: { 'content-type': req.headers.get('content-type') ?? '' } }).formData()
      .catch(() => { throw new Fail(400, 'expected a form'); });
    const id = String(form.get('ride_id') ?? ''), file = form.get('file');
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Fail(400, 'bad ride_id');
    if (file instanceof File && file.size > MAX_BYTES) throw new Fail(413, 'ride file over 5 MB');
    const ride = (await rest(env, `rides?id=eq.${id}&select=user_id,strava_upload_id,strava_activity_id`) as RideIds[])[0];
    if (!ride || ride.user_id !== uid) throw new Fail(403, 'not your ride');
    if (ride.strava_activity_id) return json({ status: 'done', activity_id: ride.strava_activity_id });
    try { return await send(); } catch (err) { if (err instanceof Revoked) await dropTokens(env, uid); throw err; }
  async function send(): Promise<Response> {
    const token = await accessToken(env, uid);
    if (!token) throw new Fail(409, 'Strava not connected');
    const auth = { authorization: 'Bearer ' + token };
    const setRide = (cols: Partial<RideIds>) => rest(env, `rides?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(cols) });

    let uploadId = ride.strava_upload_id;
    if (!uploadId) {
      if (!(file instanceof File)) throw new Fail(400, 'file missing');
      const out = new FormData();
      out.set('file', file, id + '.tcx.gz'); out.set('data_type', 'tcx.gz'); out.set('external_id', id);
      out.set('name', 'Golden Hour Ride'); out.set('trainer', '1');
      const u = await strava(env, '/api/v3/uploads', { method: 'POST', headers: auth, body: out });
      const done = await settle(u);
      if (done) return done;
      uploadId = Number(u['id']);
      if (!uploadId) throw new Fail(502, 'Strava gave no upload id');
      await setRide({ strava_upload_id: uploadId });
    }
    for (let waited = 0; waited < timing.maxMs; waited += timing.pollMs) {
      await timing.sleep(timing.pollMs);
      const done = await settle(await strava(env, `/api/v3/uploads/${uploadId}`, { headers: auth }));
      if (done) return done;
    }
    return json({ status: 'processing' } satisfies Result, 202);

    /** A finished upload: the activity made a virtual ride and its id kept; "duplicate" counts as done. */
    async function settle(u: Record<string, unknown>): Promise<Response | null> {
      const err = typeof u['error'] === 'string' ? u['error'] : '';
      const dup = err.match(/duplicate of .*?(\d+)/i);
      if (err && !dup) {
        await setRide({ strava_upload_id: null });                        // a failed upload is not resumed; a new click starts over
        throw new Fail(422, 'Strava: ' + err);
      }
      const act = dup ? Number(dup[1]) : Number(u['activity_id'] ?? 0);
      if (!act) return null;
      // shortcut: the type is set once; if this call fails the ride stays "Ride" on Strava, which the rider can change there
      if (!dup) await strava(env, `/api/v3/activities/${act}`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ sport_type: 'VirtualRide' }) }).catch(e => console.error('sport_type', e));
      await setRide({ strava_activity_id: act });
      return json({ status: 'done', activity_id: act } satisfies Result);
    }
  }
  });
}

export const envOf = (): Env => Deno.env.toObject() as unknown as Env;
