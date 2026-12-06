import { test, expect, waitForFirstFrame } from './fixtures/test';

// CUJ 1 at its plainest: a build with no Supabase settings rides as before M7, with nothing leaving the page's origin.
test.use({ baseURL: 'http://localhost:8793', session: false });

test('ohne Supabase: kein Titel, kein Login, die Fahrt läuft, nichts geht nach draußen', async ({ page, pageErrors }) => {
  const away: string[] = [];
  page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'localhost:8793' && u.protocol !== 'data:' && u.protocol !== 'blob:') away.push(r.url()); });
  await page.goto('/');
  await waitForFirstFrame(page);
  await expect(page.locator('#title')).toBeHidden();
  await expect(page.locator('#login-email')).toHaveCount(0);
  await expect(page.locator('#netdot')).toBeHidden();
  const d = await page.evaluate(() => (window as any).ride.dist);
  await expect.poll(() => page.evaluate(() => (window as any).ride.dist)).toBeGreaterThan(d);
  expect(away).toEqual([]);
  expect(pageErrors).toEqual([]);
});
