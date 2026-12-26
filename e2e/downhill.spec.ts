import { readFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';
import type { Page } from '@playwright/test';

// The downhill challenge (upstream plan 28). Most tests ride a small stand-in course served in place of its files (a climb, a right
// hairpin, a descent); the last one builds the real world. Worlds need the Local Network Access grant (worlds.spec.ts).
test.use({ permissions: ['local-network-access'] });
const KEY = 'golden-hour-ride-downhill';

async function little(page: Page) {
  await page.route('**/challenges/downhill/files.json', r => r.fulfill({ json: [['world.js', 'text/javascript']] }));
  await page.route('**/challenges/downhill/world.js', r => r.fulfill({ contentType: 'text/javascript', body: readFileSync('e2e/fixtures/worlds/downhill/world.js', 'utf8') }));
}
const dh = (page: Page) => page.evaluate(() => { const r = (window as any).ride, d = r.downhill; return { s: r.s, v: r.v, finish: d.finish, summit: d.summit, u: d.S.u, crashes: d.S.crashes, phase: d.run.phase, done: d.run.done, phone: d.S.phone, brakePhone: d.S.brakePhone }; });
const set = (page: Page, s: number, v: number) => page.evaluate(([s, v]) => { (window as any).ride.s = s; (window as any).ride.v = v; }, [s, v]);

test('from the top: steer with the keys, no skipping, too fast into the hairpin, then the line and the best time', async ({ page, pageErrors }) => {
  test.setTimeout(60_000);
  await little(page);
  await page.goto('/?challenge=downhill&from=top');
  await waitForFirstFrame(page);
  await expect(page.locator('#title')).toBeHidden();
  await expect(page.locator('#course')).toHaveText('Downhill challenge ▾');
  await expect(page.locator('#dhbar')).toContainText('Roll over the top to start the clock');
  await expect(page.locator('#minimap')).toBeHidden();
  const a = await dh(page);
  expect(a.summit).toBe(1000); expect(a.s).toBeGreaterThan(950); expect(a.finish).toBeGreaterThan(2350); expect(a.finish).toBeLessThan(2480);
  // the arrows steer and do not skip; the skip button is refused
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await dh(page)).u).toBeLessThan(-0.3);
  await page.keyboard.up('ArrowLeft');
  const s0 = (await dh(page)).s;
  await page.keyboard.press('ArrowRight');
  expect(Math.abs((await dh(page)).s - s0)).toBeLessThan(30);
  await page.locator('#skip').dispatchEvent('click');
  await expect(page.locator('#toast')).toHaveText('No skipping on the challenge');
  // over the top, then far too fast at the hairpin with no brakes
  await set(page, 1005, 6);
  await expect(page.locator('#lapsay')).toContainText('The clock is running');
  await set(page, 1165, 20);
  await expect(page.locator('#dhwarn')).toContainText('Hairpin right');
  await expect(page.locator('#dhwarn')).toContainText('Brake!');
  await expect.poll(async () => (await dh(page)).crashes, { timeout: 10_000 }).toBe(1);
  await expect(page.locator('#lapsay')).toContainText('You came off');
  await expect(page.locator('#dhfx')).toHaveText('Back on the bike…', { timeout: 6000 });
  await expect.poll(async () => (await dh(page)).v, { timeout: 6000 }).toBeGreaterThan(0);
  // Restart in the middle of a crash clears the screen
  await set(page, 1165, 20);
  await expect.poll(async () => (await dh(page)).crashes, { timeout: 10_000 }).toBe(2);
  await page.evaluate(() => (window as any).ride.restart());
  await expect(page.locator('#dhfx')).toHaveCSS('opacity', '0');
  expect(await dh(page)).toMatchObject({ crashes: 0, phase: 'climb' });
  await set(page, 1005, 6);
  await expect(page.locator('#lapsay')).toContainText('The clock is running');
  // the line: the time is kept, the ride stops, and the card says how it went
  await set(page, a.finish - 3, 8);
  await expect(page.locator('#lapsay')).toContainText('Down in');
  expect(JSON.parse(await page.evaluate(k => localStorage.getItem(k)!, KEY))).toMatchObject({ rides: 1 });
  await expect(page.locator('#dhdone')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#dhdone')).toContainText('Your first time down');
  await expect(page.locator('#dd-rows')).toContainText('Crashes0');
  await expect(page.locator('#done')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('the phone steers by tilt and brakes, and lets go when it goes quiet', async ({ page, pageErrors }) => {
  const queue: { at: number; action: string }[] = [];
  await page.route('**/api/remote/poll**', route => route.fulfill({ json: { now: Date.now(), taps: queue.splice(0) } }));
  await page.route('**/api/remote/state', route => route.fulfill({ json: {} }));
  await little(page);
  await page.goto('/?challenge=downhill');
  await waitForFirstFrame(page);
  await expect(page.locator('#dhbar')).toContainText('The climb');
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await page.waitForFunction(() => (window as any).rideRemote);
  await page.locator('#rm-btn').click();
  queue.push({ at: Date.now(), action: 'steer:-50:1' });
  await expect(page.locator('#toast')).toHaveText('Steering from your phone');
  expect(await dh(page)).toMatchObject({ phone: -0.5, brakePhone: 1 });
  await expect.poll(async () => (await dh(page)).brakePhone, { timeout: 4000 }).toBe(0);
  expect((await dh(page)).phone).toBe(0);
  // Skip to the top: a person's click, held a moment, while the bar keeps counting
  await page.evaluate(() => (window as any).ride.setDevices(false));
  await page.locator('#dh-skip').hover();
  await page.mouse.down(); await page.waitForTimeout(250); await page.mouse.up();
  await expect(page).toHaveURL(/challenge=downhill&from=top/);
  expect(pageErrors).toEqual([]);
});

test('reduced motion: no lean while steering', async ({ page, pageErrors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await little(page);
  await page.goto('/?challenge=downhill&from=top');
  await waitForFirstFrame(page);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(() => page.evaluate(() => (window as any).ride.downhill.S.c)).toBeLessThan(0);
  expect(await page.evaluate(() => (window as any).ride.downhill.run.roll)).toBe(0);
  await page.keyboard.up('ArrowLeft');
  expect(pageErrors).toEqual([]);
});

test('the phone page offers tilt steering on the downhill and sends it, and the gears still work', async ({ page, pageErrors }) => {
  const sent: string[] = [];
  await page.context().grantPermissions(['accelerometer', 'gyroscope', 'local-network-access']);      // what the phone's own prompt would allow
  await page.route('**/api/remote/state**', route => route.fulfill({ json: { state: { downhill: true, gear: 6 }, at: 1 } }));
  await page.route('**/api/remote/tap', route => { sent.push(route.request().postDataJSON().action); return route.fulfill({ json: { ok: true, at: 1 } }); });
  await page.goto('/remote.html#abc12345');
  await expect(page.locator('#b-steer')).toBeVisible();
  await page.locator('#b-steer').click();
  await expect(page.locator('#drive')).toBeVisible();
  await page.evaluate(() => { for (const x of [0, 3, 3, 3]) dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x, y: 9, z: 0 } })); });
  await expect.poll(() => sent.filter(a => /^steer:-\d+:0$/.test(a) && a !== 'steer:0:0').length).toBeGreaterThan(0);
  await page.locator('#zone').dispatchEvent('pointerdown', { pointerId: 1 });
  await expect.poll(() => sent.some(a => /^steer:-?\d+:1$/.test(a))).toBe(true);
  await page.locator('#dr-done').dispatchEvent('pointerdown');
  await expect(page.locator('#drive')).toBeHidden();
  await expect.poll(() => sent.at(-1)).toBe('steer:0:0');
  await page.locator('[data-a="gear+"]').dispatchEvent('pointerdown');
  await expect.poll(() => sent.at(-1)).toBe('gear+');
  expect(pageErrors).toEqual([]);
});

