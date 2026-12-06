import { test, expect, waitForFirstFrame } from './fixtures/test';

test('Christmas: a snowman near the road, Father Christmas on call with his bells, nothing of it elsewhere', async ({ page, pageErrors }) => {
  await page.goto('/?theme=christmas');
  await waitForFirstFrame(page);
  const at = await page.evaluate(() => (window as any).ride.built.snowman) as [number, number];
  expect(at).toEqual([expect.any(Number), expect.any(Number)]);
  expect(await page.evaluate(([x, z]) => (window as any).ride.goNear(x, z), at)).toBeLessThan(20);
  expect(await page.evaluate(() => (window as any).ride.santa(1))).toBe('Look up');
  await page.mouse.click(400, 300);                                   // sound starts on a click
  await expect.poll(() => page.evaluate(() => (window as any).ride.santaBells(-1))).toBe('Bells');
  await page.waitForTimeout(1000);                                    // a second of flight, drawn with no errors
  expect(pageErrors).toEqual([]);

  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  expect(await page.evaluate(() => (window as any).ride.santa(1))).toBe('Christmas ride only');
  expect(await page.evaluate(() => (window as any).ride.built.snowman)).toBeUndefined();
});
