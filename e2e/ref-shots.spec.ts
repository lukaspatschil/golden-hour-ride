import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test, waitForFirstFrame } from './fixtures/test';

// The realism plan's yardstick (docs/designs/wienerwald-realism.md, Phase 0), not in the gate:
//   OUT=dir npx playwright test --project=shots e2e/ref-shots.spec.ts
//   python3 tools/ref_photos.py wienerwald --sheet dir          photo or orthophoto left, game right: dir/index.html
// Every 500 m point from tools/courses/wienerwald.photos.json looking ahead, then the 13 fixed look viewpoints.
// yaw: degrees left of the road (minus = right); pitch: degrees up. Fixed in Phase 0 and kept for every phase; the two
// W seams are re-aimed once W is stored (and whenever it narrows), their km stays.
const VIEWS: [name: string, km: number, yaw: number, pitch: number][] = [
  ['roofs-0.4', 0.4, 0, 0], ['roofs-9.5', 9.5, 0, 0], ['roofs-17.7', 17.7, 0, 0], ['roofs-28.4', 28.4, 0, 0],
  ['church-st-nikolaus', 20.55, 64, 8],               // OSM St. Nikolaus, 94 m off; the houses on the line reach ~8 deg, a 30 m tower ~17 deg
  ['forest-21', 21, 0, 0], ['forest-24.35', 24.35, 0, 0],
  // where wood rises beyond open ground, so the view reaches past W: open to 40 m, wood from 80 m on, 50-80 m up at 200 m
  ['seam-left-9.45', 9.45, 80, 10], ['seam-right-24.6', 24.6, -80, 12],
  ['fields-2.5', 2.5, 0, 0], ['vines-6', 6, 0, 0], ['fields-13', 13, 0, 0],
  ['aqueduct-28.85', 28.85, -3, 0],                   // OSM way 26507162 crosses the road at km 28.96; from here its ends are 38 deg right and 33 deg left
  ['church-4.0', 4.0, -30, 12], ['church-29.25', 29.25, 120, 15],   // Phase 2c: towers in view (the 43 m one at km 4.4; a church on the hill, looking back)
];
test.setTimeout(1_200_000);

test('reference shots, wienerwald', async ({ page }) => {
  const out = process.env['OUT'];
  test.skip(!out, 'set OUT');
  mkdirSync(out!, { recursive: true });
  const pts = (JSON.parse(readFileSync('tools/courses/wienerwald.photos.json', 'utf8')) as { points: { km: number }[] }).points;
  const shots = [...pts.map(p => [`km-${p.km.toFixed(3)}`, p.km, 0, 0] as const), ...VIEWS];
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?course=wienerwald');
  await waitForFirstFrame(page);
  await page.keyboard.press('h');
  for (const [name, km, yaw, pitch] of shots) {
    const look = () => page.evaluate(([s, y, p]) => { const r = (window as any).ride; r.s = s; r.v = 0; r.lookTo?.(y || p ? y : null, p); }, [km * 1000, yaw, pitch]);
    await look(); await page.waitForTimeout(1500);
    await look(); await page.waitForTimeout(1000);          // the phone's look lets go after 2.5 s of quiet: ask again
    writeFileSync(`${out}/${name}.png`, await page.screenshot());
  }
  writeFileSync(`${out}/shots.json`, JSON.stringify(shots));
});
