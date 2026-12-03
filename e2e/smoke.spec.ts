import { test, expect, waitForFirstFrame } from './fixtures/test';
import { lumaStdDev } from './fixtures/pixels';

test('/ lädt, zeichnet und fährt', async ({ page, pageErrors }) => {
  await page.goto('/');
  await waitForFirstFrame(page);
  expect(await lumaStdDev(page, await page.locator('#c').screenshot())).toBeGreaterThan(8);
  // the slider lives in the closed settings menu, so set it the way the input event would
  await page.locator('#pwr').evaluate((el: HTMLInputElement) => { el.value = '200'; el.dispatchEvent(new Event('input')); });
  expect(await page.evaluate(() => (window as any).ride.target)).toBe(200);
  const d0 = await page.evaluate(() => (window as any).ride.dist);
  await expect.poll(() => page.evaluate(() => (window as any).ride.dist), { timeout: 5_000 }).toBeGreaterThan(d0);
  expect(pageErrors).toEqual([]);
});
