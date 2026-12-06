import { test, expect, waitForFirstFrame } from './fixtures/test';

const ride = (page: import('@playwright/test').Page, f: string) => page.evaluate(`window.ride.${f}`);

test('The Four Seasons: begins in autumn, the buttons pick the season, each lap moves the year on, the weather follows it', async ({ page, pageErrors }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.locator('#course').click();
  await page.locator('#places [data-p="seasons"]').click();
  await page.waitForURL(/\?course=seasons$/);                      // from the course menu: always autumn
  await waitForFirstFrame(page);
  await page.locator('#menubtn').click();
  await expect(page.locator('#season .on')).toHaveText('Autumn');
  await expect(page.locator('#wx')).toBeHidden();                  // the year brings the weather
  expect(await ride(page, 'year')).toBeCloseTo(2.55, 2);
  await page.evaluate(() => (window as any).ride.weather('rain'));    // voice, keys and the phone cannot set a weather here
  expect(await ride(page, 'weatherNow()')).toBe('autumn');
  const len = await page.evaluate(() => fetch('courses/seasons/course.json').then(r => r.json()).then(c => c.length));
  for (const f of [0.4, 0.75]) {                                   // on into winter, in jumps under half a lap so they count forward
    await page.evaluate(s => { (window as any).ride.s = s; }, len * f);
    await expect.poll(() => ride(page, 'year')).toBeGreaterThan(2.5 + f);
  }
  await page.locator('#season [data-s="spring"]').click();
  await page.waitForURL(/\?course=seasons&season=spring$/);
  await waitForFirstFrame(page);
  expect(await ride(page, 'year')).toBeCloseTo(0.5, 2);
  expect(pageErrors).toEqual([]);
});
