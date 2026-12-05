import { test, expect } from './fixtures/test';

// CUJ 4: a trainer with FTMS and a heart-rate strap
test.use({ bt: 'ftms' });
test('zeigt Puls und Trittfrequenz, schreibt sie in die TCX-Datei, verbindet neu', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#h-hrt')).toBeHidden();
  await expect(page.locator('#h-cadt')).toBeHidden();
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await page.locator('#bt').click();
  await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient');
  await page.locator('#hrbt').click();
  await expect(page.locator('#ds-hr')).toHaveText('Connected');
  await expect(page.locator('#hrbt')).toHaveText('Change');
  await page.evaluate(() => { (window as any).__bt.setPower(250); (window as any).__bt.setHr(142); });
  await expect(page.locator('#h-hr')).toHaveText('142');
  await expect(page.locator('#h-cad')).toHaveText('90');

  // the ride file carries both once a few points are in
  await expect.poll(() => page.evaluate(() => (window as any).ride.track.length), { timeout: 15_000 }).toBeGreaterThan(2);
  const xml: string = await page.evaluate(() => (window as any).ride.rideFile());
  expect(xml).toContain('<HeartRateBpm><Value>142</Value></HeartRateBpm>');
  expect(xml).toContain('<Cadence>90</Cadence>');

  // a dropped strap shows "–" and comes back on its own
  await page.evaluate(() => (window as any).__bt.dropHr());
  await expect(page.locator('#h-hr')).toHaveText('–');
  await expect(page.locator('#ds-hr')).toHaveText('Reconnecting…');
  await expect(page.locator('#ds-hr')).toHaveText('Connected', { timeout: 10_000 });
  await expect(page.locator('#h-hr')).toHaveText('142');
  expect(await page.evaluate(() => (window as any).__bt.strapConnects)).toBe(2);

  // after a reload both devices offer to reconnect
  await page.reload();
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await expect(page.locator('#bt')).toHaveText('Reconnect');
  await expect(page.locator('#hrbt')).toHaveText('Reconnect');
  await page.locator('#hrbt').click();
  await expect(page.locator('#ds-hr')).toHaveText('Connected');
});
