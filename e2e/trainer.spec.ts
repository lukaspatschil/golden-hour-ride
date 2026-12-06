import { test, expect } from './fixtures/test';

test.describe('FTMS', () => {
  test.use({ bt: 'ftms' });
  test('verbindet, liest Leistung, sendet Steigung, verbindet neu', async ({ page }) => {
    await page.goto('/?course=valley');
    await page.evaluate(() => (window as any).ride.setDevices(true));
    await page.locator('#bt').click();
    await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient');
    await expect(page.locator('#devlabel')).toHaveText('Bike connected');
    await page.evaluate(() => (window as any).__bt.setPower(312));
    await expect(page.locator('#pwr')).toHaveValue('310');
    await expect.poll(() => page.evaluate(() => (window as any).ride.target)).toBe(312);
    await expect.poll(() => page.evaluate(() => (window as any).__bt.grades.length)).toBeGreaterThan(0);
    await page.evaluate(() => (window as any).__bt.drop());
    await expect(page.locator('#ds-trainer')).toHaveText('Reconnecting…');
    await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient', { timeout: 10_000 });
    expect(await page.evaluate(() => (window as any).__bt.connects)).toBe(2);
  });
});

test.describe('nur Cycling Power', () => {
  test.use({ bt: 'power' });
  test('zeigt power only', async ({ page }) => {
    await page.goto('/?course=valley');
    await page.evaluate(() => (window as any).ride.setDevices(true));
    await page.locator('#bt').click();
    await expect(page.locator('#devlabel')).toHaveText('Bike: power only');
    await expect(page.locator('#ds-trainer')).toHaveText('Power only: no gears or hills');
  });
});
