import { test, expect, waitForFirstFrame } from './fixtures/test';

const ride = (page: import('@playwright/test').Page, f: string) => page.evaluate(`window.ride.${f}`);

test('Atlantic Coast: the crown of the road, a storm with no weather buttons, lighthouses and spray, lightning on request', async ({ page, pageErrors }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.locator('#course').click();
  await expect(page.locator('#places button')).toHaveText(['Alps', 'Atlantic Coast', 'Leckhampton Hill', 'Wienerwald', 'The Four Seasons', 'Highland journey', 'Downhill challenge', 'Your worlds…']);
  await page.locator('#places [data-p="coast"]').click();
  await page.waitForURL(/\?course=coast$/);
  await page.goto('/?course=coast&calm');
  await waitForFirstFrame(page);
  expect(await ride(page, 'lane')).toBe(0);
  expect(await ride(page, 'built.coast.lighthouses')).toBe(2);
  await expect.poll(() => ride(page, 'built.coast.sprays')).toBeGreaterThan(0);      // built just after the first frame
  await expect(page.locator('#wx')).toBeHidden();
  await expect(page.locator('#wx button')).toHaveCount(0);
  await page.evaluate(() => (window as any).ride.weather('golden'));
  expect(await ride(page, 'weatherNow()')).toBe('storm');
  expect(await ride(page, 'lens().bleach')).toBe(0);
  await page.evaluate(() => (window as any).ride.flash());
  await expect.poll(() => ride(page, 'lens().bleach'), { intervals: [16] }).toBeGreaterThan(0);
  await page.locator('#course').click();
  await expect(page.locator('#places [data-p="coast"]')).toHaveClass(/on/);
  expect(pageErrors).toEqual([]);
});

test('Atlantic Coast with reduced motion still draws and takes a strike without error', async ({ page, pageErrors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?course=coast&calm');
  await waitForFirstFrame(page);
  const seen = await page.evaluate(() => new Promise<number>(done => {        // the strike's half second, frame by frame: never any flash
    const r = (window as any).ride; r.flash(); let max = 0, n = 0;
    const f = () => { max = Math.max(max, r.lens().bleach); if (++n < 40) requestAnimationFrame(f); else done(max); }; f();
  }));
  expect(seen).toBe(0);
  expect(pageErrors).toEqual([]);
});
