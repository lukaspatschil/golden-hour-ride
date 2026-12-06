import { test, expect } from './fixtures/test';
import { legacyStorage } from './fixtures/storage';
import type { Page } from '@playwright/test';

test.use({ storage: legacyStorage, bt: 'ftms' });

// Signed in, the old log and ghosts move to the server as rides; the settings stay.
test('nach dem Login: Log und Ghosts auf dem Server, lokal gelöscht, Einstellungen bleiben', async ({ page, server }) => {
  await page.goto('/?course=valley');
  await expect.poll(() => server.rides.length).toBe(3);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter(k => k === 'golden-hour-ride-log' || k.startsWith('golden-hour-ride-ghost-'))).toEqual([]);
  for (const k of ['golden-hour-ride-hills', 'golden-hour-ride-trainer', 'golden-hour-ride-welcomed']) expect(keys).toContain(k);
  // the log's rides, with the ghosts as their tracks
  expect(server.rides.map(r => [r.course_id, r.distance_m]).sort()).toEqual([['leckhampton', 8500], ['valley', 12000], ['valley', 20500]]);
  expect(server.tracks.size).toBe(3);
  await expect(page.locator('#ghostv')).toHaveText('28.8 km/h');
  await expect(page.locator('#bt')).toHaveText('Reconnect');
  await expect(page.locator('#hval')).toHaveText('70 %');
  // a reload sends nothing twice
  await page.reload();
  await expect(page.locator('#ghostv')).toHaveText('28.8 km/h');
  expect(server.rides).toHaveLength(3);
});

// Signed out, the browser keeps its ride log and ghost as before.
test.describe('abgemeldet', () => {
test.use({ session: false });


const stored = (page: Page, key: string) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

test('liest alle alten Schlüssel', async ({ page }) => {
  await page.goto('/?course=valley');
  // stop the ride at 0 m, or it reaches 100 m and joins the log as a fourth ride
  await page.evaluate(() => { const r = (window as any).ride; r.stopped = true; r.dist = 0; });
  await page.locator('#menubtn').click();
  await page.locator('#menu .fold > button', { hasText: 'More' }).click();
  await page.locator('#logbtn').click();
  await expect(page.locator('#log')).toContainText('41.0');
  await expect(page.locator('#log .tot')).toContainText('3rides');
  await expect(page.locator('#log table tr')).toHaveCount(3);
  await expect(page.locator('#ghost')).toBeEnabled();
  await expect(page.locator('#ghostv')).toHaveText('28.8 km/h');
  await expect(page.locator('#bt')).toHaveText('Reconnect');
  await expect(page.locator('#hval')).toHaveText('70 %');
});

// a ride of 500 m at 36 km/h, faster than the kept ghost's 28.8 km/h
const rideFastAndFar = (page: Page) => page.evaluate(() => {
  const r = (window as any).ride;
  r.dist = 500;
  r.trace.length = 0;
  for (let i = 0; i < 400; i++) r.trace.push(i * 10);
});

for (const event of ['pagehide', 'visibilitychange'] as const) {
  test(`${event} speichert Log und Ghost`, async ({ page }) => {
    await page.goto('/?course=valley');
    await rideFastAndFar(page);
    await page.evaluate(e => {
      if (e === 'pagehide') { dispatchEvent(new Event('pagehide')); return; }
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, event);
    const log = await stored(page, 'golden-hour-ride-log');
    expect(log).toHaveLength(4);
    expect(log[3].m).toBeGreaterThanOrEqual(500);
    const ghost = await stored(page, 'golden-hour-ride-ghost-valley');
    expect(ghost.t).not.toBe('2026-11-16T17:00:00.000Z');
    expect(ghost.d.length).toBeGreaterThanOrEqual(400);
  });
}
});
