// deno test --allow-net --allow-env supabase/functions (npm run verify:net): both functions against the real local
// Supabase (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY from `supabase status`) and a fake Strava here.
import { connect, upload, makeState, type Env, type Timing } from '../_shared/strava.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!, SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const adm = { apikey: SERVICE, authorization: 'Bearer ' + SERVICE, 'content-type': 'application/json' };

function assert(ok: unknown, msg = 'assertion failed'): asserts ok { if (!ok) throw new Error(msg); }
function eq(a: unknown, b: unknown) { assert(JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} !== ${JSON.stringify(b)}`); }

/** The fake Strava: what it was asked, and how it answers. */
// Like Strava: a refresh hands out a new refresh token and the old one stops working; revoked refuses every access token.
const fake = { calls: [] as string[], polls: 0, readyAfter: 1, error: '' as string, down: false, refreshed: 0, sport: '',
  refreshOk: new Set(['ref']), revoked: false, limited: 0, dupOnUpload: false };
const busy = (s: { id: number; error: string | null; activity_id: number | null; status?: string }) =>
  ({ id_str: String(s.id), external_id: 'x.tcx.gz', status: s.error ? 'There was an error processing your activity.' : s.activity_id ? 'Your activity is ready.' : 'Your activity is still being processed.', ...s });
const server = Deno.serve({ port: 0, hostname: '127.0.0.1', onListen() {} }, async req => {
  const p = new URL(req.url).pathname, j = (b: unknown, s = 200) => Response.json(b, { status: s });
  fake.calls.push(req.method + ' ' + p);
  if (fake.down) return j({}, 503);
  if (p === '/oauth/token') {
    const f = await req.formData(), exp = Math.floor(Date.now() / 1000) + 21600;
    if (f.get('client_secret') !== 'secret') return j({ message: 'Bad Request' }, 400);
    if (f.get('grant_type') === 'refresh_token') {
      const old = String(f.get('refresh_token'));
      if (!fake.refreshOk.delete(old)) return j({ message: 'Bad Request', errors: [{ resource: 'RefreshToken', code: 'invalid' }] }, 400);
      const n = ++fake.refreshed;
      await new Promise(r => setTimeout(r, 30));                        // long enough for a second refresh to overlap
      fake.refreshOk.add('ref-' + n);
      return j({ access_token: 'acc-' + n, refresh_token: 'ref-' + n, expires_at: exp });
    }
    return f.get('code') === 'good-code' ? j({ access_token: 'acc', refresh_token: 'ref', expires_at: exp, athlete: { id: 4242 } }) : j({ message: 'Bad Request' }, 400);
  }
  if (fake.revoked || !(req.headers.get('authorization') ?? '').startsWith('Bearer acc')) return j({ message: 'Authorization Error' }, 401);
  if (fake.limited > 0) { fake.limited--; return j({ message: 'Rate Limit Exceeded' }, 429); }
  if (p === '/api/v3/uploads' && req.method === 'POST') {
    const f = await req.formData();
    assert(f.get('data_type') === 'tcx.gz' && f.get('external_id') && f.get('file') instanceof File, 'upload form');
    if (fake.dupOnUpload) return j(busy({ id: 777, error: 'x.tcx.gz duplicate of <a href=\'/activities/9001\' target=\'_blank\'>9001</a>', activity_id: null }), 201);
    return j(busy({ id: 777, error: null, activity_id: null }), 201);
  }
  if (p === '/api/v3/uploads/777') {
    fake.polls++;
    if (fake.error) return j(busy({ id: 777, error: fake.error, activity_id: null }));
    return j(busy({ id: 777, error: null, activity_id: fake.polls >= fake.readyAfter ? 9001 : null }));
  }
  if (p === '/api/v3/activities/9001' && req.method === 'PUT') { fake.sport = ((await req.json()) as { sport_type: string }).sport_type; return j({ id: 9001 }); }
  return j({ message: 'not faked' }, 404);
});
const env: Env = { SUPABASE_URL: URL_, SUPABASE_SERVICE_ROLE_KEY: SERVICE, STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 'secret',
  STRAVA_REDIRECT_URI: 'http://localhost:8791/?strava=callback', STRAVA_API_BASE: `http://127.0.0.1:${server.addr.port}` };
const fast: Timing = { pollMs: 2000, maxMs: 30_000, sleep: () => Promise.resolve() };
// the fake server lives across tests, and status-only checks leave bodies unread
const test = (name: string, fn: () => Promise<void>) => Deno.test({ name, fn, sanitizeOps: false, sanitizeResources: false });
const reset = () => Object.assign(fake, { calls: [], polls: 0, readyAfter: 1, error: '', down: false, refreshed: 0, sport: '',
  refreshOk: new Set(['ref']), revoked: false, limited: 0, dupOnUpload: false });

async function rider(): Promise<{ id: string; token: string }> {
  const email = `strava-${crypto.randomUUID()}@example.com`, password = 'a-long-test-password';
  const u = await (await fetch(URL_ + '/auth/v1/admin/users', { method: 'POST', headers: adm, body: JSON.stringify({ email, password, email_confirm: true }) })).json();
  const t = await (await fetch(URL_ + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }) })).json();
  return { id: u.id, token: t.access_token };
}
async function ride(uid: string, cols: Record<string, unknown> = {}): Promise<string> {
  const id = crypto.randomUUID();
  const res = await fetch(URL_ + '/rest/v1/rides', { method: 'POST', headers: adm, body: JSON.stringify({ id, user_id: uid, course_id: 'valley',
    course_version: 1, started_at: new Date().toISOString(), duration_s: 600, distance_m: 4000, work_kj: 120, climb_m: 30, avg_w: 200,
    has_hr: false, has_cadence: false, track_path: `${uid}/${id}.json.gz`, ...cols }) });
  assert(res.ok, 'insert ride ' + res.status);
  return id;
}
const get = async (path: string) => (await fetch(URL_ + '/rest/v1/' + path, { headers: adm })).json();
const tokensOf = async (uid: string) => (await get(`strava_tokens?user_id=eq.${uid}&select=*`))[0];
const setTokens = (uid: string, expiresAt: Date) => fetch(URL_ + '/rest/v1/strava_tokens', { method: 'POST', headers: { ...adm, prefer: 'resolution=merge-duplicates' },
  body: JSON.stringify({ user_id: uid, athlete_id: 4242, access_token: 'acc', refresh_token: 'ref', expires_at: expiresAt.toISOString() }) }).then(r => assert(r.ok, 'tokens'));

