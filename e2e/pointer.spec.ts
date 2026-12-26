import { test, expect, waitForFirstFrame } from './fixtures/test';

test.use({ idleBlocksClicks: true });

test('the pointer hides after 3 s still while riding, and comes back on a move', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.mouse.move(100, 100);
  await expect(page.locator('body')).toHaveClass(/nocursor/, { timeout: 6_000 });
  await page.mouse.move(200, 200);
  await expect(page.locator('body')).not.toHaveClass(/nocursor/);
  await expect(page.locator('body')).toHaveClass(/nocursor/, { timeout: 6_000 });
  await page.keyboard.press('m');                                    // opened without the mouse: the pointer comes back
  await expect(page.locator('body')).not.toHaveClass(/nocursor/);
  await page.waitForTimeout(4_000);
  await expect(page.locator('body')).not.toHaveClass(/nocursor/);
});

test('the buttons fade with the idle pointer, the cog stays faint, and a key brings them back', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.mouse.move(100, 100);
  await expect(page.locator('body')).toHaveClass(/nocursor/, { timeout: 6_000 });
  await expect(page.locator('#place')).toHaveCSS('opacity', '0');
  await expect(page.locator('#place')).toHaveCSS('pointer-events', 'none');   // a tap on a hidden button only wakes the screen
  await expect(page.locator('#menubtn')).toHaveCSS('opacity', '0.45');
  await page.keyboard.press('ArrowUp');                              // riding keys leave the screen clear
  await expect(page.locator('body')).toHaveClass(/nocursor/);
  await page.keyboard.press('Shift');
  await expect(page.locator('body')).not.toHaveClass(/nocursor/);
  await expect(page.locator('#place')).toHaveCSS('opacity', '1');
});
