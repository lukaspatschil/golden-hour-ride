import { test, expect, waitForFirstFrame } from './fixtures/test';

test('the pointer hides after 3 s still while riding, and comes back on a move', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.mouse.move(100, 100);
  await expect(page.locator('body')).toHaveClass(/nocursor/, { timeout: 6_000 });
  await page.mouse.move(200, 200);
  await expect(page.locator('body')).not.toHaveClass(/nocursor/);
  await page.locator('#menubtn').click();
  await page.waitForTimeout(4_000);
  await expect(page.locator('body')).not.toHaveClass(/nocursor/);
});
