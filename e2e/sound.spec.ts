import { test, expect, waitForFirstFrame } from './fixtures/test';

test('World slider is kept and turns the wind down; with no files listed nothing is fetched and there is no music', async ({ page }) => {
  const asked: string[] = [], logged: string[] = [];
  page.on('request', r => { if (r.url().includes('/audio/')) asked.push(r.url()); });
  page.on('console', m => { if (m.type() === 'error') logged.push(m.text()); });
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.keyboard.press('m');
  await page.locator('#menu .fold > button', { hasText: 'Sound' }).click();
  await expect(page.locator('#sndv')).toBeHidden();                  // open: the summary hides
  await expect(page.locator('#wvo')).toHaveText('60');
  await expect(page.locator('#mvrow')).toBeHidden();                  // nothing to play
  await page.locator('#wv').fill('30');
  const t0 = await page.evaluate(() => (window as any).ride.target);
  await page.locator('#wv').press('ArrowUp');                          // the slider's key, not the ride's power
  expect(await page.evaluate(() => (window as any).ride.target)).toBe(t0);
  await page.locator('#wv').fill('30');
  await page.locator('#wv').fill('0');
  await expect(page.locator('#wvo')).toHaveText('Off');
  expect(await page.evaluate(() => (window as any).ride.snd.world)).toBe(false);
  await page.locator('#c').click();                                     // starts the sound
  await expect.poll(() => page.evaluate(() => ((window as any).ride.audio().audio?.amb.gain.value ?? 1) < 0.05)).toBe(true);
  expect(await page.evaluate(() => (window as any).ride.say('music on'))).toBe('No music yet');
  expect(await page.evaluate(() => (window as any).ride.say('less music'))).toBe('Music off');
  expect(await page.evaluate(() => (window as any).ride.setSound('world', true))).toBe('World sounds on');
  await page.reload();
  await waitForFirstFrame(page);
  await expect(page.locator('#wvo')).toHaveText('30');                 // back on at its old level, and kept
  await page.locator('#c').click();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  expect(logged).toEqual([]);
});