test('the real downhill builds from files on this site only', async ({ page, pageErrors, baseURL }) => {
  test.setTimeout(200_000);
  const foreign: string[] = [], textures: string[] = [], own = [new URL(baseURL!).host, 'fake-supabase.invalid'];     // (the gate's stand-in server)
  page.on('request', r => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && !own.includes(u.host)) foreign.push(r.url()); if (u.pathname.startsWith('/worlds/shared-textures/')) textures.push(u.pathname); });
  await page.goto('/?challenge=downhill');
  await page.waitForFunction(() => (window as any).ride?.world?.built || (window as any).ride?.world?.error, null, { timeout: 150_000, polling: 500 });
  await page.waitForTimeout(3000);                                         // errors in its frame loop come after it has built
  expect(await page.evaluate(() => { const w = (window as any).ride.world; return { built: w.built, error: w.error, stages: w.journey?.stages.length }; })).toEqual({ built: true, error: null, stages: 6 });
  await expect(page.locator('#world-err')).toBeHidden();
  if (process.env['SHOTS']) await page.screenshot({ path: process.env['SHOTS'] + '/downhill.png' });
  expect(textures).toHaveLength(10);
  expect(foreign).toEqual([]);
  const d = await dh(page);
  expect(d.finish).toBeGreaterThan(15_000); expect(d.finish).toBeLessThan(15_600);         // 1.6 + 5.4 + 0.35 + 3.4 + 3.2 + 1.4 km, less 40 m
  expect(d.summit).toBeGreaterThan(6900); expect(d.summit).toBeLessThan(7100);
  expect(pageErrors).toEqual([]);
});
