// M8 live riders against the fake Realtime socket: a rider shows in window.ride.peers, on the minimap and with a name
// tag, fades after 5 s of silence and is gone after 30 s. Forged positions are ignored. The title lists who is online.
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { fakeJoin, fakePos, USER, type FakeServer } from './fixtures/fake-supabase';
import type { Page } from '@playwright/test';
import { courseById } from '../src/course/registry';

const cv = (course: string) => courseById(course)!.version;      // a rider on another version is on another course

const BEN = '00000000-0000-4000-8000-0000000000b2';
const peers = (page: Page) => page.evaluate(() => (window as any).ride.peers as { uid: string; name: string; status: string; s: number; gap: number }[]);
/** Ben rides 80 m (or ahead m) ahead (still ahead when he stops and you ride on) of the page's rider, once every 500 ms, until stopped. */
function benRides(page: Page, s: FakeServer, uid = BEN, course = 'valley', ahead = 80): () => void {
  let seq = 1, live = true;
  const tick = async () => {
    if (!live) return;
    const mine = await page.evaluate(() => (window as any).ride.s as number).catch(() => 0);
    fakePos(s, uid, { v: 1, uid, c: course, cv: cv(course), s: mine + ahead, spd: 6, w: 200, src: 'slider', seq: seq++ });
    setTimeout(() => void tick(), 500);
  };
  void tick();
  return () => { live = false; };
}

test('Ein Mitfahrer erscheint, wird nach 5 s blass und ist nach 30 s weg', async ({ page, server }) => {
  test.setTimeout(80_000);
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  fakeJoin(server, BEN, { name: 'Ben', jersey: 2, course: 'valley', cv: 1, build: 'x' });
  const stop = benRides(page, server);
  await expect.poll(async () => (await peers(page)).map(p => [p.name, p.status])).toEqual([['Ben', 'live']]);
  expect((await peers(page))[0]!.gap).toBeGreaterThan(10);
  await expect(page.locator('#tags .tag:not([hidden])')).toHaveText('Ben');
  await expect(page.locator('#h-peers')).toBeVisible();
  await expect(page.locator('#h-pg')).toContainText('ahead');
  // the group list: Ben ahead first, with his watts and the gap in words, then you
  const rows = page.locator('#grp-list > div');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('b')).toHaveText('Ben');
  await expect(rows.nth(0).locator('i')).toHaveClass('j2');
  await expect(rows.nth(0).locator('span')).toHaveText('200 W');
  await expect(rows.nth(0).locator('small')).toHaveText(/^\d+ s ahead of you$/);
  await expect(rows.nth(1).locator('b')).toHaveText(/\(you\)$/);
  // above the rows, the lap's height strip with both of you on it as dots
  const strip = page.locator('#grp-list > canvas');
  await expect(strip).toBeVisible();
  expect(await strip.evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(0);

  // the page sends its own position on its own topic, once a second
  await expect.poll(() => server.sent.length).toBeGreaterThan(1);
  expect(server.sent.at(-1)).toMatchObject({ v: 1, uid: USER.id, c: 'valley', cv: 1, src: 'slider' });

  // his dot in jersey 2's blue, where the map puts him
  const dot = () => page.evaluate(() => new Promise<number[]>(done => requestAnimationFrame(() => {
    const r = (window as any).ride, c = document.getElementById('minimap') as HTMLCanvasElement, k = c.width / 140;
    const [x, y] = r.mapAt(r.peers[0].s);
    done([...c.getContext('2d')!.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data]);
  })));
  await expect.poll(dot).toEqual([47, 111, 237, 255]);          // --jersey-2

  // forged: Ben's id on someone else's topic, and garbage on his own, change nothing
  const EVE = '00000000-0000-4000-8000-0000000000e5';
  fakeJoin(server, EVE, { name: 'Eve', jersey: 3, course: 'valley', cv: 1, build: 'x' });
  await expect.poll(() => [...server.sockets].some(ws => ws.topics.has('realtime:riders:' + EVE))).toBe(true);
  const before = (await peers(page))[0]!.s;
  fakePos(server, EVE, { v: 1, uid: BEN, c: 'valley', cv: 1, s: before + 300, spd: 6, w: 200, src: 'slider', seq: 1e9 });
  fakePos(server, BEN, { v: 1, uid: BEN, c: 'valley', cv: 1, s: 'far', spd: 6, w: 200, src: 'slider', seq: 1e9 });
  fakePos(server, BEN, { v: 1, uid: BEN, c: 'valley', cv: 1, s: before, spd: 6, w: 200, src: 'slider', seq: 1e9, pad: 'x'.repeat(600) });
  stop();
  await expect.poll(async () => (await peers(page))[0]?.status, { timeout: 8_000 }).toBe('stale');
  expect((await peers(page)).map(p => p.name)).toEqual(['Ben']);
  expect(Math.abs((await peers(page))[0]!.s - before)).toBeLessThan(40);
  await expect(page.locator('#tags .tag:not([hidden])')).toHaveCSS('opacity', '0.4');
  await expect(page.locator('#grp-list > div').nth(0).locator('small')).toHaveText('connection lost');
  await page.evaluate(() => document.body.classList.add('clean'));
  await expect(page.locator('#tags')).toBeHidden();
  await expect(page.locator('#grp-list')).toBeHidden();
  await page.evaluate(() => document.body.classList.remove('clean'));
  await expect.poll(async () => (await peers(page)).length, { timeout: 30_000 }).toBe(0);
  await expect(page.locator('#h-peers')).toBeHidden();
  await expect(page.locator('#tags .tag:not([hidden])')).toHaveCount(0);
  await expect(page.locator('#grp-list')).toBeHidden();
});

