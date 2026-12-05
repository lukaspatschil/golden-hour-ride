import { test, expect, waitForFirstFrame } from './fixtures/test';

// the canvas's own pixels, not a screenshot: the scene shows through the panel's blur and never holds still
const pixels = (page: import('@playwright/test').Page) => page.evaluate(() => (document.getElementById('minimap') as HTMLCanvasElement).toDataURL());

for (const course of ['valley', 'leckhampton']) test(`Minimap auf ${course}: sichtbar, mit H verborgen, eigener Punkt wandert`, async ({ page }) => {
  await page.goto(`/?course=${course}`);
  await waitForFirstFrame(page);
  const map = page.locator('#minimap');
  await expect(map).toBeVisible();
  const before = await pixels(page);
  await page.evaluate(() => { const r = (window as any).ride; r.s += 400; });
  await expect.poll(async () => (await pixels(page)) === before).toBe(false);
  await page.keyboard.press('h');
  await expect(map).toBeHidden();
  await page.keyboard.press('h');
  await expect(map).toBeVisible();
});

test('Minimap fehlt auf dem Handy', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#minimap')).toHaveCount(1);
  await expect(page.locator('#minimap')).toBeHidden();
});
