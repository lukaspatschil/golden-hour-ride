import { test, expect, waitForFirstFrame } from './fixtures/test';

// the canvas's own pixels, not a screenshot: the scene shows through the panel's blur and never holds still
const pixels = (page: import('@playwright/test').Page) => page.evaluate(() => (document.getElementById('minimap') as HTMLCanvasElement).toDataURL());

for (const course of ['valley', 'leckhampton']) test(`Minimap auf ${course}: sichtbar, mit H verborgen, eigener Punkt wandert`, async ({ page }) => {
  await page.goto(`/?course=${course}`);
  await waitForFirstFrame(page);
  const map = page.locator('#minimap');
  await expect(map).toBeVisible();
  const before = await pixels(page);
  await page.evaluate(() => { const r = (window as any).ride; r.s += 400; });
  await expect.poll(async () => (await pixels(page)) === before).toBe(false);

  // north up, east right: a mirrored map fails here
  const ends = await page.evaluate(() => {
    const at = (window as any).ride.mapAt as (s: number) => number[], pts = Array.from({ length: 500 }, (_, i) => at(i * 20));
    const by = (k: number, f: (a: number, b: number) => boolean) => pts.reduce((a, b) => f(b[k]!, a[k]!) ? b : a);
    return { n: by(3, (a, b) => a < b), s: by(3, (a, b) => a > b), w: by(2, (a, b) => a < b), e: by(2, (a, b) => a > b) };
  });
  expect(ends.n[1]).toBeLessThan(ends.s[1]!);
  expect(ends.w[0]).toBeLessThan(ends.e[0]!);

  // the pacer's dot is in the pacer colour, where the map puts the pacer
  const pacerPixel = () => page.evaluate(() => new Promise<number[]>(done => requestAnimationFrame(() => {
    const r = (window as any).ride, c = document.getElementById('minimap') as HTMLCanvasElement, k = c.width / 140;
    const [x, y] = r.mapAt(r.s + r.pacer.gap);
    done([...c.getContext('2d')!.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data]);
  })));
  await page.evaluate(() => { const r = (window as any).ride; r.setPacer(true); r.pacer.gap = 300; });
  await expect.poll(pacerPixel).toEqual([255, 179, 71, 255]);     // --c-warn

  await page.keyboard.press('h');
  await expect(map).toBeHidden();
  await page.keyboard.press('h');
  await expect(map).toBeVisible();
});

test('Minimap fehlt auf dem Handy', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?course=valley');
  await expect(page.locator('#minimap')).toHaveCount(1);
  await expect(page.locator('#minimap')).toBeHidden();
});
