import { test, expect, waitForFirstFrame } from './fixtures/test';

test.use({ bt: 'ftms' });                                         // gears need a smart trainer

test('Schalthebel steuert Gang und Wetter', async ({ page }) => {
  // the relay, as the laptop script sees it: taps queued here come back from the next poll
  const queue: { at: number; action: string }[] = [];
  await page.route('**/api/remote/poll**', route => route.fulfill({ json: { now: Date.now(), taps: queue.splice(0) } }));
  await page.route('**/api/remote/state', route => route.fulfill({ json: {} }));
  const tap = (action: string) => queue.push({ at: Date.now(), action });

  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await page.locator('#bt').click();
  await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient');
  await page.waitForFunction(() => (window as any).rideRemote);
  await page.locator('#rm-btn').click();                           // polling starts only once the phone is paired
  expect(await page.evaluate(() => (window as any).rideRemote.code)).toMatch(/^[a-z0-9]{8}$/);

  await expect(page.locator('#gval')).toHaveText('6');
  tap('gear+');
  await expect(page.locator('#gval')).toHaveText('7');
  tap('weather:rain');
  await expect(page.locator('#wx .on')).toHaveText('Rain');
  tap('restart');
  await expect(page.locator('#toast')).toHaveText('Back to the start');
  tap('glance:right');
  await expect(page.locator('#toast')).toHaveText('Looking right');
  await expect.poll(() => page.evaluate(() => (window as any).ride.gaze.yaw)).toBeLessThan(-0.5);
  tap('look:90:0');
  await expect(page.locator('#toast')).toHaveText('Looking around · from your phone');
  await expect.poll(() => page.evaluate(() => (window as any).ride.gaze.yaw)).toBeGreaterThan(1.4);
  tap('look:off');
  await expect.poll(() => page.evaluate(() => (window as any).ride.gaze.yaw)).toBe(0);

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

test('Ohne Trainer ändern hoch und runter die Leistung', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  const say = (w: string) => page.evaluate(x => (window as any).ride.say(x), w);
  expect(await say('gear up')).toBe('Power 240 W');
  expect(await say('down')).toBe('Power 220 W');
  expect(await say('gear four')).toBe('Gears need a smart trainer');
  await expect(page.locator('#gval')).toHaveText('6');
});

test('the phone keeps its pairing across a course change, and the code stays out of the address', async ({ page }) => {
  const queue: { at: number; action: string }[] = [], polled: string[] = [];
  await page.route('**/api/remote/poll**', route => { polled.push(route.request().url()); return route.fulfill({ json: { now: Date.now(), taps: queue.splice(0) } }); });
  await page.route('**/api/remote/state', route => route.fulfill({ json: {} }));
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.evaluate(() => (window as any).ride.setDevices(true));
  await page.waitForFunction(() => (window as any).rideRemote);
  await page.locator('#rm-btn').click();
  const code: string = await page.evaluate(() => (window as any).rideRemote.code);
  queue.push({ at: Date.now(), action: 'hello' });
  await expect(page.locator('#ds-phone')).toHaveText('Your phone is connected');

  await page.locator('#course').click();
  await page.locator('#places [data-p="leckhampton"]').click();
  queue.push({ at: Date.now(), action: 'restart' });               // sent while the next page loads: dropped, not replayed there
  await page.waitForURL(/leckhampton/);
  await waitForFirstFrame(page);
  await page.waitForFunction(() => (window as any).rideRemote);
  expect(page.url()).not.toContain(code);
  expect(await page.evaluate(() => (window as any).rideRemote.code)).toBe(code);
  await expect(page.locator('#ds-phone')).toHaveText('Your phone is connected');   // polling again with no new scan
  await expect(page.locator('#rm-panel')).toBeHidden();
  polled.length = 0;
  await expect.poll(() => polled.some(u => u.includes('code=' + code))).toBe(true);
  await expect.poll(() => queue.length).toBe(0);
  await expect(page.locator('#toast')).not.toHaveText('Back to the start');

  // a duplicated tab copies sessionStorage, but its source is still open: the copy makes its own code
  const copy = await page.context().newPage();
  await copy.addInitScript(c => sessionStorage.setItem('golden-hour-ride-remote', JSON.stringify({ code: c, seen: Date.now(), after: 0, left: 0 })), code);
  await copy.goto('/?course=valley');
  await waitForFirstFrame(copy);
  await copy.waitForFunction(() => (window as any).rideRemote);
  expect(await copy.evaluate(() => (window as any).rideRemote.code)).not.toBe(code);
});

test('a phone paired before is listened for straight away, and only by one tab', async ({ page }) => {
  const polled: string[] = [];
  await page.context().route('**/api/remote/poll**', route => { polled.push(route.request().url()); return route.fulfill({ json: { now: Date.now(), taps: [] } }); });
  await page.context().route('**/api/remote/state', route => route.fulfill({ json: {} }));
  await page.context().addInitScript(() => { if (!localStorage.getItem('golden-hour-ride-remote-paired')) localStorage.setItem('golden-hour-ride-remote-paired', JSON.stringify({ code: 'abcd2345' })); });
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.waitForFunction(() => (window as any).rideRemote);
  expect(await page.evaluate(() => (window as any).rideRemote.code)).toBe('abcd2345');
  await expect.poll(() => polled.some(u => u.includes('code=abcd2345'))).toBe(true);   // without opening the panel
  await expect(page.locator('#ds-phone')).toHaveText('Paired · open the remote on your phone');
  polled.length = 0;
  await page.reload();                                               // a course change reloads the page: still listening
  await waitForFirstFrame(page);
  await page.waitForFunction(() => (window as any).rideRemote);
  expect(await page.evaluate(() => (window as any).rideRemote.code)).toBe('abcd2345');
  await expect.poll(() => polled.some(u => u.includes('code=abcd2345'))).toBe(true);
  await expect(page.locator('#ds-phone')).toHaveText('Paired · open the remote on your phone');

  const second = await page.context().newPage();                   // the first tab holds the remembered code
  await second.goto('/?course=valley');
  await second.waitForFunction(() => (window as any).rideRemote);
  expect(await second.evaluate(() => (window as any).rideRemote.code)).not.toBe('abcd2345');

  await page.evaluate(() => (window as any).ride.setDevices(true));
  await page.locator('#rm-btn').click();
  await page.locator('#rm-new').click();                           // pair a different phone
  const next: string = await page.evaluate(() => (window as any).rideRemote.code);
  expect(next).not.toBe('abcd2345');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('golden-hour-ride-remote-paired')!).code)).toBe(next);
});

test('the phone remembers its code and connects without scanning', async ({ page }) => {
  const sent: any[] = [];
  await page.route('**/api/remote/tap', route => { sent.push(route.request().postDataJSON()); return route.fulfill({ json: { ok: true } }); });
  await page.route('**/api/remote/state**', route => route.fulfill({ json: {} }));
  await page.addInitScript(() => localStorage.setItem('golden-hour-ride-remote', 'abcd2345'));
  await page.goto('/remote.html');
  await expect.poll(() => sent[0]).toEqual({ code: 'abcd2345', action: 'hello' });
  expect(await page.evaluate(() => location.hash)).toBe('#abcd2345');
});
