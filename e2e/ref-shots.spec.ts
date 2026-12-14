import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test, waitForFirstFrame } from './fixtures/test';

// The realism plan's yardstick (docs/designs/wienerwald-realism.md, Phase 0), not in the gate:
//   OUT=dir npx playwright test --project=shots e2e/ref-shots.spec.ts
//   python3 tools/ref_photos.py wienerwald --sheet dir          photo or orthophoto left, game right: dir/index.html
// Every 500 m point from tools/courses/wienerwald.photos.json looking ahead, then the 13 fixed look viewpoints.
// yaw: degrees left of the road (minus = right). Fixed in Phase 0 and kept for every phase; the two W seams are
// re-aimed once W is stored (and whenever it narrows), their km stays.
const VIEWS: [name: string, km: number, yaw: number][] = [
  ['roofs-0.4', 0.4, 0], ['roofs-9.5', 9.5, 0], ['roofs-17.7', 17.7, 0], ['roofs-28.4', 28.4, 0],
  ['church-st-nikolaus', 20.4, 30],                   // OSM St. Nikolaus, 209 m off (from km 20.5 a roadside wall fills the view)
  ['forest-21', 21, 0], ['forest-24.35', 24.35, 0],
  ['seam-left-21.75', 21.75, 90], ['seam-right-11', 11, -90],     // woods on that side from 20 to 250 m
  ['fields-2.5', 2.5, 0], ['vines-6', 6, 0], ['fields-13', 13, 0],
  ['aqueduct-28.85', 28.85, -14],                     // the approach: OSM way 26507162's middle, 116 m ahead and a little right (it crosses the road at km 28.96)
];
test.setTimeout(1_200_000);

test('reference shots, wienerwald', async ({ page }) => {
  const out = process.env['OUT'];
  test.skip(!out, 'set OUT');
  mkdirSync(out!, { recursive: true });
  const pts = (JSON.parse(readFileSync('tools/courses/wienerwald.photos.json', 'utf8')) as { points: { km: number }[] }).points;
  const shots = [...pts.map(p => [`km-${p.km.toFixed(3)}`, p.km, 0] as const), ...VIEWS];
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?course=wienerwald');
  await waitForFirstFrame(page);
  await page.keyboard.press('h');
  for (const [name, km, yaw] of shots) {
    const look = () => page.evaluate(([s, y]) => { const r = (window as any).ride; r.s = s; r.v = 0; r.lookTo?.(y || null, 0); }, [km * 1000, yaw]);
    await look(); await page.waitForTimeout(1500);
    await look(); await page.waitForTimeout(1000);          // the phone's look lets go after 2.5 s of quiet: ask again
    writeFileSync(`${out}/${name}.png`, await page.screenshot());
  }
  writeFileSync(`${out}/shots.json`, JSON.stringify(shots));
});
