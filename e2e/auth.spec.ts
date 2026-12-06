// Project `net`: against the real local Supabase (npm run verify:net).
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { API, ANON_KEY, createUser, serviceGet, login, tokenFor } from './fixtures/supabase';

test.use({ session: false });
const PASSWORD = 'a-long-test-password';

test('Registrierung über die API wird abgelehnt', async () => {
  const res = await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `intruder-${Date.now()}@example.com`, password: PASSWORD }) });
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(await res.text()).toMatch(/signup/i);
});

test('Login, falsches Passwort, Anzeigename ändern, Logout', async ({ page }) => {
  const user = await createUser(PASSWORD);
  await page.goto('/');
  await login(page, user.email, 'wrong-password');
  await expect(page.locator('#login-msg')).toHaveText('Wrong email or password');
  await login(page, user.email, PASSWORD);
  await expect(page.locator('#title')).toContainText('Your rides appear here.');
  await expect(page.locator('#t-name')).toHaveValue(user.email.split('@')[0]!.slice(0, 24));
  await expect(page.locator('#netdot')).toHaveClass(/\bok\b/);

  await page.locator('#t-name').fill('Lukas');
  await page.locator('#t-jersey').selectOption('3');
  await page.locator('#t-save').click();
  await expect.poll(async () => (await (await serviceGet(`/rest/v1/profiles?id=eq.${user.id}&select=display_name,jersey`)).json()))
    .toEqual([{ display_name: 'Lukas', jersey: 3 }]);

  await page.locator('#t-out').click();
  await expect(page.locator('#login-email')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('golden-hour-ride-auth'))).toBeNull();
});

test('Eine Fahrt kommt in Storage und in rides an', async ({ page }) => {
  const user = await createUser(PASSWORD);
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await login(page, user.email, PASSWORD);
  await expect(page.locator('#title')).toBeHidden();
  await expect(page.locator('#netdot')).toHaveClass(/\bok\b/);
  await page.evaluate(() => {
    const r = (window as any).ride;
    r.time = 400; r.dist = 2800;
    r.track = Array.from({ length: 400 }, (_, i) => [Date.now() - (400 - i) * 1000, 0, 100, 0, i * 7, 7, 200, i * 7, 140, 88]);
  });
  await page.locator('#menubtn').click();
  await page.locator('#stop').click();
  await expect(page.locator('#d-save')).toHaveText('Saved');

  const rows = await (await serviceGet(`/rest/v1/rides?user_id=eq.${user.id}&select=*`)).json() as any[];
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ course_id: 'valley', course_version: 1, has_hr: true, has_cadence: true, track_path: `${user.id}/${rows[0].id}.json.gz` });
  expect(rows[0].distance_m).toBeGreaterThanOrEqual(2800);
  const track = await serviceGet(`/storage/v1/object/tracks/${rows[0].track_path}`);
  expect(track.status).toBe(200);
  expect(new Uint8Array(await track.arrayBuffer()).slice(0, 2)).toEqual(new Uint8Array([0x1f, 0x8b]));   // gzip

  // the next ride on this course races it (7 m/s is 25.2 km/h), read back through RLS and Storage
  await page.goto('/?course=valley');
  await expect(page.locator('#ghost')).toHaveText('Ghost: 25.2 km/h');
});

// What the app relies on, over HTTP as two riders: uploads repeat, rows are sent once, and nobody reads another's track.
test('Wiederholbar und getrennt: Spur überschreiben, Zeile doppelt, fremde Spur', async () => {
  const a = await createUser(PASSWORD), b = await createUser(PASSWORD);
  const ta = await tokenFor(a.email, PASSWORD), tb = await tokenFor(b.email, PASSWORD);
  const as = (t: string, extra: Record<string, string> = {}) => ({ apikey: ANON_KEY, Authorization: `Bearer ${t}`, ...extra });
  const id = crypto.randomUUID(), path = `${a.id}/${id}.json.gz`;
  for (const body of ['first', 'second']) {
    const up = await fetch(`${API}/storage/v1/object/tracks/${path}`, { method: 'POST', headers: as(ta, { 'x-upsert': 'true', 'Content-Type': 'application/gzip' }), body });
    expect(up.status, await up.text()).toBe(200);
  }
  const row = { id, course_id: 'valley', course_version: 1, started_at: new Date().toISOString(), duration_s: 400, distance_m: 2800, work_kj: 80, climb_m: 10, track_path: path };
  for (const distance_m of [2800, 9999]) {
    const ins = await fetch(`${API}/rest/v1/rides?on_conflict=id`, { method: 'POST',
      headers: as(ta, { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates' }), body: JSON.stringify({ ...row, distance_m }) });
    expect(ins.status, await ins.text()).toBe(201);
  }
  expect(await (await serviceGet(`/rest/v1/rides?id=eq.${id}&select=distance_m`)).json()).toEqual([{ distance_m: 2800 }]);
  expect(await (await fetch(`${API}/storage/v1/object/tracks/${path}`, { headers: as(ta) })).text()).toBe('second');

  const stolen = await fetch(`${API}/storage/v1/object/tracks/${path}`, { headers: as(tb) });
  expect(stolen.status).not.toBe(200);
  expect(await (await fetch(`${API}/rest/v1/rides?id=eq.${id}`, { headers: as(tb) })).json()).toEqual([]);
  const planted = await fetch(`${API}/storage/v1/object/tracks/${path}`, { method: 'POST', headers: as(tb, { 'x-upsert': 'true' }), body: 'evil' });
  expect(planted.status).not.toBe(200);
  expect(await (await fetch(`${API}/storage/v1/object/tracks/${path}`, { headers: as(ta) })).text()).toBe('second');
});
