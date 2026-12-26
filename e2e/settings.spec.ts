import { test, expect, waitForFirstFrame } from './fixtures/test';

const fold = (page: import('@playwright/test').Page, name: string) => page.locator('#menu .fold > button', { hasText: name });

test('Settings show only the usable lines; power − and +, one fold open at a time, Connect your bike, the voice switch', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.locator('#menubtn').click();
  await expect(page.locator('#pwrkeys')).toBeVisible();          // a mouse and keys: − and +, no slider
  for (const id of ['pwrrow', 'gearrow', 'hills']) await expect(page.locator('#' + id)).toBeHidden();   // no trainer
  await expect(page.locator('#seasonrow')).toBeVisible();          // the valley has a Christmas
  const t0 = await page.evaluate(() => (window as any).ride.target);
  await page.locator('#pwmore').click();
  await expect(page.locator('#pwrval2')).toHaveText(`${t0 + 10} W`);
  await fold(page, 'Pacer').click();
  await expect(page.locator('#pacer')).toBeVisible();
  await page.locator('#pacer').click();
  await expect(page.locator('#pacer')).toHaveAttribute('aria-checked', 'true');
  await page.evaluate(() => { const p = (window as any).ride.pacer; p.gap = -200; p.secs = -30; });   // well behind you: you lead
  await expect(page.locator('#h-pw2')).toContainText(/^ahead of the \d+ W pacer$/);
  await expect(page.locator('#h-pacer')).toHaveClass(/lead/);
  await fold(page, 'More').click();
  await expect(page.locator('#pacer')).toBeHidden();
  await expect(page.locator('#logbtn')).toBeVisible();
  await expect(page.locator('#pacerv')).toHaveText(/^\d+ W$/);
  await expect(page.locator('#voicesw')).toHaveAttribute('role', 'switch');
  await page.locator('#connrow').click();
  await expect(page.locator('#devices')).toBeVisible();
  await page.goto('/?course=leckhampton');
  await waitForFirstFrame(page);
  await page.locator('#menubtn').click();
  await expect(page.locator('#seasonrow')).toBeHidden();           // one season: nothing to choose
});

test.describe('with a trainer', () => {
  test.use({ bt: 'ftms' });
  test('gear and hills show, power and Connect your bike go', async ({ page }) => {
    await page.goto('/?course=valley');
    await page.evaluate(() => (window as any).ride.setDevices(true));
    await page.locator('#bt').click();
    await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient');
    await page.locator('#menubtn').click();
    await expect(page.locator('#gearrow')).toBeVisible();
    await expect(page.locator('#hills')).toBeVisible();
    for (const id of ['pwrrow', 'pwrkeys', 'connrow']) await expect(page.locator('#' + id)).toBeHidden();
    await page.locator('#gmore').click();
    await expect(page.locator('#gval')).toHaveText('7');
  });
});
