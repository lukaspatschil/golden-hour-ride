import { readFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';
import type { Page } from '@playwright/test';

// CUJ 1: the server goes down during a ride. The ride goes on, waits in the buffer (IndexedDB), and uploads later.
const waiting = (page: Page) => page.evaluate(() => new Promise<number>((ok, fail) => {
  const r = indexedDB.open('golden-hour-ride', 1);
  r.onsuccess = () => { const q = r.result.transaction('pending').objectStore('pending').count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; };
  r.onerror = () => fail(r.error);
}));
// 2.8 km so far, as if ridden
const rideFar = (page: Page) => page.evaluate(() => {
  const r = (window as any).ride;
  r.time = 400; r.dist = 2800;
  r.track = Array.from({ length: 400 }, (_, i) => [Date.now() - (400 - i) * 1000, 0, 100, 0, i * 7, 7, 200]);
});

test('Server fällt aus: Fahrt läuft weiter, wartet im Puffer, lädt später hoch', async ({ page, server }) => {
  test.setTimeout(150_000);
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  const dot = page.locator('#netdot');
  await expect(dot).toHaveClass(/\bok\b/);

  server.down = true;
  await rideFar(page);
  // the 30 s save: the ride is buffered, the server does not answer, the ride rolls on
  await expect(dot).toHaveClass(/\bwarn\b/, { timeout: 45_000 });
  const d = await page.evaluate(() => (window as any).ride.dist);
  await expect.poll(() => page.evaluate(() => (window as any).ride.dist)).toBeGreaterThan(d);
  expect(await waiting(page)).toBe(1);

  await page.reload();
  await waitForFirstFrame(page);
  expect(await waiting(page)).toBe(1);

  await rideFar(page);
  await page.locator('#menubtn').click();
  await page.locator('#stop').click();
  await expect(page.locator('#d-save')).toHaveText('Will upload when online');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#tcx').click()]);
  expect(readFileSync(await download.path(), 'utf8')).toContain('<Trackpoint>');
  expect(await waiting(page)).toBe(2);
  await expect(dot).toHaveClass(/\bwarn\b/);

  server.down = false;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await expect.poll(() => server.rides.length).toBe(2);
  await expect.poll(() => waiting(page)).toBe(0);
  await expect(dot).toHaveClass(/\bok\b/);
});
