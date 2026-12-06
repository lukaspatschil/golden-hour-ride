import { test, expect, waitForFirstFrame } from './fixtures/test';

const ride = (page: import('@playwright/test').Page, f: string) => page.evaluate(`window.ride.${f}`);

test('Atlantic Coast: the crown of the road, a storm with no weather buttons, lighthouses and spray, lightning on request', async ({ page, pageErrors }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.locator('#course').click();
  await expect(page.locator('#places button')).toHaveText(['Alps', 'Atlantic Coast', 'Leckhampton Hill', 'Wienerwald', 'The Four Seasons']);
  await page.locator('#places [data-p="coast"]').click();
  await page.waitForURL(/\?course=coast$/);
  await page.goto('/?course=coast&calm');
  await waitForFirstFrame(page);
  expect(await ride(page, 'lane')).toBe(0);
  const built = await ride(page, 'built.coast') as { lighthouses: number; sprays: number };
  expect(built.lighthouses).toBe(2); expect(built.sprays).toBeGreaterThan(0);
  await expect(page.locator('#wx')).toBeHidden();
  await expect(page.locator('#wx button')).toHaveCount(0);
  await page.evaluate(() => (window as any).ride.weather('golden'));
  expect(await ride(page, 'weatherNow()')).toBe('storm');
  await page.evaluate(() => (window as any).ride.flash());
  const t = await ride(page, 'lens().time') as number;
  await expect.poll(() => ride(page, 'lens().time')).toBeGreaterThan(t);
  await page.locator('#course').click();
  await expect(page.locator('#places [data-p="coast"]')).toHaveClass(/on/);
  expect(pageErrors).toEqual([]);
});

test('Atlantic Coast with reduced motion still draws and takes a strike without error', async ({ page, pageErrors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?course=coast&calm');
  await waitForFirstFrame(page);
  await page.evaluate(() => (window as any).ride.flash());
  await page.waitForTimeout(300);
  expect(pageErrors).toEqual([]);
});
