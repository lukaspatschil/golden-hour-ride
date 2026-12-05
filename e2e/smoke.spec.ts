import { mkdirSync, writeFileSync } from 'node:fs';
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { lumaStdDev } from './fixtures/pixels';
import type { Page } from '@playwright/test';

// Every course and look.
const URLS = ['/', '/?course=valley', '/?course=leckhampton', '/?course=wienerwald', '/?theme=christmas', '/?scenery'];

async function ridesAndDraws(page: Page, url: string, pageErrors: Error[]) {
  await page.goto(url);
  await waitForFirstFrame(page);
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

test.describe('erster Besuch, leerer Speicher', () => {
  test.use({ storage: null });
  test('/ lädt, zeichnet und fährt', async ({ page, pageErrors }) => ridesAndDraws(page, '/', pageErrors));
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
