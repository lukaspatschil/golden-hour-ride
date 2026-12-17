# Wienerwald: closer to the real place

Status: **approved**, revision 10 (2026-12-14), after rounds 1–9 of the plan review (round 6: Map OK, Code and Look NOT OK,
both on swapping trees after the start; the user chose: all trees before the first frame, no swap during the ride.
Round 7: all three NOT OK on fixed distances that don't follow the strip width, and on start-time headroom.
Round 8: Look OK, Code OK, Map NOT OK on when the tree windows are fixed; round 9: Map NOT OK on one leftover
line about the same. Round 10: Look OK, Map OK, Code OK; their notes worked in.)

## Goal

A rider who knows the route around Mödling recognises it: houses at the right height and roof, trees where trees
stand, fields in their real colour, the landmarks one sees from the road. Measured against independent references
(street photos, OSM tags, published heights), not by feel and not against the data the build itself used. Every
other course renders exactly as before.

## What we have today (measured)

| Layer | Source | In course.json |
|---|---|---|
| Route | GPX, OSM | 30.4 km, 2 m points; `route` is 878 KB of the 1.47 MB file |
| Ground heights | BEV ALS DTM 1 m (CC BY 4.0), range reads from BEV's COGs (`AtDgm` in `tools/build_course.py`) | `heights.bin` 468 KB, 20 m cells |
| Buildings | OSM building ways: 16 341 in the Overpass cache (whole fetch box), 7 507 after clipping to the course box; plus 66 multipolygon relations (17 with levels) | rotated boxes; height from `building:levels` where tagged (783 of the 16 341), else guessed |
| Trees | OSM `natural=tree`: 1 467 in the cache, 1 057 after clipping; wood polygons as a 20 m bitmap | single trees; woods scattered at random inside the bitmap, capped at 26 000 × detail in `pines.ts` |
| Walls, hedges | OSM `barrier` (186 walls, 31 retaining walls, 58 hedges in the cache) | already drawn as lines |
| Vine rows | basemap.at orthophoto (`tools/vine_rows.py`) | row direction per parcel |
| Far ground | DTM + basemap.at orthophoto (`tools/horizon.py`) | horizon |

OSM in the cache that we don't read: `roof:shape` on 359 buildings (2 %), colours on 15 (nothing), `leaf_type` on
535 wood polygons (466 broadleaved, 42 needle, 27 mixed). The cache query fetches only building ways, trees, woods,
barriers and bridges, so shrines, crosses, churches, towers and castles mapped as **nodes**, `landuse` other than
forest/vineyard, and the aqueduct (way 26507162, `bridge=aqueduct`, `man_made=pipeline`, 3 nodes) are not in it at
all; their counts are redone by the new queries in Phases 2 and 4.

Not used at all: the BEV ALS **DSM** 1 m (surface incl. roofs and crowns). Checked by the map reviewer: the tile
`ALS_DSM_CRS3035RES50000mN2750000E4750000.tif` exists for release 20250915, same 50 001² grid, LZW, float
predictor, float32, 512 blocks as the DTM, CC BY 4.0. DSM and DTM of one release come from the same flights, so
DSM − DTM (nDSM) is consistent; the open question is how old and in which season that flight was (Phase 1, step 1).

## Rules for every phase

1. **Build, don't ship work.** Everything that can be computed in `tools/build_course.py` is computed there. The
   client does no new per-cell scans at start.
2. **New bulk data goes into binary sidecar files** next to `heights.bin` (one per phase that needs one), named in
   `course.json` and fetched alongside `heights.bin` once the JSON has given the names, with `?v=`. Each gets an optional field in `CourseFile` with length checks in
   `parseCourse` and a test in `format.test.ts`. No "JSON unless too big" second path.
3. **Version bump.** Every change to the Wienerwald files bumps `version` in `course.json` and in
   `src/course/registry.ts`; otherwise browsers keep the cached file.
