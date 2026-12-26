import { test, expect, waitForFirstFrame } from './fixtures/test';

test('?stream gathers the numbers into one strip, is kept, and the menu turns it off', async ({ page }) => {
  await page.goto('/?stream=Lukas');
  await waitForFirstFrame(page);
  await expect(page.locator('#title')).toBeHidden();
  await expect(page.locator('#streambar')).toBeVisible();
  await expect(page.locator('#sb-a')).toContainText('Lukas · Alps');
  await expect(page.locator('#sb-b')).toHaveText(/^\d+ W · \d+ km\/h · [+-]\d+\.\d %/);
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#minimap')).toBeHidden();
  await page.mouse.move(100, 100);
  await expect(page.locator('body')).toHaveClass(/nocursor/, { timeout: 6_000 });
  await expect(page.locator('#menubtn')).toHaveCSS('opacity', '0');   // no faint cog on a broadcast

  await page.goto('/?course=valley');                              // the address is for one visit: not kept
  await waitForFirstFrame(page);
  await expect(page.locator('#streambar')).toBeHidden();
  await page.keyboard.press('m');
  await page.locator('#menu .fold > button', { hasText: 'More' }).click();
  await page.locator('#stream').click();     // the switch is kept
  await page.reload();
  await waitForFirstFrame(page);
  await expect(page.locator('#streambar')).toBeVisible();
  await page.goto('/?course=valley&stream=off');
  await waitForFirstFrame(page);
  await expect(page.locator('#streambar')).toBeHidden();
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.keyboard.press('m');
  await page.locator('#menu .fold > button', { hasText: 'More' }).click();
  await page.locator('#sname').press('h');                           // typing the name presses no ride keys
  await expect(page.locator('body')).not.toHaveClass(/clean/);
  await expect(page.locator('#sname')).toHaveValue(/h/);
  await expect(page.locator('#stream')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#stream').click();
  await expect(page.locator('#streambar')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
});

test('the lap gap moves into the strip', async ({ page }) => {
  await page.goto('/?course=valley&stream');
  await waitForFirstFrame(page);
  await page.evaluate(() => { const r = (window as any).ride; r.setLapTarget('steady'); r.lap.t = 30; });
  await expect(page.locator('#sb-a')).toContainText(/Lap 1$/);
  await expect(page.locator('#sb-b')).toHaveText(/ · (\d+ s (ahead of|behind) |level with )Steady$/);
  await expect(page.locator('#lapgap')).toBeHidden();
});
