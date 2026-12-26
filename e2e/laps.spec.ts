import { test, expect, waitForFirstFrame } from './fixtures/test';
import type { Page } from '@playwright/test';

// put the rider just before the line with a lap of t seconds running; setting lap.p = null means this is not a jump
const nearLine = (page: Page, t: number) => page.evaluate(t => {
  const r = (window as any).ride, l = r.lap;
  r.s = (l.start - 5 + l.len) % l.len; l.p = null; l.live = true; l.t = t; r.v = 12; r.target = 400;
}, t);

test('Lap target: Knöpfe mit Watt, Wahl bleibt nach Reload', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.locator('#menubtn').click();
  await page.locator('#menu .fold > button', { hasText: 'Lap target' }).click();
  await expect(page.locator('#laptarget [data-l="steady"]')).toContainText('170 W');
  await expect(page.locator('#laptarget [data-l="easy"]')).toContainText('130 W');
  await expect(page.locator('#laptarget [data-l="strong"]')).toContainText('240 W');
  await page.locator('#laptarget [data-l="steady"]').click();
  await expect(page.locator('#laptarget [data-l="steady"]')).toHaveClass(/on/);
  await expect(page.locator('#lapnote')).toContainText('170 watts');
  await expect(page.locator('#lapv')).toHaveText('Steady');
  expect(await page.evaluate(() => localStorage.getItem('golden-hour-ride-laptarget'))).toBe('steady');
  await page.reload();
  await waitForFirstFrame(page);
  await expect(page.locator('#laptarget [data-l="steady"]')).toHaveClass(/on/);
  // the gap bottom right, once the lap has run 20 s
  await page.evaluate(() => { (window as any).ride.lap.t = 30; });
  await expect(page.locator('#lapgap')).toBeVisible();
  await expect(page.locator('#lg-n')).toHaveText(/^(\d+ s|—)$/);
  await expect(page.locator('#lg-l')).toHaveText(/^(ahead of|behind|level with) /);
});

for (const course of ['valley', 'wienerwald']) test(`Runde auf ${course}: Zeit an der Linie, Bestzeit gespeichert, Zusammenfassung`, async ({ page, pageErrors }) => {
  await page.goto(`/?course=${course}`);
  await waitForFirstFrame(page);
  await page.evaluate(() => (window as any).ride.setLapTarget('steady'));
  await nearLine(page, 400);
  await expect(page.locator('#lapsay')).toHaveClass(/on/);
  await expect(page.locator('#lapsay-a')).toContainText('Lap 1');
  const best = await page.evaluate(c => JSON.parse(localStorage.getItem('golden-hour-ride-lap-' + c)!), course);
  const ln = await page.evaluate(() => Math.ceil((window as any).ride.lap.len / 25));
  expect(best.s).toHaveLength(ln + 1);
  await page.locator('#menubtn').click();
  await page.locator('#menu .fold > button', { hasText: 'Lap target' }).click();
  await expect(page.locator('#laptarget [data-l="best"]')).toBeVisible();
  await page.locator('#stop').click();
  await expect(page.locator('#d-laps')).toContainText(/^Lap: \d+:\d\d\. Your best here/);
  // the lap gap stays clear of the map credit
  if (course === 'wienerwald') {
    await page.locator('#resume').click();
    await page.evaluate(() => { (window as any).ride.lap.t = 30; });
    await expect(page.locator('#lapgap')).toBeVisible();
    await page.waitForTimeout(1200);
    const [a, b] = [await page.locator('#lapgap').boundingBox(), await page.locator('#credit').boundingBox()];
    const overlap = a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height;
    expect(overlap, JSON.stringify({ a, b })).toBe(false);
  }
  expect(pageErrors).toEqual([]);
});

test('Skip zählt die Runde nicht, Restart startet eine neue', async ({ page }) => {
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => (window as any).ride.lap.live)).toBe(false);
  await page.evaluate(() => (window as any).ride.restart());
  await expect.poll(() => page.evaluate(() => { const l = (window as any).ride.lap; return l.live && l.n; })).toBe(1);
});

for (const q of ['theme=christmas', 'course=leckhampton']) test(`Lap post baut ohne Fehler: ${q}`, async ({ page, pageErrors }) => {
  await page.goto('/?' + q);
  await waitForFirstFrame(page);
  expect(pageErrors).toEqual([]);
});
