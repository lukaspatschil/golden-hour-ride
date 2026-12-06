import { readFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';

test('Stop zeigt Zusammenfassung und TCX, die Fahrt landet auf dem Server und ist der nächste Ghost', async ({ page, server }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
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
  await expect(page.locator('#d-save')).toHaveText('Saved');

  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#tcx').click()]);
  expect(download.suggestedFilename()).toMatch(/^golden-hour-ride-\d{4}-\d{2}-\d{2}-\d{4}\.tcx$/);
  const xml = readFileSync(await download.path(), 'utf8');
  const parsed = await page.evaluate(x => {
    const doc = new DOMParser().parseFromString(x, 'application/xml');
    return { broken: doc.getElementsByTagName('parsererror').length, points: doc.getElementsByTagName('Trackpoint').length };
  }, xml);
  expect(parsed.broken).toBe(0);
  expect(parsed.points).toBe(await page.evaluate(() => (window as any).ride.track.length));

  expect(server.rides).toHaveLength(1);
  expect(server.rides[0]).toMatchObject({ course_id: 'valley', course_version: 1 });
  expect(server.rides[0]!.distance_m).toBeGreaterThanOrEqual(2800);
  expect(server.rides[0]!.duration_s).toBeGreaterThanOrEqual(400);
  expect(server.tracks.has(server.rides[0]!.track_path)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('golden-hour-ride-log'))).toBeNull();

  // the next ride races it: 7 m/s is 25.2 km/h
  await page.goto('/?course=valley');
  await expect(page.locator('#ghost')).toHaveText('Ghost: 25.2 km/h');
});

test('Restart setzt zurück und behält die Fahrt wie Stop', async ({ page, server }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  const s0 = await page.evaluate(() => (window as any).ride.s);
  await page.evaluate(() => {
    const r = (window as any).ride;
    r.time = 400; r.dist = 2800; r.s += 2800;
    r.track = Array.from({ length: 400 }, (_, i) => [Date.now() - (400 - i) * 1000, 0, 100, 0, i * 7, 7, 200]);
  });
  await page.locator('#menubtn').click();
  await page.locator('#restart').click();
  await expect(page.locator('#restart')).toHaveText('Restart now?');
  await page.locator('#restart').click();
  await expect(page.locator('#toast')).toHaveText('Back to the start');
  await expect(page.locator('#menu')).toBeHidden();
  const r = await page.evaluate(() => { const r = (window as any).ride; return { dist: r.dist, time: r.time, stopped: r.stopped, s: r.s }; });
  // reset happened (the ride had 2.8 km and 400 s); loose bounds, so a slow machine still passes
  expect(r.dist).toBeLessThan(100); expect(r.time).toBeLessThan(15); expect(r.stopped).toBe(false);
  expect(r.s - s0).toBeLessThan(150);
  expect(server.rides).toHaveLength(1);
  expect(server.rides[0]!.distance_m).toBeGreaterThanOrEqual(2800);

  expect(await page.evaluate(() => (window as any).ride.say('start again'))).toBe('Back to the start');
  expect(await page.evaluate(() => (window as any).ride.say('start'))).toBe('Riding');
});