const call = (fn: typeof connect, token: string | null, body: BodyInit, json = true) => fn(new Request('http://fn/', { method: 'POST',
  headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(json ? { 'content-type': 'application/json' } : {}) }, body }), env);
const connectAs = (token: string | null, body: object) => call(connect, token, JSON.stringify(body));
const gz = (bytes: number) => new File([new Uint8Array(bytes)], 'ride.tcx.gz');
function form(rideId: string, file: File | null = gz(100)) { const f = new FormData(); f.set('ride_id', rideId); if (file) f.set('file', file); return f; }
const uploadAs = (token: string | null, f: FormData, timing = fast) => upload(new Request('http://fn/', { method: 'POST',
  headers: token ? { authorization: 'Bearer ' + token } : {}, body: f }), env, timing);

test('connect: status, start, a forged or foreign state, the callback; no token ever in an answer', async () => {
  reset();
  const a = await rider(), b = await rider();
  eq(await (await connectAs(a.token, { action: 'status' })).json(), { connected: false, available: true });
  eq((await connectAs(null, { action: 'status' })).status, 401);
  const start = await (await connectAs(a.token, { action: 'start' })).json() as { url: string; state: string };
  const q = new URL(start.url).searchParams;
  assert(start.url.startsWith(env.STRAVA_API_BASE + '/oauth/authorize?'), start.url);
  eq([q.get('scope'), q.get('redirect_uri'), q.get('state')], ['activity:write,activity:read', env.STRAVA_REDIRECT_URI, start.state]);
  // B cannot finish A's connection, nor A with a changed state or an old one
  eq((await connectAs(b.token, { action: 'callback', code: 'good-code', state: start.state, scope: 'read,activity:write' })).status, 403);
  eq((await connectAs(a.token, { action: 'callback', code: 'good-code', state: start.state + '0', scope: 'read,activity:write' })).status, 403);
  const old = await makeState(env, a.id, Date.now() - 16 * 60_000);
  eq((await connectAs(a.token, { action: 'callback', code: 'good-code', state: old, scope: 'read,activity:write' })).status, 403);
  eq((await connectAs(a.token, { action: 'callback', code: 'good-code', state: start.state, scope: 'read' })).status, 400);
  eq((await connectAs(a.token, { action: 'callback', code: 'bad-code', state: start.state, scope: 'read,activity:write' })).status, 400);
  const ok = await connectAs(a.token, { action: 'callback', code: 'good-code', state: start.state, scope: 'read,activity:write' });
  const text = await ok.text();
  eq([ok.status, text.includes('acc')], [200, false]);
  const t = await tokensOf(a.id);
  eq([t.athlete_id, t.access_token, t.refresh_token], [4242, 'acc', 'ref']);
  eq(await (await connectAs(a.token, { action: 'status' })).json(), { connected: true, available: true });
  eq(await tokensOf(b.id), undefined);
  // the signed-in rider still cannot read the tokens through the API
  const leak = await fetch(URL_ + '/rest/v1/strava_tokens?select=*', { headers: { apikey: ANON, authorization: 'Bearer ' + a.token } });
  assert(leak.status >= 400 || (await leak.json()).length === 0, 'tokens readable by the rider');
});

