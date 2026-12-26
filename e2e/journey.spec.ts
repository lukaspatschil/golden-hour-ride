import { readFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';
import type { Page } from '@playwright/test';

// The Highland journey (upstream plan 27). The real world takes long to build, so most tests ride a small stand-in journey
// served in place of its files; the last one builds the real thing. Worlds need the Local Network Access grant (worlds.spec.ts).
test.use({ permissions: ['local-network-access'] });
const KEY = 'golden-hour-ride-journey-highlands';

async function little(page: Page) {
  await page.route('**/journeys/highlands/files.json', r => r.fulfill({ json: [['world.js', 'text/javascript']] }));
  await page.route('**/journeys/highlands/world.js', r => r.fulfill({ contentType: 'text/javascript', body: readFileSync('e2e/fixtures/worlds/journey/world.js', 'utf8') }));
}
const trip = (page: Page) => page.evaluate(() => { const t = (window as any).ride.journey; return { finish: t.finish, save: t.save, arrived: t.arrived, s: (window as any).ride.s }; });

test.describe('picking up where you stopped', () => {
  test.use({ storage: { 'golden-hour-ride-welcomed': '1', [KEY]: JSON.stringify({ s: 3100, rides: 2, done: 0, began: 1, ends: [1500, 3100] }) } });
  test('the bar says the day and the place, J opens the map, and arriving ends the journey', async ({ page, pageErrors }) => {
    await little(page);
    await page.goto('/?journey=highlands');
    await waitForFirstFrame(page);
    await expect(page.locator('#title')).toBeHidden();
    await expect(page.locator('#course')).toHaveText('Highland journey ▾');
    const { finish, s } = await trip(page);
    expect(finish).toBeGreaterThan(6100); expect(finish).toBeLessThan(6300);           // 40 m short of the half circle's end
    expect(s).toBeGreaterThan(3099);
    await expect(page.locator('#jbar')).toContainText('Day 3');
    await expect(page.locator('#jbar')).toContainText(`3.1 of ${Math.round(finish / 1000)} km · The pass`);
    // laps, ghost and minimap are off; the valley is hidden under the world
    await expect(page.locator('#minimap')).toBeHidden();
    await page.keyboard.press('m');
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#menu .fold:has(#laptarget)')).toBeHidden();                // its heading shows on any other course
    await expect(page.locator('#menu .row:has(#ghost)')).toHaveAttribute('hidden', '');       // (inside a closed fold)
    await page.keyboard.press('m');
    expect(await page.evaluate(() => (window as any).ride.world.built)).toBe(true);
    await page.keyboard.press('j');
    await expect(page.locator('#jmap')).toBeVisible();
    await expect(page.locator('#jm-sub')).toContainText('Day 3');
    await expect(page.locator('#jm-st > div')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(page.locator('#jmap')).toBeHidden();
    await page.locator('#jbar').click();
    await expect(page.locator('#jmap')).toBeVisible();
    await page.locator('#jm-x').click();
    await expect(page.locator('#jmap')).toBeHidden();
    // Restart from near the end goes back to where this ride began, without arriving
    await page.evaluate(f => { (window as any).ride.s = f - 300; }, finish);
    await page.waitForTimeout(200);
    await page.evaluate(() => (window as any).ride.restart());
    await page.waitForTimeout(300);
    expect(await trip(page)).toMatchObject({ arrived: false, save: { done: 0 } });
    expect(Math.abs((await trip(page)).s - 3100)).toBeLessThan(40);
    // skipping never wraps past the end back to the start
    await page.evaluate(f => { (window as any).ride.s = f - 100; }, finish);
    await page.keyboard.press('ArrowRight');
    expect((await trip(page)).s).toBeGreaterThan(finish - 120);
    await expect(page.locator('#lapsay')).toContainText('You have arrived');
    const done = await trip(page);
    expect(done.arrived).toBe(true); expect(done.save.done).toBeGreaterThan(0); expect(done.save.ends[2]).toBe(finish);
    expect(JSON.parse(await page.evaluate(k => localStorage.getItem(k)!, KEY)).done).toBeGreaterThan(0);
    await expect(page.locator('#done')).toBeVisible({ timeout: 12_000 });               // the ride stops by itself
    await page.reload();
    await waitForFirstFrame(page);
    await expect(page.locator('#jdone')).toBeVisible();
    await expect(page.locator('#jdone')).toContainText('in 3 rides');
    expect(Math.abs((await trip(page)).s - (finish - 4000))).toBeLessThan(40);
    await page.locator('#jd-again').click();
    await expect(page.locator('#jdone')).toBeHidden();
    expect(await trip(page)).toMatchObject({ save: { rides: 0, done: 0 } });
    expect((await trip(page)).s).toBeLessThan(50);
    expect(pageErrors).toEqual([]);
  });
});

test('the real Highland journey builds from files on this site only', async ({ page, pageErrors, baseURL }) => {
  test.setTimeout(200_000);
  const foreign: string[] = [], textures: string[] = [], own = [new URL(baseURL!).host, 'fake-supabase.invalid'];     // (the gate's stand-in server)
  page.on('request', r => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && !own.includes(u.host)) foreign.push(r.url()); if (u.pathname.startsWith('/worlds/shared-textures/')) textures.push(u.pathname); });
  await page.goto('/?journey=highlands');
  await page.waitForFunction(() => (window as any).ride?.world?.built || (window as any).ride?.world?.error, null, { timeout: 150_000, polling: 500 });
  await page.waitForTimeout(3000);                                         // errors in its frame loop come after it has built
  expect(await page.evaluate(() => { const w = (window as any).ride.world; return { built: w.built, error: w.error, stages: w.journey?.stages.length }; })).toEqual({ built: true, error: null, stages: 7 });
  await expect(page.locator('#world-err')).toBeHidden();
  if (process.env['SHOTS']) { await page.screenshot({ path: process.env['SHOTS'] + '/ride.png' }); await page.keyboard.press('j'); await page.waitForTimeout(500); await page.screenshot({ path: process.env['SHOTS'] + '/map.png' }); }
  expect(textures).toHaveLength(10);
  expect(foreign).toEqual([]);
  const { finish } = await trip(page);
  expect(finish).toBeGreaterThan(98_000); expect(finish).toBeLessThan(101_000);
  expect(pageErrors).toEqual([]);
});