test('Nach über 20 s neben Ben: „You rode with Ben“ in der Zusammenfassung', async ({ page, server }) => {
  test.setTimeout(90_000);
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  await expect(page.locator('#grp-list')).toBeHidden();             // alone on the road
  fakeJoin(server, BEN, { name: 'Ben', jersey: 2, course: 'valley', cv: 1, build: 'x' });
  const stop = benRides(page, server, BEN, 'valley', 10);
  await expect(page.locator('#grp-list > div')).toHaveCount(2);
  // counted once a second from the frame loop, which runs slower on a busy machine
  await expect.poll(() => page.evaluate(() => (window as any).ride.groupResult() as string), { timeout: 60_000 }).toBe('You rode with Ben');
  stop();
  await page.evaluate(() => document.getElementById('stop')!.click());
  await expect(page.locator('#d-group')).toHaveText('You rode with Ben');
  await page.locator('#again').click();                             // New ride: counted afresh
  await page.evaluate(() => document.getElementById('stop')!.click());
  await expect(page.locator('#d-group')).toBeHidden();
});

test('Titelbildschirm: wer online ist, „Start with“ und gesperrt mit Grund', async ({ page, server }) => {
  const EVE = '00000000-0000-4000-8000-0000000000e5';
  fakeJoin(server, BEN, { name: 'Ben', jersey: 2, course: 'valley', cv: 1, build: 'x' });
  fakeJoin(server, EVE, { name: 'Eve', jersey: 3, course: null, cv: null, build: 'x' });
  await page.goto('/');
  await expect(page.locator('#t-join-' + EVE)).toBeDisabled();
  await expect(page.locator('#online')).toContainText('not riding');
  fakePos(server, BEN, { v: 1, uid: BEN, c: 'valley', cv: 2, s: 500, spd: 6, w: 200, src: 'trainer', seq: 1 });
  await expect(page.locator('#online')).toContainText('other version');
  fakePos(server, BEN, { v: 1, uid: BEN, c: 'valley', cv: 1, s: 500, spd: 6, w: 200, src: 'trainer', seq: 2 });
  await expect(page.locator('#t-join-' + BEN)).toBeEnabled();
  expect(await peers(page)).toEqual([]);                          // listed online, but not drawn into the standing scene
  await page.locator('#t-join-' + BEN).click();
  await page.waitForURL(/join=/);
  const url = new URL(page.url());
  expect(url.searchParams.get('course')).toBe('valley');
  expect(url.searchParams.get('join')).toBe(BEN);
  await waitForFirstFrame(page);
  // started 5 m behind where Ben was predicted (at most 2 s at 6 m/s on), so within 500..507 then riding on
  const s = await page.evaluate(() => (window as any).ride.s as number);
  expect(s).toBeGreaterThan(494);
  expect(s).toBeLessThan(560);
});