test('connect: unconfigured server says so, and status still answers', async () => {
  const a = await rider(), bare = { ...env, STRAVA_CLIENT_ID: '' };
  const req = (body: object) => connect(new Request('http://fn/', { method: 'POST', headers: { authorization: 'Bearer ' + a.token }, body: JSON.stringify(body) }), bare);
  eq(await (await req({ action: 'status' })).json(), { connected: false, available: false });
  eq((await req({ action: 'start' })).status, 503);
});

test('upload: polls, makes it a virtual ride, keeps the ids; a second click uploads nothing', async () => {
  reset(); fake.readyAfter = 3;
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id);
  const res = await uploadAs(a.token, form(id));
  eq([res.status, await res.json()], [200, { status: 'done', activity_id: 9001 }]);
  eq([fake.polls, fake.sport, fake.refreshed], [3, 'VirtualRide', 0]);
  eq(await get(`rides?id=eq.${id}&select=strava_upload_id,strava_activity_id`), [{ strava_upload_id: 777, strava_activity_id: 9001 }]);
  const before = fake.calls.length;
  eq(await (await uploadAs(a.token, form(id))).json(), { status: 'done', activity_id: 9001 });
  eq(fake.calls.length, before);
});

test('upload: an expired token is refreshed and stored', async () => {
  reset();
  const a = await rider(); await setTokens(a.id, new Date(Date.now() - 1000));
  eq((await uploadAs(a.token, form(await ride(a.id)))).status, 200);
  eq(fake.refreshed, 1);
  eq([(await tokensOf(a.id)).access_token, (await tokensOf(a.id)).refresh_token], ['acc-1', 'ref-1']);
});

test('upload: a token with 10 minutes left is refreshed first', async () => {
  reset();
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 9 * 60_000));
  eq((await uploadAs(a.token, form(await ride(a.id)))).status, 200);
  eq(fake.refreshed, 1);
});

test('upload: two uploads refresh at once; the old refresh token dies, both go through on the new one', async () => {
  reset();
  const a = await rider(); await setTokens(a.id, new Date(Date.now() - 1000));
  const [r1, r2] = await Promise.all([uploadAs(a.token, form(await ride(a.id))), uploadAs(a.token, form(await ride(a.id)))]);
  eq([r1.status, r2.status, fake.refreshed], [200, 200, 1]);
  eq((await tokensOf(a.id)).refresh_token, 'ref-1');
});

