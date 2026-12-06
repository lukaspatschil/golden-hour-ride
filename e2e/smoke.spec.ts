import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { lumaStdDev } from './fixtures/pixels';
import type { Page } from '@playwright/test';

// Every course and look.
const URLS = ['/?course=valley', '/?course=leckhampton', '/?course=wienerwald', '/?course=seasons', '/?course=coast&calm', '/?theme=christmas', '/?scenery'];

async function ridesAndDraws(page: Page, url: string, pageErrors: Error[]) {
  await page.goto(url);
  await waitForFirstFrame(page);
  // the loading cover fades over the canvas for 900 ms and is in the screenshot until it is removed
  await expect(page.locator('#loading')).toHaveCount(0);
  expect(await lumaStdDev(page, await page.locator('#c').screenshot())).toBeGreaterThan(8);
  // the slider lives in the closed settings menu, so set it the way the input event would
  await page.locator('#pwr').evaluate((el: HTMLInputElement) => { el.value = '200'; el.dispatchEvent(new Event('input')); });
  expect(await page.evaluate(() => (window as any).ride.target)).toBe(200);
  const d0 = await page.evaluate(() => (window as any).ride.dist);
  await expect.poll(() => page.evaluate(() => (window as any).ride.dist), { timeout: 5_000 }).toBeGreaterThan(d0);
  expect(pageErrors).toEqual([]);
}

test('/?course=wienerwald rides on the right', async ({ page, pageErrors }) => {
  await page.goto('/?course=wienerwald');
  await waitForFirstFrame(page);
  expect(await page.evaluate(() => (window as any).ride.lane)).toBeGreaterThan(0);
  expect(pageErrors).toEqual([]);
});

for (const url of URLS) {
  test(`${url} lädt, zeichnet und fährt`, async ({ page, pageErrors }) => ridesAndDraws(page, url, pageErrors));
}

// / is the title screen over the standing scene (title.spec.ts); the scene is drawn behind it
test('/ zeichnet die Szene hinter dem Titelbildschirm', async ({ page, pageErrors }) => {
  await page.goto('/');
  await waitForFirstFrame(page);
  await expect(page.locator('#title')).toBeVisible();
  await expect(page.locator('#loading')).toHaveCount(0);
  expect(await lumaStdDev(page, await page.locator('#c').screenshot())).toBeGreaterThan(8);
  expect(pageErrors).toEqual([]);
});

// a first visit, signed out: the sign-in is offered, and the ride goes on behind it
test.describe('erster Besuch, leerer Speicher, abgemeldet', () => {
  test.use({ storage: null, session: false });
  test('/?course=valley lädt, zeichnet und fährt', async ({ page, pageErrors }) => {
    await ridesAndDraws(page, '/?course=valley', pageErrors);
    await expect(page.locator('#login-email')).toBeVisible();
    await expect(page.locator('#netdot')).toBeHidden();
  });
});

test('first frame', async ({ page }) => {
  const runs: number[] = [];
  for (let i = 0; i < 3; i++) {
    await page.goto('/?run=' + i);
    runs.push(await waitForFirstFrame(page));
  }
  const ms = Math.round(runs.sort((a, b) => a - b)[1]);
  const result = JSON.stringify({ ms, measured: new Date().toISOString(), target: 'build' }, null, 2) + '\n';
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/first-frame.json', result);
  if (process.env.UPDATE_BASELINE) writeFileSync('e2e/first-frame-baseline.json', result);
  expect(ms).toBeGreaterThan(0);
});

// The heaviest courses must start within the budget too: M1's first frame (on /) plus 500 ms.
for (const course of ['wienerwald', 'seasons', 'coast']) test(`first frame, ${course}, within budget`, async ({ page }) => {
  const runs: number[] = [];
  for (let i = 0; i < 3; i++) {
    await page.goto(`/?course=${course}&run=` + i);
    runs.push(await waitForFirstFrame(page));
  }
  const ms = Math.round(runs.sort((a, b) => a - b)[1]!);
  const base = (JSON.parse(readFileSync('e2e/first-frame-baseline.json', 'utf8')) as { ms: number }).ms;
  console.log(`${course} first frame ${ms} ms, budget ${base + 500} ms`);
  expect(ms).toBeLessThanOrEqual(base + 500);
});

test('Zahlen unten links: Schnitt und Zeit, „no trainer“ öffnet Devices, Reihe bleibt links vom Lenker und unter der Karte', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await expect(page.locator('#h-pwl')).toHaveText('avg watts');
  await expect(page.locator('#h-sp')).toHaveText(/^\d+:\d\d$/);
  await expect(page.locator('#h-pwn')).toHaveText('no trainer');
  await expect(page.locator('#h-power')).toHaveClass(/idle/);
  await page.evaluate(() => (window as any).ride.setPacer(true));
  await page.waitForTimeout(1300);                       // the fit runs on the HUD's tick
  const hud = (await page.locator('#hud').boundingBox())!, map = (await page.locator('#minimap').boundingBox())!;
  const hood = await page.evaluate(() => (window as any).ride.hoodX(-1));
  expect(hud.x + hud.width).toBeLessThanOrEqual(hood);
  expect(map.y + map.height).toBeLessThanOrEqual(hud.y);
  await page.locator('#h-power').click();
  await expect(page.locator('#devices')).toBeVisible();
});