test('Bildzeit mit 5 Mitfahrern', async ({ page, server }) => {
  test.setTimeout(60_000);
  await page.goto('/?course=valley');
  await waitForFirstFrame(page);
  // main-thread time of each frame (window.ride.frameMs): rAF intervals sit at the display's 16.7 ms and hide it
  const sample = () => page.evaluate(() => new Promise<number[]>(done => {
    const d: number[] = [];
    const f = () => { d.push((window as any).ride.frameMs); if (d.length < 300) requestAnimationFrame(f); else done(d.sort((a, b) => a - b)); };
    requestAnimationFrame(f);
  }));
  const stat = (d: number[]) => ({ median: d[d.length >> 1]!, p95: d[Math.floor(d.length * 0.95)]! });
  await sample();                                              // warm up
  const solo = stat(await sample());
  const stops = [1, 2, 3, 4, 5].map(i => {
    const uid = `00000000-0000-4000-8000-00000000000${i}`;
    fakeJoin(server, uid, { name: 'R' + i, jersey: i, course: 'valley', cv: 1, build: 'x' });
    return benRides(page, server, uid);
  });
  await expect.poll(async () => (await peers(page)).length).toBe(5);
  await sample();
  const five = stat(await sample());
  stops.forEach(s => s());
  console.log(`frame time (main thread) ms, solo median ${solo.median.toFixed(1)} p95 ${solo.p95.toFixed(1)}; 5 riders median ${five.median.toFixed(1)} p95 ${five.p95.toFixed(1)}`);
  expect(five.median).toBeLessThan(solo.median * 1.5 + 4);
});

test('Presence ist nicht vertrauenswürdig: Name und Trikot aus profiles, Schlüssel ohne Profil zählen nicht', async ({ page, server }) => {
  await page.goto('/');
  fakeJoin(server, BEN, { name: 'Ben', jersey: 2, course: null, cv: null, build: 'x' });
  // under Ben's key someone announces "Boss" in jersey 6, and nine keys nobody owns try to fill the list
  fakeJoin(server, BEN, { name: 'Boss', jersey: 6, course: null, cv: null, build: 'x' });
  for (let i = 0; i < 9; i++) fakeJoin(server, `00000000-0000-4000-8000-00000000f00${i}`, { name: 'Fake', jersey: 1, course: null, cv: null, build: 'x' }, false);
  await expect(page.locator('#online')).toContainText('Start with Ben');
  await expect(page.locator('#online .rider')).toHaveCount(1);
  await expect(page.locator('#online .dot')).toHaveClass(/\bj2\b/);
});

test('Wienerwald, 1280 × 720: die Mitfahrer-Kachel überdeckt den Kartennachweis nicht', async ({ page, server }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?course=wienerwald');
  await waitForFirstFrame(page);
  const uids = [1, 2, 3, 4, 5].map(i => `00000000-0000-4000-8000-00000000000${i}`);
  const stops = uids.map((uid, i) => { fakeJoin(server, uid, { name: 'R' + i, jersey: i + 1, course: 'wienerwald', cv: cv('wienerwald'), build: 'x' }); return benRides(page, server, uid, 'wienerwald'); });
  const behind = '00000000-0000-4000-8000-000000000009';
  fakeJoin(server, behind, { name: 'Late', jersey: 6, course: 'wienerwald', cv: cv('wienerwald'), build: 'x' });
  let seq = 1;
  const t = setInterval(() => void page.evaluate(() => (window as any).ride.s as number).then(s =>
    fakePos(server, behind, { v: 1, uid: behind, c: 'wienerwald', cv: cv('wienerwald'), s: Math.max(0, s - 8), spd: 6, w: 200, src: 'slider', seq: seq++ })).catch(() => {}), 500);
  await expect(page.locator('#h-pg')).toContainText('behind');
  expect(await page.locator('#tags .tag:not([hidden])').count()).toBeLessThanOrEqual(3);   // only the nearest 3 tagged
  const [a, b] = [await page.locator('#h-peers').boundingBox(), await page.locator('#credit').boundingBox()];
  clearInterval(t); stops.forEach(s => s());
  expect(a && b).toBeTruthy();
  const overlap = a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height;
  expect(overlap, JSON.stringify({ a, b })).toBe(false);
});