test('upload: revoked at Strava, or a refresh refused, forgets the connection', async () => {
  reset(); fake.revoked = true;
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const r = await uploadAs(a.token, form(await ride(a.id)));
  eq([r.status, (await r.json()).error], [409, 'Strava access was revoked, connect again']);
  eq(await tokensOf(a.id), undefined);
  eq(await (await connectAs(a.token, { action: 'status' })).json(), { connected: false, available: true });
  reset(); fake.refreshOk.clear();
  await setTokens(a.id, new Date(Date.now() - 1000));
  eq((await uploadAs(a.token, form(await ride(a.id)))).status, 409);
  eq(await tokensOf(a.id), undefined);
});

test('upload: Strava\'s rate limit is passed on with its message, and the next click works', async () => {
  reset(); fake.limited = 1;
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id), r = await uploadAs(a.token, form(id));
  eq([r.status, (await r.json()).error], [429, 'Strava rate limit, try again later']);
  eq((await uploadAs(a.token, form(id))).status, 200);
});

test('upload: a duplicate on the upload itself is done at once', async () => {
  reset(); fake.dupOnUpload = true;
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  eq(await (await uploadAs(a.token, form(await ride(a.id)))).json(), { status: 'done', activity_id: 9001 });
  eq(fake.polls, 0);
});

test('upload: a body over 5 MB is refused while reading, whatever content-length says', async () => {
  const a = await rider(), big = new Uint8Array(6 * 1024 * 1024);
  const body = new ReadableStream({ start(c) { c.enqueue(big); c.close(); } });
  const r = await upload(new Request('http://fn/', { method: 'POST', headers: { authorization: 'Bearer ' + a.token, 'content-type': 'multipart/form-data; boundary=x' }, body }), env, fast);
  eq(r.status, 413);
});

test('upload: "duplicate" counts as done', async () => {
  reset(); fake.error = 'ride.tcx.gz duplicate of activity 9001';
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id);
  eq(await (await uploadAs(a.token, form(id))).json(), { status: 'done', activity_id: 9001 });
  eq(await get(`rides?id=eq.${id}&select=strava_activity_id`), [{ strava_activity_id: 9001 }]);
});

test('upload: another error is 422 and the next click starts over', async () => {
  reset(); fake.error = 'Time information is missing';
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id);
  eq((await uploadAs(a.token, form(id))).status, 422);
  eq(await get(`rides?id=eq.${id}&select=strava_upload_id`), [{ strava_upload_id: null }]);
});

test('upload: refused for a stranger, a foreign ride, too big, not connected', async () => {
  reset();
  const a = await rider(), b = await rider(); await setTokens(b.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id);
  eq((await uploadAs(null, form(id))).status, 401);
  eq((await uploadAs(b.token, form(id))).status, 403);
  eq((await uploadAs(b.token, form(crypto.randomUUID()))).status, 403);
  eq((await uploadAs(a.token, form(id, gz(5 * 1024 * 1024 + 1)))).status, 413);
  eq((await uploadAs(a.token, form(id))).status, 409);
  eq(fake.calls.filter(c => c.includes('/uploads')).length, 0);
});

test('upload: Strava down is 502, and nothing is kept', async () => {
  reset(); fake.down = true;
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id);
  eq((await uploadAs(a.token, form(id))).status, 502);
  eq(await get(`rides?id=eq.${id}&select=strava_upload_id,strava_activity_id`), [{ strava_upload_id: null, strava_activity_id: null }]);
  eq((await upload(new Request('http://fn/', { method: 'POST', headers: { authorization: 'Bearer ' + a.token }, body: form(id) }),
    { ...env, STRAVA_API_BASE: 'http://127.0.0.1:1' }, fast)).status, 502);
});

test('upload: after 30 s of processing it answers 202, and the next call goes on with the same upload', async () => {
  reset(); fake.readyAfter = 99;
  const a = await rider(); await setTokens(a.id, new Date(Date.now() + 3600_000));
  const id = await ride(a.id);
  const first = await uploadAs(a.token, form(id));
  eq([first.status, await first.json(), fake.polls], [202, { status: 'processing' }, 15]);
  fake.readyAfter = 16;
  eq(await (await uploadAs(a.token, form(id, null))).json(), { status: 'done', activity_id: 9001 });
  eq(fake.calls.filter(c => c === 'POST /api/v3/uploads').length, 1);
});

test('the fake Strava stops', () => server.shutdown());
