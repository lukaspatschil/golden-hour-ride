import { test, expect, waitForFirstFrame } from './fixtures/test';
import type { Page } from '@playwright/test';

const gaze = (page: Page) => page.evaluate(() => { const g = (window as any).ride.gaze; return { yaw: g.yaw, pitch: g.pitch, held: g.held }; });

test('Ziehen dreht den Kopf, loslassen schaut zurück; ein Ziehen ist kein Klick', async ({ page, pageErrors }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.locator('#menubtn').click();
  await expect(page.locator('#menu')).toBeVisible();
  const vp = page.viewportSize()!, cx = vp.width / 2, cy = vp.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.mouse.move(cx - 300, cy - 60, { steps: 5 });
  const g = await gaze(page);
  expect(g.yaw).toBeLessThan(-0.5); expect(g.pitch).toBeLessThan(0); expect(g.held).toBe(true);
  await expect(page.locator('#c')).toHaveClass(/looking/);
  await page.mouse.up();
  await expect(page.locator('#menu')).toBeVisible();                // the drag's click did not close the menu
  await expect.poll(async () => (await gaze(page)).yaw, { timeout: 5_000 }).toBe(0);
  await page.mouse.click(cx, cy);                                     // a plain click still does
  await expect(page.locator('#menu')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('Ziehen auf der Karte, dem HUD oder einem Knopf dreht den Kopf nicht', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await expect(page.locator('#loading')).toHaveCount(0);
  for (const id of ['minimap', 'hud', 'menubtn']) {
    const b = (await page.locator('#' + id).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 200, y, { steps: 4 });
    expect((await gaze(page)).yaw, id).toBe(0);
    await page.mouse.up();
  }
});

test('Im sauberen Bild bleibt es nach dem Ziehen sauber', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.evaluate(() => document.body.classList.add('clean'));
  await page.mouse.move(400, 300); await page.mouse.down(); await page.mouse.move(600, 300, { steps: 4 }); await page.mouse.up();
  await expect(page.locator('body')).toHaveClass(/clean/);
});
