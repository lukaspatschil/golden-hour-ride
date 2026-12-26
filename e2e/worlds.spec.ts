import { readdirSync, readFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';
import type { Page } from '@playwright/test';

// The spike for Your worlds (upstream plan 26): a srcdoc frame with upstream's sandbox and CSP has an opaque origin, so it can
// only import three from our own /vendor/three/ if that answers CORS. The page around it gets the production headers (deploy/Caddyfile).
// The tests serve from localhost: Chrome's Local Network Access stops an opaque origin reaching a loopback address unless allowed.
// (On the public site the frame and the files are both public, so no such permission is involved.)
test.use({ permissions: ['local-network-access'] });
async function opaqueFrame(page: Page, body: string): Promise<unknown> {
  await page.route('**/spike-blank', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>spike</title>',
    headers: { 'Content-Security-Policy': "frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff' } }));
  await page.goto('/spike-blank');
  return page.evaluate(body => new Promise(done => {
    const V = location.origin + '/vendor/three/';
    const box = document.createElement('iframe');
    box.setAttribute('sandbox', 'allow-scripts');
    box.setAttribute('referrerpolicy', 'no-referrer');
    box.allow = "camera 'none'; microphone 'none'; geolocation 'none'; bluetooth 'none'; usb 'none'; serial 'none'; hid 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'";
    addEventListener('message', e => { if (e.source === box.contentWindow) done(e.data); });
    box.srcdoc = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob: ${V}; style-src 'unsafe-inline'; img-src blob: data:; media-src blob: data:; connect-src blob: data:; font-src blob: data:; worker-src blob:">
<script type="importmap">{"imports":{"three":"${V}three.module.js","three/addons/":"${V}jsm/"}}<\/script>
</head><body><script type="module">${body}<\/script></body></html>`;
    document.body.append(box);
    setTimeout(() => done('timeout'), 20_000);
  }), body);
}

test('an opaque-origin world frame imports three and its add-ons from /vendor/three/', async ({ page }) => {
  const got = await opaqueFrame(page, `
    try { const THREE = await import('three'); const { Sky } = await import('three/addons/objects/Sky.js');
      parent.postMessage({ origin: String(origin), rev: THREE.REVISION, sky: typeof Sky, v: new THREE.Vector3(3, 4, 0).length() }, '*'); }
    catch (e) { parent.postMessage({ error: String(e) }, '*'); }`);
  expect(got).toEqual({ origin: 'null', rev: '160', sky: 'function', v: 5 });
  // the files really carry the header (the frame could not have loaded them otherwise, but say so plainly)
  const r = await page.request.get('/vendor/three/three.module.js');
  expect(r.headers()['access-control-allow-origin']).toBe('*');
  expect((await page.request.get('/vendor/three/jsm/libs/draco/draco_decoder.js')).headers()['content-type'] ?? '').not.toContain('javascript');     // libs/ is not copied
});

test('a world frame cannot fetch the internet or read the ride’s storage', async ({ page }) => {
  const got = await opaqueFrame(page, `
    const out = {};
    try { await fetch('https://example.com'); out.fetch = 'ok'; } catch (e) { out.fetch = e.name; }
    try { localStorage.length; out.storage = 'ok'; } catch (e) { out.storage = e.name; }
    parent.postMessage(out, '*');`);
  expect(got).toEqual({ fetch: 'TypeError', storage: 'SecurityError' });
});

// Seeds a world into the browser's store as "Open a world folder" would, from a folder under e2e/fixtures/worlds.
async function seed(page: Page, id: string, folder: string, dir = `e2e/fixtures/worlds/${folder}/`) {
  const files = Object.fromEntries(readdirSync(dir).map(f => [f, readFileSync(dir + f, 'utf8')]));
  await page.route('**/seed-blank', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }));
  await page.goto('/seed-blank');
  await page.evaluate(([id, folder, files]) => new Promise<void>((done, fail) => {
    const r = indexedDB.open('golden-hour-ride-worlds', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('worlds', { keyPath: 'id' });
    r.onerror = () => fail(r.error);
    r.onsuccess = () => {
      const enc = new TextEncoder(), all = Object.fromEntries(Object.entries(files).map(([k, t]) => [k, { type: 'text/javascript', buf: enc.encode(t).buffer }]));
      const t = r.result.transaction('worlds', 'readwrite');
      t.objectStore('worlds').put({ id, folder, name: folder, files: all, stamp: '', dir: null, added: Date.now(), changed: Date.now() });
      t.oncomplete = () => { r.result.close(); done(); }; t.onerror = () => fail(t.error);
    };
  }), [id, folder, files] as const);
}

test('/?world= rides a world from this browser in its sandbox, on the world’s own road', async ({ page, pageErrors }) => {
  await seed(page, 'tiny1', 'tiny');
  await page.goto('/?world=tiny1');
  await waitForFirstFrame(page);
  await expect(page.locator('#course')).toHaveText('Tiny ▾');
  await expect(page.locator('#title')).toBeHidden();                     // a ride link: no title screen
  expect(await page.evaluate(() => { const w = (window as any).ride.world; return { built: w.built, error: w.error, route: w.route.length, sandbox: w.box.getAttribute('sandbox') }; }))
    .toEqual({ built: true, error: null, route: 16, sandbox: 'allow-scripts' });
  await expect(page.locator('#world-err')).toBeHidden();
  await expect(page.locator('#wx')).toBeEmpty();                         // the world brings its own weather
  expect(pageErrors).toEqual([]);
});

test('a world that throws shows its problem with the line, and the ride carries on', async ({ page }) => {
  await seed(page, 'throw1', 'throws');
  await page.goto('/?world=throw1');
  await expect(page.locator('#world-err')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#we-text')).toContainText('the river ran dry (line 4)');
  await waitForFirstFrame(page);
  await expect(page.locator('html')).toHaveClass(/calm/);
  await page.locator('#we-x').click();
  await expect(page.locator('#world-err')).toBeHidden();
});

test('a world cannot fetch from the internet: its frame says so and nothing leaves', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', r => { if (r.url().includes('example.com')) asked.push(r.url()); });
  await seed(page, 'fetch1', 'fetches');
  await page.goto('/?world=fetch1');
  await expect(page.locator('#we-text')).toContainText('Failed to fetch', { timeout: 60_000 });
  expect(asked).toEqual([]);
});

test('Your worlds lists the worlds in this browser and removes one in two steps', async ({ page }) => {
  await seed(page, 'tiny2', 'tiny');
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.locator('#course').click();
  await page.locator('#places [data-p="worlds"]').click();
  await expect(page.locator('#worlds')).toBeVisible();
  await expect(page.locator('#wd-list li')).toHaveCount(1);
  await expect(page.locator('#wd-list li b')).toHaveText('tiny');
  const rm = page.getByRole('button', { name: 'Remove tiny' });
  await rm.click();
  await expect(rm).toHaveText('Remove from this browser?');
  await expect(page.locator('#wd-list li')).toHaveCount(1);
  await rm.click();
  await expect(page.locator('#wd-none')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#worlds')).toBeHidden();
});

test('a world id that is not in this browser goes back to the start', async ({ page }) => {
  await page.goto('/?world=gone1');
  await expect(page).toHaveURL(/\/$/);
});

test('a world that navigates its frame away is stopped there', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', r => { if (r.url().includes('example.com')) asked.push(r.url()); });
  await seed(page, 'leave1', 'leaves');
  await page.goto('/?world=leave1');
  await expect(page.locator('#we-text')).toContainText('tried to open a web page', { timeout: 60_000 });
  await waitForFirstFrame(page);
  await expect(page.locator('html')).toHaveClass(/calm/);
  expect(await page.evaluate(() => (window as any).ride.world.built)).toBe(false);
  expect(asked.length).toBeLessThanOrEqual(1);                            // the one request it made before it was stopped (the gate blocks it)
});

test('the kit’s starter world builds on the ride’s own road', async ({ page, pageErrors }) => {
  await seed(page, 'start1', 'starter', 'public/world-kit/starter/');
  await page.goto('/?world=start1');
  await waitForFirstFrame(page);
  await expect(page.locator('#course')).toHaveText('Starter hills ▾');
  expect(await page.evaluate(() => { const w = (window as any).ride.world; return { built: w.built, error: w.error, route: w.route }; })).toEqual({ built: true, error: null, route: null });
  expect(pageErrors).toEqual([]);
});

test('the world kit page gives this site’s own addresses and its two files', async ({ page, baseURL }) => {
  await page.goto('/world-kit/');
  await expect(page.locator('h1')).toContainText('Ride the world you imagine');
  await expect(page.locator('#u-kit')).toHaveText(baseURL + '/world-kit/KIT.md');
  for (const f of ['KIT.md', 'starter/world.js']) expect((await page.request.get('/world-kit/' + f)).ok()).toBe(true);
  expect(await (await page.request.get('/world-kit/KIT.md')).text()).toContain('# Golden Hour Ride world kit');
});

test('a damaged stored world says so on the loading screen', async ({ page }) => {
  await seed(page, 'bad1', 'damaged');
  await page.goto('/?world=bad1');
  await expect(page.locator('#loadmsg')).toContainText('This world is damaged');
});
