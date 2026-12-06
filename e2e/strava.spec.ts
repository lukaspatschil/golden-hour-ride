// CUJ 5: connect Strava once, upload a ride with one click, never twice; without a connection only "Download .tcx".
// The edge functions are faked in fixtures/fake-supabase.ts; Strava's consent page is a page.route that sends the
// rider straight back, as Strava does after "Authorize".
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { addRide, STRAVA_URL } from './fixtures/fake-supabase';
import type { Page } from '@playwright/test';

const rideFar = (page: Page) => page.evaluate(() => {
  const r = (window as any).ride;
  r.time = 400; r.dist = 2800;
  r.track = Array.from({ length: 400 }, (_, i) => [Date.now() - (400 - i) * 1000, 0, 100, 0, i * 7, 7, 200]);
});
const stop = async (page: Page) => { await page.locator('#menubtn').click(); await page.locator('#stop').click(); };

test('Strava verbinden, Fahrt hochladen, zweiter Klick lädt nicht doppelt', async ({ page, server, baseURL }) => {
  addRide(server, '00000000-0000-4000-8000-00000000b001', 'valley', '2026-12-01T17:00:00Z', 600, 7);
  let authorize = '';
  await page.route(STRAVA_URL + '/**', route => {
    authorize = route.request().url();
    const state = new URL(authorize).searchParams.get('state')!;
    return route.fulfill({ status: 302, headers: { location: `${baseURL}/?strava=callback&state=${state}&code=fake-code&scope=read,activity:write` } });
  });
  await page.goto('/');
  await expect(page.locator('#t-rides')).toBeVisible();
  await expect(page.locator('#t-tcx-00000000-0000-4000-8000-00000000b001')).toBeVisible();
  await expect(page.locator('#t-strava-00000000-0000-4000-8000-00000000b001')).toHaveCount(0);   // not connected yet
  await page.locator('#t-strava').click();
  // the callback is handled once the page has built the scene and drawn the title, which under load takes longer than an expect
  await page.waitForURL(/strava=callback/);
  await waitForFirstFrame(page);
  await expect(page).toHaveURL(baseURL + '/');                    // back, and the code is gone from the address
  expect(new URL(authorize).searchParams.get('scope')).toBe('activity:write,activity:read');
  expect(server.strava.connected).toBe(true);
  await expect(page.locator('#t-strava-box')).toHaveText('Strava connected ✓');

  // an older ride from the title screen
  await page.locator('#t-strava-00000000-0000-4000-8000-00000000b001').click();
  await expect(page.locator('#t-rides .strava-done')).toHaveText('On Strava ✓');
  expect(server.strava.uploads).toEqual(['00000000-0000-4000-8000-00000000b001']);

  // the ride just ridden, from the summary
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await rideFar(page);
  await stop(page);
  await expect(page.locator('#d-save')).toHaveText('Saved');
  const up = page.locator('#strava');
  await expect(up).toHaveText('Upload to Strava');
  server.strava.limited = 1;                                     // Strava's rate limit once: told, and the next click works
  await up.click();
  await expect(page.locator('#toast')).toHaveText('Strava rate limit, try again later');
  await expect(up).toHaveText('Upload failed, try again');
  await up.click();
  await expect(page.locator('#d-strava .strava-done')).toHaveAttribute('href', /strava\.com\/activities\/9002$/);
  expect(server.strava.uploads).toHaveLength(2);
  expect(server.rides.find(r => r.id === server.strava.uploads[1])?.distance_m).toBeGreaterThanOrEqual(2800);

  // a second try, from the title: the tick, no button, no upload
  await page.goto('/');
  await expect(page.locator('#t-rides .strava-done')).toHaveCount(2);
  await expect(page.locator('#t-rides button', { hasText: 'Upload to Strava' })).toHaveCount(0);
  expect(server.strava.uploads).toHaveLength(2);
});

test('Ohne Strava-Verbindung gibt es nur „Download .tcx“', async ({ page }) => {
  const answered = page.waitForResponse(r => r.url().includes('strava-connect'));
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await rideFar(page);
  await stop(page);
  await expect(page.locator('#d-save')).toHaveText('Saved');
  await expect(page.locator('#tcx')).toBeVisible();
  await answered;                                               // the status has answered
  await expect(page.locator('#strava')).toHaveCount(0);
});

test('Strava nicht erreichbar: die Fahrt ist trotzdem gespeichert', async ({ page, server }) => {
  await page.route('**/functions/v1/**', route => route.fulfill({ status: 503, body: '{}' }));
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await rideFar(page);
  await stop(page);
  await expect(page.locator('#d-save')).toHaveText('Saved');
  expect(server.rides).toHaveLength(1);
  await expect(page.locator('#strava')).toHaveCount(0);
  // back from Strava while the functions do not answer: the title is not held up
  await page.goto('/?strava=callback&state=x&code=y&scope=activity:write');
  await expect(page.locator('#t-again')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
