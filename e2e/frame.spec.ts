import { test, expect, waitForFirstFrame } from './fixtures/test';

// Every frame sets the lens; if the wiring breaks, the picture freezes while the ride state still moves.
test('frames move the lens', async ({ page, pageErrors }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  const lens = () => page.evaluate(() => (window as any).ride.lens());
  const a = await lens();
  await expect.poll(async () => (await lens()).time, { timeout: 5_000 }).toBeGreaterThan(a.time);
  expect((await lens()).speed).toBeGreaterThan(0);
  expect(pageErrors).toEqual([]);
});
