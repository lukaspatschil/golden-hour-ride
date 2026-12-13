# Upstream check, 14 December 2026

Upstream: `jamiemarsland/golden-hour-ride`, commits `4ca39d8..fdf2930` (10 commits, 12–13 Dec 2026). Plans were written against `origin/main` at `ca9fcd0` (all 15 plans of 2026-12-05 done, see `docs/upstream/STATUS.md` on main).

Upstream is still one `index.html` with inline JS. Lakeside Pass is the first upstream world in a file of its own (`lakeside-world.js`, an ES module). No patch applies directly: each plan maps the feature onto our `src/` modules and quotes the upstream code at `fdf2930`. Upstream is still MIT (`LICENSE`, © 2026 Jamie Marsland), so code may be ported with a README credit, as for plans 14 and 15.

Plan numbers carry on from the last report (01–15 are done), so "übernimm Plan 16" is unambiguous.

Effort: S = under a day, M = a few days, L = a week or more. Milestones refer to `docs/designs/group-riding.md` (M1–M9 are all done on main; conflicts below are with what those milestones built).

| # | Feature | Upstream commits | What it does | Effort | Value for us | Roadmap conflicts | Recommendation |
|---|---|---|---|---|---|---|---|
| [16](16-road-bike-rider.md) | A proper road bike and rider | 6ecd1bc | The pacer and ghost become a real road bike (spoked wheels that turn, drop bars, saddle, cranks) with a smooth lofted rider whose legs follow the pedals by two-bone IK. | M | High: the pacer, ghost and every live rider are on screen most of the ride, and today they are sticks | M8: live riders use the same `buildRider` with their jersey colour and are pooled (up to 12 rigs), so the heavier model must keep `multiplayer-gate.spec.ts` within budget; jersey goes into vertex colours. | adopt |
| [17](17-birds.md) | Birds | 3a64ad2 fdf2930 | Now and then a small flock wheels over the road ahead, a V of geese crosses the sky far off, and one or two small birds flush from the verge. Gulls instead of dark birds on the coast, and no geese there. | S–M | Medium: life in the sky on every course, cheap (one instanced mesh of 30) | None. Gating moves from upstream's `PORT/GAME/COAST/PASS` flags to the registry's scenery tags. | adopt |
| [18](18-lakeside-pass.md) | Lakeside Pass (new course) | a035ab7 ee519a9 5fe517c 8131554 2542585 7b6553c | A 5.5 km loop round a mountain lake in autumn: shore, switchback climb, viewpoint with a glance over the lake, ridge, a lit tunnel, descent. Each lap the evening moves on (sunset, last sun, blue hour, night). Its own sky, light, water, trees and film look. | L | High: a sixth course, and the first with a moving time of day | Brings its own composer, sun, sky and exposure, so it bypasses our `lens`/`weather`/`sky` (decision needed). Needs `bark_brown_02_diff_1k.jpg` and `waternormals.jpg`, which we do not have (the latter is fetched from jsdelivr upstream). `e2e/coast.spec.ts` pins the course menu list. Live riders each see their own evening, as on the Four Seasons. | maybe |
| – | deploy.sh for Spacefast 0.17 | b3c2d72 | Changes the `spacefast publish` flags. | – | None | `deploy.sh` and Spacefast are gone (Hetzner, see OPEN_ISSUES) | skip |

`lakeside.html` (a035ab7 ee519a9 5fe517c 8131554 2542585) was the look-test page that became `lakeside-world.js` in 7b6553c; plan 18 ports the final world file, not the test page. `rider-test.html` (6ecd1bc) is a viewer for the rider; plan 16 says whether to keep an equivalent.

## Order and dependencies

- **16 and 17 are independent quick wins.** 17 is the smaller one.
- **18 after 17**, because Lakeside sends the birds to roost in the blue hour (`asleep` in plan 17's step). If 18 lands first, it leaves that hook for 17.
- **16 before 18** is not needed, but 18's tunnel and dusk show the riders well; nothing in 18 depends on 16.
- **Licence and assets:** all three are code only. Plan 18 needs two textures that we do not have; it says which free (CC0) files to use instead of copying upstream's binaries, and to vendor the water normals instead of fetching them from a CDN.