4. **Wienerwald only.** New data sits in new optional fields; a course without them renders as today. No new shared
   `rnd()` draws. Inside Wienerwald, where real data replaces a guess (e.g. a roof colour), the `rnd()` the guess
   used is still drawn, and the decision which houses stand (`houseSpan`'s cliff check) stays on the guessed height,
   so the rest of Wienerwald's layout does not reshuffle. New instances (DSM trees, landmarks,
   shrines) get their own instance sets and their own seeded sequence, as the gardens do (`seed = 57` in `pines.ts`);
   anything that thins existing scatter does so after all its draws are taken, so the per-spot `rnd()` count stays.
   Check: `git diff --stat public/courses/{valley,coast,leckhampton,seasons}` is empty, `look.spec` (valley) passes
   unchanged, and a pixel diff of the smoke screenshots of leckhampton, coast and seasons before/after (wind time
   `uTime` frozen) is zero.
5. **Start time: two measurements.** The first-frame median is too noisy (±20–50 ms) to judge a 10 ms share, so:
   - **Per phase**: `performance.now()` around the phase's own main-thread decode and build code before the first
     frame (a sidecar fetch overlapping `heights.bin` is network wait and is logged separately),
     logged in the console like the existing budget line. Shares: P1 ≤ 25 ms (raised on purpose in round 6, see Phase 1), P2 ≤ 15 ms, P3 ≤ 5 ms, P4 ≤ 10 ms.
   - **Total**: the median of 5 runs of the gate's `first frame, wienerwald` (load average under 4) stays under
     1 760 ms. This, not the shares, is the final test: the extra render cost of more instances lands in the first
     render, outside every share. Phase 0 logs today's median, the spread of 5 medians (noise floor) and the headroom.
   - **There is no headroom today** (OPEN_ISSUES: 1 710–1 775 ms, profile ~1 750 ms). The shares add up to 55 ms,
     so Phase 0 first frees at least 70 ms (below); no phase that adds start time begins before that.
   - **Nothing in the scene changes during the ride** (user's decision, round 6). Trees and houses are complete at
     the first frame. Data that does not fit its share is cut back (Phase 1: a narrower strip of real trees), never
     loaded later and swapped in. The loading overlay is not held longer: the gate's first-frame clock stops when it
     fades, so a hold would count against the budget. The one exception is the Phase 3 ground texture, which may
     fade in slowly after the first frame (see there).
   - The 1 760 ms budget is not raised. Reviewers get the measured ms and KB numbers, not just pass/fail.
6. **Gate green before every push.** Commit and push each step to `main`; decisions and leftovers into
   `docs/OPEN_ISSUES.md`. A version bump changes `course_version` for pending rides and splits multiplayer between
   old and new builds for a while; expected, noted in OPEN_ISSUES at each bump.
7. **Credits** for every new source in `credit` before it ships ("Datenquelle: BEV, CC BY 4.0",
   "Datenquelle: basemap.at, CC BY 4.0").
8. **Overpass:** every new OSM layer is its own query with its own cache key (as `vineyards()` does), so the main
   `overpass.json` cache stays valid.

## Review: three reviewers, each must say OK

Every phase ends with the same review. A phase is done only when **all three** answer **OK**.

| Reviewer | Model | Looks at | Gets |
|---|---|---|---|
| Look | claudeAgent · claude-opus-5-5, effort medium (Gemini dropped at the user's request, 2026-12-14) | does it look right and better, any new ugliness | before/after shots of the fixed viewpoints, reference pairs |
| Map fidelity | claudeAgent · claude-opus-5-5, effort medium | does it match the real place | shots, reference pairs, the measurements below, course data, OSM / orthophoto / DSM |
| Code and cost | claudeAgent · claude-opus-5-5, effort medium | correctness, tests, other courses untouched, ms and KB, licences | the diff, gate output, measured ms and KB |

Each answers **OK** or **NOT OK**, blocking findings apart from the rest (rest goes to OPEN_ISSUES). After a NOT OK:
fix, gate, push, and a fresh review by all three. No OK from all three after four rounds: I stop and ask the user.
Screenshots for reviewers go to `test-results/` inside the worktree (gitignored), not to a temp folder outside it.

## Phases

### Phase 0: the yardstick, and room to work

**Reference photos.**
- `tools/ref_photos.py`: every 500 m along the route (≈ 61 points), the nearest street photo within 15 m from
  Panoramax first, Mapillary second. Flat photos: heading within 30° of the riding direction. 360° photos: cropped to
  the riding direction. Stored per photo: id, source, author, licence (Panoramax licences differ by instance), heading.
  The photos stay in `tools/.cache`, are never committed or shipped; the repo keeps only the id list. A Mapillary
  token, if used, comes from the environment, never the repo.
- A committed shot spec renders the same points at the same heading, plus a **fixed set of 13 look viewpoints**
  chosen once now and kept for every phase: town rooflines close up (km 0.4, 9.5, 17.7, 28.4), a church seen from
  the road (picked in Phase 0 from the OSM churches), roadside forest edges and hillsides (km 21, 24.35, and one
  W transition per side), open field and vineyard borders (km 2.5, 6, 13), the aqueduct approach (km 28.85,
  looking 3° right; it spans the road at km 28.96). Output: a local HTML sheet, photo left, game right.
- The spec gets its own Playwright project (`shots`) with its own regex, which `gate`'s `testIgnore` also excludes
  (`net` keeps `NET_ONLY` as its `testMatch`), because it needs the uncached photos.
- **Sample sets fixed now**, with a fixed seed, before any build, and logged: the 40 landuse sample points, the 20
  photo buildings, and for the 10 tree windows only their seed and positions along the road; their size across the
  road, 2(W − 20), is set once W is stored (Phase 1). Closed beech canopy, where crowns can't be marked by hand, is
  counted separately. The two "W transition" viewpoints keep their km positions and are aimed once W is stored, and
  again (with a new seam shot) whenever W narrows.
- **Baselines**, logged in OPEN_ISSUES:
  - Map: each pair scored 0–3 by the Map reviewer (0 unrecognisable, 3 clearly the place). Scores are only compared
    within one scoring run: each later phase re-scores the before and after shots together.
  - Look: the Look reviewer scores the 13 viewpoints (0–10) and names the worst three.
- Points without a usable photo are listed; there the reviewers judge against the orthophoto only.

**Start-time baseline and room to work.** Today's Wienerwald first-frame median, the noise floor and the headroom,
logged (rule 5), and today's tree instance count per set (pine, broadleaf, OSM, gardens) for the Phase 1 cap. Then
**free at least 70 ms** (the 55 ms of shares plus margin) before any phase that adds start time:
- First build the **pixel-diff tool** rule 4 needs (it doesn't exist yet: `smoke.spec.ts` only checks luma spread):
  screenshots with wind time `uTime` frozen, compared per pixel.
- Each candidate is timed with `performance.now()` around it, then confirmed with the 5-run median against the
  logged noise floor (the median alone can't show 70 ms). Candidates, in order:
  1. The terrain's per-vertex sun walk (~6 M `meshH` calls, est. 100–200 ms of the 360 ms terrain build), made
     cheaper with the same float expressions (`meshH` inlined, bounds and sun step hoisted). Must be pixel-identical
     on every course, Wienerwald included.
  2. If that is not enough: a precomputed shade sidecar for Wienerwald only, generated by running the TS terrain
     code in Node (a Python port would not match `canopy()` and the road blend). No sidecar = the client walks as
     today, so other courses are identical by construction. Under `?theme=christmas` (other sun) the client walks
     as today. It stores only `shade[k]` on the terrain's own vertex grid (`NX`×`NZ`, same `X0`…`Z1`; no
     resampling), with a header holding the grid, the sun elevation and azimuth (`SUN_ELEV`/`SUN_AZ`) and a hash of
     its inputs (`heights.bin`, wood bitmap, road, and the terrain-related source files: `terrain.ts`, the noise module
     with `fbm`, `placement.ts` with `nearRoute`, the road's `nearRoad`); on any mismatch the client walks as today. The build
     regenerates it whenever `course.json`, `heights.bin` or any of those source files change. It replaces only the
     walk: the cavity darkening (`cav`) still runs in the client, and Phase 0 times the two separately. Generating it in Node needs the `RealCourse`
     wood bitmap, `road.nearRoad` and the `tRoad` bake mask, not just `canopy()`. Its fetch time and size (~240 KB)
     are measured, not just the CPU saved; the Map and Look baselines are retaken if Wienerwald's pixels change.
  3. The `route` JSON parse (likely 5–15 ms, not counted on).
- If less than 70 ms can be freed, the user decides: fewer phases, smaller shares, or a raised budget.

- Tests: id list and licence parsing; the shot spec is not in the gate.

### Phase 1: real heights from the surface model

**Step 1, before any code: the flight.** Look up flight year and season for the Mödling area in BEV's metadata
(date layer of the ALS release). Logged in the plan. If flown leaf-off (winter), beech crowns read low and patchy:
tree heights then come from the nDSM, crown radii from a fixed height-to-radius ratio for broadleaves instead of the
nDSM blob, and the Map reviewer checks a sample against the orthophoto (summer).

**DSM reader.** `AtDgm` gets a DSM twin (same reader, own URL and own date constant). The build stops if DSM and DTM
grid, size or release differ, as it already stops on an unexpected compression. Only the 512-blocks that building
footprints and the W + 20 strip (at most 170 m) touch are read. Expected cold build time and cache size are measured on the first run
and written here (reviewer estimate: 20–40 min, ~0.5 GB in `tools/.cache`).

**Buildings** (ways and the 66 multipolygon relations, on their outer ring). Stored in a sidecar index-aligned with
`osm.buildings`: eaves and ridge as uint16 relative to `terrain.min`/`max` like `heights.bin` (~30–60 KB), fetched
with `heights.bin` before the first frame. The tuple slot `b[5]` keeps the OSM or guessed height (the hut branch tests
`b[5] <= 3`, `storeysHeight` tests 5.6); the flat/pitched result goes into the roof slot `b[6]`, and where it comes
from the DSM it overrides `pitched()`'s size rule (`d <= 20 && w <= 60`), so wide pitched halls and naves keep their
roof. It does not override `roof:shape` (Phase 2): a human tag wins. The sidecar encodes against its own range,
min(terrain.min) to max(terrain.max, highest ridge), written in its header, so a tall building on the highest ground
(e.g. a lookout on the Anninger) never overflows.

All on the **absolute DSM** (not per-pixel nDSM, which would add the hillside's drop across the footprint to the
roof).
- Pixels more than 3 m above the 90th percentile of the footprint are dropped (crowns, chimneys, cranes).
- **Ridge** = 97th percentile of what is left.
- **Eaves per edge**, by extrapolation (a shrunk-footprint percentile sits metres too high): every pixel 1.0–3.5 m
  inside the outline (clear of the OSM/ALS offset) is given to its nearest outline edge, and each edge gets its own
  robust line fit (Theil–Sen) of height against inward distance, if it has at least 15 pixels (short jogs don't
  count). An edge with slope > tan 12° is an **eaves edge**; under tan 5° a **gable**; in between **unclassified**
  (logged, not used); an edge whose 1–2 m outside ring has its median above eaves − 1 m is a **party wall** (attached
  houses; the median, not any pixel, so an eaves overhang doesn't count) and is left out. Eaves = the median intercept at distance 0 of the eaves edges; pitch = their
  median slope, clamped to 15°–55° (how many were 12°–15° is logged).
- **Flat** only when no edge has a real slope (or ridge − eaves < 1 m); flat roofs take the 50th percentile as their
  top. Rooftop units and parapets on flat blocks don't make pitched roofs.
- Rendered roof height for DSM houses = ridge − the rendered wall top (hi + rounded h), clamped to 0 … d·tan 55° / 2,
  replacing the `min(4.5, d*0.5)` / `min(4, d*0.4)` caps in `buildings.ts` for them, so the peak meets the real ridge,
  big halls and naves aren't too low, and L-shapes in a large bounding box don't get oversized roofs. Where the
  rounded wall top is above the ridge, or less than 1 m below it (a storey rounded up), the roof is drawn flat, so
  no pitched house gets a pancake sliver; how many is logged.
- **Stored absolute**: the build stores eaves and ridge as absolute heights per building, not a wall height. The
  client sets h = storeys(eaves − hi) inside `houseFit`, after `hi` is known on the game's own ground (which beside
  the road is the pavement, and which `houseFit` samples after moving the house up to 3.5 m), so the eaves sit at
  their real height and roadside and hillside houses neither float nor sink. Which houses stand is still decided on
  the guessed h (rule 4): `span = houseSpan(lo, hi, hGuess)`; null drops the house as today, otherwise
  `top = hi + hReal`. Each house still draws its two colours either way. How many houses change storeys between the
  game ground and the DTM ring is logged.
- **Storeys**: h = n × 3 m + 0.4 m with n = max(1, round((eaves − hi − 0.4) / 3)), halves rounding up. A two-storey house gets 6.4 m and stays
  under the shared `sy >= 8.5` modern-window switch; only real 3+ storey houses reach it. The switch itself (shared
  shader) is not changed.
- Minimum 20 pixels in the 1.0–3.5 m ring; below that (garages, sheds), and where ridge − ground < 2 m (built after
  the flight), the current guess stays. DSM height with no footprint is not turned into a building.
- The small-house and hut caps in `buildings.ts` (3.2 m, 2.8 m) and the chapel rule stay, but apply only where the
  guess is kept; they never cut a height that came from the DSM.

**Trees within W of the road.** W is the width of the real-tree strip, at most 150 m. It is chosen **once**, from the
reference-machine measurement, and stored in course.json, so every device and every shot sees the same forest.
Every distance below follows W.
- Rejection first, on the **unfiltered 1 m nDSM**: a candidate's blob above 3 m must cover at least 12 m² and have
  height / √area under 4 (posts and pylons are tall and thin). Masked out: building footprints grown by 2 m, the road
  corridor, bridges, the aqueduct, walls, and OSM `power=pole|tower|line` and masts (grown by 2 m).
- Then maxima: nDSM resampled to 2 m with a 3×3 max filter, local maxima above 5 m, minimum spacing 4 m. Crown radius
  from the blob around each maximum, capped at 7 m; height capped at 28 m.
- **Own instance set, own seed** (rule 4), with its own trunk mesh scaled separately from the crown. Foliage cards
  are scaled at most 1.6× on both axes; a taller tree gets a longer trunk and, above 18 m, two stacked crowns, so
  leaf cards are never stretched.
- **Built with the rest, before the first frame.** `pines.ts` places OSM, garden and scatter trees, drawing every
  `rnd()` as today, and builds the DSM trees in the same pass. Trees the DSM replaces get a zero-scale matrix at build
  time; they are never removed from `spots`, because the scatter loop runs to a tree count and leaving spots out would
  take more draws and reshuffle the forest. Choices (fade, thin) use a hash of the spot's position, not `rnd()`. No
  sections, no runtime swap, no frustum test, no overlay hold.
- **Budget decides W.** The decode, dedupe (a grid index over the scatter spots) and matrix building
  of the DSM trees, together with the building sidecar, must fit the P1 share, raised on purpose to **P1 ≤ 25 ms**;
  and the gate's total median must stay under 1 760 ms; and the tree cap must hold. If any of the three fails, W
  narrows in steps, 150 → 110 → 80 m, until all hold. Before narrowing, one cheaper fix is tried: moving the dedupe
  into the build (hiding by the wood bitmap's density instead of the client's spots), with a client grid check that
  only reads positions (no `rnd()`) so scatter is still not doubled. Below 80 m Phase 1 trees stop and go back to the
  user. Each W step is a rebuild (W is in course.json, the cap is applied in the build); the DSM read cache keeps
  that cheap. W, ms, KB and tree counts (stored and drawn) are logged.
- DSM trees inside a house's footprint as `houseFit` moved it (up to 3.5 m, past the build's 2 m mask) are skipped in
  the client (`inHouse`).
- **No doubles**: wherever a DSM tree is drawn (inside W and in the fade band up to W + 20), an OSM `natural=tree`
  within max(3 m, the DSM crown radius) of it is hidden
  (the DSM tree takes its place); synthetic garden trees are hidden inside W − 20 and faded back in over W − 20 …
  W + 20 with the DSM fade, so no band is doubled or empty; scattered wood trees within the same radius of a DSM
  tree are hidden.
- **No seam**: DSM trees are extracted out to W + 20. In closed forest a maximum is one crown, so the scattered wood
  fill stays between the real trees; inside W − 20 scatter is thinned evenly (by spot hash) to keep the wood bitmap's
  total density, and over W − 20 … W + 20 DSM trees fade out while scatter fades back to 100 %, so density is
  continuous across W. "Fade" here means thinning by spot hash (`folMat` uses alphaTest and has no per-instance
  opacity).
- Shadows: DSM trees follow the same `shade()` rule as today's trees (`pines.ts`, `nearRoute(road.P, 150)`), not a
  distance of their own; the seam shot is taken with the W edge in sunlight.
- Cap: `per` (`treesPer(road.len)`, fixed by course length) only sets the cap count, as it sets today's scatter
  count; DSM trees are real positions and are never thinned by it. All instances, including zero-scaled ones (they still run the vertex and shadow passes), no more than
  today's count + 30 % (Phase 0 count). Applied in `build_course.py` at full extraction, so trees that can't be
  drawn are never shipped. If it binds, W narrows (above); outer DSM trees are never dropped on their own, which
  would leave a band where scatter is thinned and no real trees stand. Expected DSM tree count and sidecar size are
  measured at full extraction and logged.
- Format: uint16 x/z at 0.2 m from the course box's x0/z0 (up to 13 107 m; the box is 10 940 × 8 740 m), uint8
  height and uint8 radius at 0.2 m: 6 bytes a tree, read before the first frame. Every sidecar (buildings, trees, shade, landuse) is
  added to the course size check (`LIMIT` in `build_course.py`, which today adds up only the JSON and `heights.bin`).
- If the flight was leaf-off: the Phase 1 orthophoto sample check also verifies the 12 m² rule doesn't drop sparse
  bare-branch roadside broadleaves.

**Done when (measured, independent of the DSM):**
- Building heights: on the buildings with `building:levels` and no `roof:levels` inside the course box, the DSM
  eaves (unrounded, before storey rounding and any OSM override) minus the real ground (median of the 1 m DTM on a
  ring 1–2 m outside the outline) within ±2 m of levels × 3 m + 0.5 m for at least 80 %; the 15 buildings with a
  `height` tag within ±2 m of their ridge; storeys counted in the Phase 0 photos match for at least 15 of 20 photo
  buildings. Church towers: within ±3 m of a published height where one exists.
- Tree heights: OSM `natural=tree` with a `height` tag, nDSM height within ±3 m for 80 %; on the photo pairs with
  roadside trees, the Map reviewer checks relative heights (tree vs house).
- Trees: on the 10 orthophoto windows at the along-road positions fixed in Phase 0, sized once W is stored: centred
  on the road, 100 m along × 2(W − 20) across. Hand-marked crowns vs placed trees within 4 m: recall ≥ 70 %,
  precision ≥ 80 %. The W used is logged with the results; a rebuild at another W re-sizes the windows and re-marks.
- Look: no roof spikes or pancakes, no flat blocks turned pitched, no lone trees on posts or roofs, no doubled
  street trees, no stretched leaf cards, no visible seam at W (density, crown size and colour compared across it), forest edges not see-through, in the 13
  viewpoints.
- Start time within the P1 share; sidecar size logged; other courses byte-identical.
- Tests in `tools/test_build_course.py` for the per-edge fit (gable, eaves, unclassified, party wall, a detached
  house with an eaves overhang), flat/pitched classification, pitch clamp, local maxima, pole rejection, spacing and
  the cap; vitest for storey rounding inside `houseFit` (flat ground, eaves = ground + 6.2 m → top = hi + 6.4), for
  hiding replaced trees without changing the draw count (comparing the outer `rnd()` sequence state after the
  matrix loop, not only the number of spots); a `parseCourse`
  test for the sidecars.

### Phase 2: what OSM already knows

- **New queries** (own cache keys): `landuse` (meadow, farmland, grass, orchard, residential, allotments), nodes and
  ways for wayside shrines and crosses, places of worship, towers, castles, ruins, viewpoints. Counts redone and
  logged.
- Woods take `leaf_type`: broadleaved → beech, needle → pine, mixed → today's mix; the Phase 1 DSM trees too, so
  roadside conifer stands don't render as beech.
- `landuse` as a second 20 m bitmap in a sidecar. Edges get the same wobble and road-side split the vineyards use
  (`vineyards.ts` 244–247), so field edges don't staircase across the road. Ground and grass use it: farmland =
  crop or stubble colour with grass tufts suppressed except a mown strip along the tarmac edge, residential = lawn,
  orchard = scattered fruit trees, only outside W or away from DSM crowns (no doubles with Phase 1).
- `roof:shape` where tagged (2 %); everywhere else Phase 1 decides flat or pitched.
- **Roof colour** from the orthophoto: median of the sunlit (upper half by brightness) pixels in the footprint shrunk
  by 1.5 m (fine here: it is colour, not height), mapped into 3–4 golden-hour-calibrated classes (as in
  `placement.ts`). The orthophoto is not a true ortho: tall buildings lean off their footprint, so buildings over
  12 m sample a footprint shifted by the lean.
- **Church towers** at the nDSM peak inside the footprint, with a spire or onion cap, not a box in the middle; own
  plain plaster material with belfry openings, not `wallMat` (whose `sy >= 8.5` rule would put flat windows on it).
- Shrines and crosses as one shared model each.
- **Done when:**
  - 40 random sample points within 300 m of the road: landuse class matches the orthophoto at ≥ 85 %.
  - Roof form: the 20 Phase 0 photo buildings, form matches the orthophoto at ≥ 16 (form comes from the DSM, so the
    orthophoto is independent).
  - Roof colour (user decision, 2026-12-17): keep all 20 Phase 0 buildings. Require a colour class match for
    ≥ 80 % of roofs visible in the street photos (at least 6 matches if 7 are visible). Report obscured or out-of-frame
    roofs separately. Colour comes from the orthophoto, so the street photos remain the independent check.
  - Look: no landuse edges staircasing or bleeding over the road, church silhouettes where the photos show them,
    `leaf_type` stands read as beech vs pine in the forest viewpoints.
  - Start time within the P2 share; tests for the leaf_type/landuse mapping and roof-colour classes.

### Phase 4: landmarks (before Phase 3)

- **Aquädukt Mödling** (way 26507162, spans the road at km ≈ 28.96, per the orthophoto): overall length and height from OSM and
  the DSM; arch count and size from photos or published dimensions (the 1 m DSM does not resolve arches). Dedicated
  mesh with stone texture, abutments seated into the terrain, Wienerwald only.
- Visibility sweep: DSM line of sight from the route to the OSM castles, ruins, towers, churches and viewpoints,
  reaching past the 600 m terrain margin to ridge landmarks (candidates: Burg Liechtenstein, Schwarzer Turm,
  Husarentempel, Burgruine Mödling, Perchtoldsdorf Wehrturm). The list goes to the user before more are built.
- **Done when:** length and height within 10 % of the published figures (de.wikipedia, Wikidata Q21881785) and the
  arch count equal to the published count; Map score 3 in its photo pair; Look: golden-hour stone shading, abutments
  seated, no floating piers, no clipping with houses or terrain at km 28.96; the landmark list is agreed; placement
  test and a test that it is Wienerwald-only; start time within the P4 share.

### Phase 3: real ground colour near the road (last, riskiest)

Phase 2's landuse colours may already give most of this. Phase 3 starts only if the Phase 2 review says the fields
still look wrong.
- Source: basemap.at orthophoto, one colour per 5 m cell within 300 m of the road (~720 k cells).
- Before quantising: shadows (keyed on low luminance and blue cast; summer tree shadows are blue-tinted, not grey),
  roofs (footprints grown 2 m), roads and driveways masked and inpainted from neighbouring cells.
- **Albedo replacement, not multiply**: the cell gives hue and saturation; luminance stays the game's, calibrated to
  golden hour as the vine back-light is (`vineyards.ts`). Grass tufts are suppressed on bare and paved cells.
- Stored as a quantised RGBA PNG used as a ground texture (decoded by the browser off the main thread, filtered as
  colour), cap 400 KB. **Changed at the start of Phase 3 to follow the user's "Alles vor dem 1. Bild" (see Phase 5):**
  it is fetched and decoded with the other sidecars and uploaded before the first frame, with no fade and no change
  during the ride. To fit the P3 share, a texel is 10 m, not 5 m. That is a quarter of the upload, and still finer
  than any field. **Changed in Phase 3 round 2:** the texel stores a class, not a colour: green ground, straw or
  stubble, or bare earth, by the orthophoto's green − red, as Phase 2 classes a field. The game paints Phase 2's
  straw and earth colours, or its own meadow, at its own brightness. A colour taken from the hazy aerial photo turned
  green fields brown and straw lavender. Alpha fades from 250 to 300 m, and is 0 on woods
  and vine rows. The shader also leaves the road and verge alone. Grass tufts on bare and paved cells are not
  suppressed yet (logged).
- **Done when:** on the Phase 0 reference points whose street photo shows open ground (at least 15; if fewer exist,
  the user decides whether Phase 3 ships), the ground hue class in the game matches the street photo at ≥ 85 %
  (independent of the orthophoto the colour came from); **User's decision (Phase 3 round 1): the 85 % counts only the points whose street photo shows the orthophoto's season** (summer); a winter or autumn photo against a summer field is logged as seasonal, not counted; no baked midday shadows or posterised bands in the
  viewpoints; size and start time within the cap and P3 share; tests for the quantiser and the masks.

### Phase 5: dropped

Streaming data in after the first frame was dropped in round 6 (user's decision): nothing in the scene changes
during the ride, data that doesn't fit is cut back instead.

## Order

0 → 1 → 2 → 4 (aqueduct) → 3. All three reviewers agree with this order.

## Open decisions (for the user)

- Phase 4: which landmarks beyond the aqueduct, after the visibility list.
- Phase 3: whether it runs at all, after Phase 2.

## Candidates for later (named by the reviewers, not in this plan)

Facade colours and storeys along the street from the Phase 0 photos; garden-wall heights along the road from nDSM;
limestone rock showing through woodland on steep gorge slopes (Mödlinger Klause); side-road junctions and bridge
railings; churches, castles and halls with their own facades; Mödlingbach where it is seen from the road;
Schwarzföhren on the limestone ridges. Not in this plan: facade textures from photos, signs, traffic, people.
