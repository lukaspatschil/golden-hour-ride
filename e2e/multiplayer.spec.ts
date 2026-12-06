// Project `net`: two riders in two browser contexts against the real local Supabase (npm run verify:net).
// CUJ 2: B starts with A, ends up within 20 m, both see each other, B overtakes and the gap changes sign.
// CUJ 3: A's network goes; B sees A stale after 5 s and gone after 30 s, and B's ride goes on.
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { API, ANON_KEY, createUser, login, tokenFor, rawRealtime } from './fixtures/supabase';
import type { Browser, Page } from '@playwright/test';

test.use({ session: false });
const PASSWORD = 'a-long-test-password';
type P = { uid: string; status: string; gap: number };
const peers = (page: Page) => page.evaluate(() => (window as any).ride.peers as P[]);
const find = async (page: Page, uid: string) => (await peers(page)).find(p => p.uid === uid);

async function rider(browser: Browser, baseURL: string, path: string) {
  const user = await createUser(PASSWORD), context = await browser.newContext({ baseURL });
  await context.addInitScript(() => localStorage.setItem('golden-hour-ride-welcomed', '1'));
  const page = await context.newPage();
  await page.goto(path);
  await login(page, user.email, PASSWORD);
  return { user, context, page };
}

test('CUJ 2 und 3: bei A einsteigen, überholen, A verliert das Netz', async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const a = await rider(browser, baseURL!, '/?course=valley');
  await waitForFirstFrame(a.page);
  await expect(a.page.locator('#title')).toBeHidden();

  const b = await rider(browser, baseURL!, '/');
  const start = b.page.locator('#t-join-' + a.user.id);
  await expect(start).toBeEnabled({ timeout: 20_000 });
  await start.click();
  await b.page.waitForURL(/join=/);
  await waitForFirstFrame(b.page);

  // after the one correction B is at most 20 m from A, and each sees the other
  await expect.poll(async () => (await find(b.page, a.user.id))?.status, { timeout: 20_000 }).toBe('live');
  await expect.poll(async () => Math.abs((await find(b.page, a.user.id))!.gap)).toBeLessThanOrEqual(20);
  await expect.poll(async () => (await find(a.page, b.user.id))?.status, { timeout: 20_000 }).toBe('live');
  await expect(b.page.locator('#tags .tag:not([hidden])')).toHaveCount(1);

  // B rides harder and goes past: A's gap seen from B turns from ahead to behind
  await expect.poll(async () => (await find(b.page, a.user.id))!.gap).toBeGreaterThan(0);
  await a.page.evaluate(() => { const r = (window as any).ride; r.target = r.power = 80; });
  await b.page.evaluate(() => { const r = (window as any).ride; r.target = r.power = 500; });
  await expect.poll(async () => (await find(b.page, a.user.id))!.gap, { timeout: 60_000 }).toBeLessThan(-2);
  await expect.poll(async () => (await find(a.page, b.user.id))!.gap).toBeGreaterThan(2);

  // CUJ 3
  const errors: Error[] = [];
  a.page.on('pageerror', e => errors.push(e));
  await a.context.setOffline(true);
  const t0 = await b.page.evaluate(() => (window as any).ride.time as number), ta = await a.page.evaluate(() => (window as any).ride.time as number);
  await expect.poll(async () => (await find(b.page, a.user.id))?.status, { timeout: 10_000 }).toBe('stale');
  await expect.poll(async () => await find(b.page, a.user.id), { timeout: 35_000 }).toBeUndefined();
  expect(await b.page.evaluate(() => (window as any).ride.time as number)).toBeGreaterThan(t0 + 25);
  expect(await a.page.evaluate(() => (window as any).ride.time as number)).toBeGreaterThan(ta + 25);   // CUJ 1: A rides on offline
  expect(errors).toEqual([]);
  await a.context.close(); await b.context.close();
});

test('Positionen nur auf dem eigenen Kanal: niemand sendet als ein anderer', async ({ browser, baseURL }) => {
  const a = await rider(browser, baseURL!, '/');                     // A is online on the title screen, not riding
  const b = await rider(browser, baseURL!, '/?course=valley');
  await waitForFirstFrame(b.page);
  await expect(a.page.locator('#online')).toBeVisible();
  const m = await createUser(PASSWORD), token = await tokenFor(m.email, PASSWORD), sock = await rawRealtime(token), open = await rawRealtime(token);
  const pos = (uid: string, seq: number) => ({ type: 'broadcast', event: 'pos', payload: { v: 1, uid, c: 'valley', cv: 1, s: 100, spd: 5, w: 200, src: 'slider', seq } });
  expect(await sock.join('riders', m.id)).toBe('ok');
  sock.push('riders', 'presence', { type: 'presence', event: 'track', payload: { uid: m.id, name: 'Mallory', jersey: 4, course: 'valley', cv: 1, build: 'x' } });
  expect(await sock.join('riders:' + a.user.id)).toBe('ok');       // anyone may listen there
  expect(await sock.join('riders:' + m.id)).toBe('ok');
  expect(await sock.join('elsewhere')).toBe('error');              // but nowhere else
  await open.join('riders:' + a.user.id, '', false);                // a public channel of the same name
  const http = (priv: boolean, seq: number) => fetch(`${API}/realtime/v1/api/broadcast`, { method: 'POST',
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: 'riders:' + a.user.id, event: 'pos', payload: pos(a.user.id, seq).payload, private: priv }] }) });
  for (let i = 1; i <= 8; i++) {
    sock.push('riders:' + a.user.id, 'broadcast', pos(a.user.id, i));   // as A, on A's topic: dropped by the server
    open.push('riders:' + a.user.id, 'broadcast', pos(a.user.id, 100 + i));   // as A on the public twin: never reaches the private topic
    await http(true, 200 + i); await http(false, 300 + i);                     // and the same over HTTP
    sock.push('riders:' + m.id, 'broadcast', pos(m.id, i));             // as herself: arrives
    await b.page.waitForTimeout(500);
  }
  await expect(a.page.locator('#t-join-' + m.id)).toBeVisible();
  await expect(a.page.locator('#online')).not.toContainText('Mallory');   // she announced that name; her profile says otherwise
  expect((await peers(b.page)).map(p => p.uid)).toEqual([m.id]);
  sock.close(); open.close(); await a.context.close(); await b.context.close();
});
