import { test, expect } from './fixtures/test';

// Automated browsers skip the quote hold (src/ui/loading.ts); here the page believes a person is looking, to see the hold.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
});

test('Zitat, Kursname, dann „Ready“ und ein Klick fährt los', async ({ page }) => {
  await page.goto('/?course=valley&quote=2');
  await expect(page.locator('#quote')).toHaveText('Ride as much or as little, or as long or as short as you feel. But ride.');
  await expect(page.locator('#quoteby')).toHaveText('Eddy Merckx');
  await expect(page.locator('#loading')).toHaveClass(/hint/);
  await expect(page.locator('#loadmsg')).toHaveText('Ready · click to ride');
  await expect(page.locator('#hud')).toBeHidden();
  await page.mouse.click(10, 300);
  await expect(page.locator('#loading')).toHaveCount(0);
  await expect(page.locator('#hud')).toBeVisible();
});

test('die Ladezeile nennt den Kurs', async ({ page }) => {
  await page.route(/leckhampton\/course\.json/, async r => { await new Promise(f => setTimeout(f, 1500)); await r.continue(); });
  await page.goto('/?course=leckhampton&quote=1', { waitUntil: 'commit' });   // the load event comes after the line has changed
  await expect(page.locator('#loadmsg')).toHaveText('Building Leckhampton Hill…');
});

test('ein Kurswechsel (neu laden) hält das Zitat nicht noch einmal', async ({ page }) => {
  await page.goto('/?course=valley&quote=2', { waitUntil: 'commit' });   // the load event waits for the scene, by when the hold may be over
  // the quote is up (the skip key is listened for) while the cover still stands; waiting for the drawn ride (.hint)
  // instead could miss the cover on a slow machine, where the hold runs out before the first frame
  await expect(page.locator('#quote')).not.toBeEmpty();
  // the key and the look at the cover in one task, so the cover cannot go between them (it fades on its own once held)
  const covered = await page.evaluate(() => { const up = !!document.getElementById('loading'); dispatchEvent(new KeyboardEvent('keydown', { key: 'h' })); return up; });
  await expect(page.locator('#loading')).toHaveCount(0, { timeout: 30_000 });   // gone at the first frame, which a busy machine takes a while to draw
  // h skipped the quote and was not the clean-screen shortcut; only if the cover had already gone is it the shortcut
  if (covered) await expect(page.locator('body')).not.toHaveClass(/clean/);
  else await expect(page.locator('body')).toHaveClass(/clean/);
  await page.goto('/?course=leckhampton&quote=2');
  await expect(page.locator('#loading')).toHaveCount(0, { timeout: 4_000 });   // quote 2 alone would hold for 5.6 s
});

test('?quote=0 hält nicht', async ({ page }) => {
  await page.goto('/?course=valley&quote=0');
  await expect(page.locator('#loading')).toHaveCount(0, { timeout: 30_000 });
});
