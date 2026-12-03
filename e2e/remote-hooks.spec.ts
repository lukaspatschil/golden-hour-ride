import { test, expect, waitForFirstFrame } from './fixtures/test';

test('Schalthebel steuert Gang und Wetter', async ({ page }) => {
  // the relay on Spacefast, as the laptop script sees it: taps queued here come back from the next poll
  const queue: { at: number; action: string }[] = [];
  await page.route('**/api/remote/poll**', route => route.fulfill({ json: { now: Date.now(), taps: queue.splice(0) } }));
  await page.route('**/api/remote/state', route => route.fulfill({ json: {} }));
  const tap = (action: string) => queue.push({ at: Date.now(), action });

  await page.goto('/');
  await waitForFirstFrame(page);
  await page.addScriptTag({ url: '/remote/remote-laptop.js' });   // deploy.sh adds it just before </body>
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await page.locator('#rm-btn').click();                           // polling starts only once the phone is paired
  expect(await page.evaluate(() => (window as any).rideRemote.code)).toMatch(/^[a-z0-9]{8}$/);

  await expect(page.locator('#gval')).toHaveText('Gear 6');
  tap('gear+');
  await expect(page.locator('#gval')).toHaveText('Gear 7');
  tap('weather:rain');
  await expect(page.locator('#wx .on')).toHaveText('Rain');

  for (const id of ['c', 'devices', 'devbtn', 'dd-voice', 'gval', 'pless', 'pmore']) await expect(page.locator('#' + id)).toHaveCount(1);
  const hooks = await page.evaluate(() => {
    const r = (window as any).ride;
    return {
      toast: typeof r.toast, say: typeof r.say, setPacer: typeof r.setPacer, setDevices: typeof r.setDevices,
      stopped: typeof r.stopped, pacerOn: typeof r.pacer.on, pacerWait: typeof r.pacer.wait, pacerWatts: typeof r.pacer.watts,
      bikePoint: 'point' in r.bike,
    };
  });
  expect(hooks).toEqual({
    toast: 'function', say: 'function', setPacer: 'function', setDevices: 'function',
    stopped: 'boolean', pacerOn: 'boolean', pacerWait: 'boolean', pacerWatts: 'number', bikePoint: true,
  });
});
