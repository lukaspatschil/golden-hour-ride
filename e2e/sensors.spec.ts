import { test, expect, waitForFirstFrame } from './fixtures/test';

// CUJ 4: a trainer with FTMS and a heart-rate strap
test.use({ bt: 'ftms' });
test('zeigt Puls und Trittfrequenz, schreibt sie in die TCX-Datei, verbindet neu', async ({ page }) => {
  await page.goto('/?course=valley');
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
  // (points taken before the strap's first value carry none, so wait for one that does)
  await expect.poll(() => page.evaluate(() => (window as any).ride.rideFile()), { timeout: 15_000 }).toContain('<HeartRateBpm><Value>142</Value></HeartRateBpm>');
  const xml: string = await page.evaluate(() => (window as any).ride.rideFile());
  expect(xml).toContain('<Cadence>90</Cadence>');

  // a dropped strap shows "–" and comes back on its own
  await page.evaluate(() => (window as any).__bt.dropHr());
  await expect(page.locator('#h-hr')).toHaveText('–');
  await expect(page.locator('#ds-hr')).toHaveText('Reconnecting…');
  await expect(page.locator('#ds-hr')).toHaveText('Connected', { timeout: 10_000 });
  await expect(page.locator('#h-hr')).toHaveText('142');
  expect(await page.evaluate(() => (window as any).__bt.strapConnects)).toBe(2);

  // a course change reloads the page: both devices rejoin on their own, with no click
  await page.locator('#course').click();
  await page.locator('#places [data-p="leckhampton"]').click();
  await page.waitForURL(/leckhampton/);
  await waitForFirstFrame(page);
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient');
  await expect(page.locator('#ds-hr')).toHaveText('Connected');
  expect(await page.evaluate(() => [(window as any).__bt.connects, (window as any).__bt.strapConnects])).toEqual([1, 1]);

  // a page that comes back after more than 2 minutes only offers to reconnect
  await page.evaluate(() => { addEventListener('pagehide', () => { for (const k of ['golden-hour-ride-rejoin', 'golden-hour-ride-rejoin-hr']) sessionStorage.setItem(k, String(Date.now() - 180_000)); }); });
  await page.reload();
  await waitForFirstFrame(page);
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await expect(page.locator('#bt')).toHaveText('Reconnect');
  await expect(page.locator('#hrbt')).toHaveText('Reconnect');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [(window as any).__bt.connects, (window as any).__bt.strapConnects])).toEqual([0, 0]);
  await page.locator('#hrbt').click();
  await expect(page.locator('#ds-hr')).toHaveText('Connected');
});

test('ein abgeschalteter Trainer lässt den gekoppelten Gurt in Ruhe', async ({ page }) => {
  await page.goto('/?course=valley');
  await page.evaluate(() => { (window as any).ride.setDevices(true); (window as any).__bt.off = true; });
  await page.locator('#hrbt').click();
  await expect(page.locator('#ds-hr')).toHaveText('Connected');
  await page.locator('#bt').click();
  await expect(page.locator('#ds-trainer')).not.toHaveText(/Reconnecting|Connecting|Pick/);
  expect(await page.evaluate(() => (window as any).__bt.strapConnects)).toBe(1);
  await expect(page.locator('#ds-hr')).toHaveText('Connected');
});

test.describe('auf dem Telefon', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('bricht die HUD-Kacheln um, der Puls bleibt im Bild', async ({ page }) => {
    await page.goto('/?course=valley');
    await page.evaluate(() => (window as any).ride.setDevices(true));
    await page.locator('#bt').click();
    await page.locator('#hrbt').click();
    await page.evaluate(() => { (window as any).__bt.setPower(250); (window as any).__bt.setHr(142); (window as any).ride.setDevices(false); });
    await expect(page.locator('#h-hr')).toHaveText('142');
    const box = (await page.locator('#h-hrt').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  });
});
