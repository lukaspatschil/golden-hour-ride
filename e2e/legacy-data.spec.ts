import { test, expect } from './fixtures/test';
import { legacyStorage } from './fixtures/storage';
import type { Page } from '@playwright/test';

test.use({ storage: legacyStorage, bt: 'ftms' });

const stored = (page: Page, key: string) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

test('liest alle alten Schlüssel', async ({ page }) => {
  await page.goto('/');
  // stop the ride at 0 m, or it reaches 100 m and joins the log as a fourth ride
  await page.evaluate(() => { const r = (window as any).ride; r.stopped = true; r.dist = 0; });
  await page.locator('#menubtn').click();
  await page.locator('#logbtn').click();
  await expect(page.locator('#log')).toContainText('41.0');
  await expect(page.locator('#log .tot')).toContainText('3rides');
  await expect(page.locator('#log table tr')).toHaveCount(3);
  await expect(page.locator('#ghost')).toBeEnabled();
  await expect(page.locator('#ghost')).toHaveText('Ghost: 28.8 km/h');
  await expect(page.locator('#bt')).toHaveText('Reconnect');
  await expect(page.locator('#hval')).toHaveText('Hills 70 %');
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
    await page.goto('/');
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
