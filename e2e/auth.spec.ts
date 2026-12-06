// Project `net`: against the real local Supabase (npm run verify:net).
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { API, ANON_KEY, createUser, serviceGet, login } from './fixtures/supabase';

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
