import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures/test';

test('Stop zeigt Zusammenfassung, TCX und Log-Eintrag', async ({ page }) => {
  await page.goto('/');
  // a 400 s ride of 2.8 km, set through the test hook instead of riding it for real
  await page.evaluate(() => {
    const r = (window as any).ride;
    r.time = 400; r.dist = 2800;
    r.track = Array.from({ length: 400 }, (_, i) => [Date.now() - (400 - i) * 1000, 0, 100, 0, i * 7, 7, 200]);
    r.trace.length = 0;
    for (let i = 0; i < 400; i++) r.trace.push(i * 7);
  });
  await page.locator('#menubtn').click();
  await page.locator('#stop').click();

  await expect(page.locator('#done')).toBeVisible();
  await expect(page.locator('#d-km')).toHaveText(/^2\.8/);
  await expect(page.locator('#d-ghost')).toContainText('Your fastest ride here');

  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#tcx').click()]);
  expect(download.suggestedFilename()).toMatch(/^golden-hour-ride-\d{4}-\d{2}-\d{2}-\d{4}\.tcx$/);
  const xml = readFileSync(await download.path(), 'utf8');
  const parsed = await page.evaluate(x => {
    const doc = new DOMParser().parseFromString(x, 'application/xml');
    return { broken: doc.getElementsByTagName('parsererror').length, points: doc.getElementsByTagName('Trackpoint').length };
  }, xml);
  expect(parsed.broken).toBe(0);
  expect(parsed.points).toBe(await page.evaluate(() => (window as any).ride.track.length));

  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('golden-hour-ride-log') ?? '[]'));
  expect(log.some((r: any) => r.c === 'valley' && r.m >= 2800)).toBe(true);
  const ghost = await page.evaluate(() => JSON.parse(localStorage.getItem('golden-hour-ride-ghost-valley') ?? 'null'));
  expect(ghost.d.length).toBeGreaterThanOrEqual(400);
});
