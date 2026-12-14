# Wienerwald: closer to the real place

Status: revision 6 (2026-12-14), after rounds 1–5 of the plan review (round 5: Map OK, Code and Look NOT OK on
when tree sections may swap; all blocking points and the notes are worked in below). Waiting for the three reviewers' OK.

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
   `parseCourse` and a test in `format.test.ts`. No "JSON unless too big" second path. A sidecar can later be awaited
   after the first frame (Phase 5) without a rework.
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
   - **Per phase**: `performance.now()` around the phase's own decode and build code before the first frame,
     logged in the console like the existing budget line. Shares: P1 ≤ 15 ms, P2 ≤ 15 ms, P3 ≤ 5 ms, P4 ≤ 10 ms.
   - **Total**: the median of 5 runs of the gate's `first frame, wienerwald` (load average under 4) stays under
     1 760 ms. Phase 0 logs today's median, the spread of 5 medians (noise floor) and the headroom.
   - Bulk data that does not fit its share is loaded **after the first frame** from the start, not as a rescue:
     the Phase 1 tree sidecar and the Phase 3 texture upload are planned that way. That work runs in chunks of at
     most 8 ms each (no dropped frames mid-ride), reuses the existing materials (`folMat`, `beechMat`) so no shader
     compiles mid-ride, uploads only the changed instance range (`addUpdateRange`), and the frame time with it is
     logged next to the instance count. **No pop-in**: what the rider can see at the start is done before the ride
     starts (see Phase 1, trees); later changes land only where the camera is not looking, or fade in.
   - **Buildings are never deferred**: their sidecar (eaves, ridge, roof class) is read before the first frame even if
     Phase 5 triggers, so houses never change height mid-ride.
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
  150 m transition per side), open field and vineyard borders (km 2.5, 6, 13), the aqueduct approach (km 28.96,
  looking right). Output: a local HTML sheet, photo left, game right.
- The spec gets its own Playwright project (`shots`) with its own regex, which `gate`'s `testIgnore` also excludes
  (`net` keeps `NET_ONLY` as its `testMatch`), because it needs the uncached photos.
- **Sample sets fixed now**, with a fixed seed, before any build, and logged: the 10 tree windows (closed beech
  canopy, where crowns can't be marked by hand, counted separately), the 40 landuse sample points, the 20 photo
  buildings.
- **Baselines**, logged in OPEN_ISSUES:
  - Map: each pair scored 0–3 by the Map reviewer (0 unrecognisable, 3 clearly the place). Scores are only compared
    within one scoring run: each later phase re-scores the before and after shots together.
  - Look: the Look reviewer scores the 13 viewpoints (0–10) and names the worst three.
- Points without a usable photo are listed; there the reviewers judge against the orthophoto only.

**Start-time baseline.** Today's Wienerwald first-frame median, the noise floor and the headroom, logged (rule 5),
and today's tree instance count per set (pine, broadleaf, OSM, gardens) for the Phase 1 cap.
The `route` (878 KB of JSON) stays as it is: its parse costs a few ms, and a binary route only for Wienerwald would
need a second route path in `parseCourse`. Only if the baseline shows less than 30 ms of headroom, `res.json()` is
timed with and without `route`, and a route sidecar is proposed to the reviewers if it saves at least 15 ms.

- Tests: id list and licence parsing; the shot spec is not in the gate.

### Phase 1: real heights from the surface model

**Step 1, before any code: the flight.** Look up flight year and season for the Mödling area in BEV's metadata
(date layer of the ALS release). Logged in the plan. If flown leaf-off (winter), beech crowns read low and patchy:
tree heights then come from the nDSM, crown radii from a fixed height-to-radius ratio for broadleaves instead of the
nDSM blob, and the Map reviewer checks a sample against the orthophoto (summer).

**DSM reader.** `AtDgm` gets a DSM twin (same reader, own URL and own date constant). The build stops if DSM and DTM
grid, size or release differ, as it already stops on an unexpected compression. Only the 512-blocks that building
footprints and the 150 m strip touch are read. Expected cold build time and cache size are measured on the first run
and written here (reviewer estimate: 20–40 min, ~0.5 GB in `tools/.cache`).

**Buildings** (ways and the 66 multipolygon relations, on their outer ring). Stored in a sidecar index-aligned with
`osm.buildings`: eaves and ridge as uint16 relative to `terrain.min`/`max` like `heights.bin` (~30–60 KB), fetched
with `heights.bin` before the first frame. The tuple slot `b[5]` keeps the OSM or guessed height (the hut branch tests
`b[5] <= 3`, `storeysHeight` tests 5.6); the flat/pitched result goes into the roof slot `b[6]`, and where it comes
from the DSM it overrides `pitched()`'s size rule (`d <= 20 && w <= 60`), so wide pitched halls and naves keep their
roof. It does not override `roof:shape` (Phase 2): a human tag wins. The build asserts ridge ≤ `terrain.max`. All on the **absolute DSM** (not
per-pixel nDSM, which would add the hillside's drop across the footprint to the roof).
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
- Rendered roof height is capped at ridge − the rendered wall top (hi + rounded h), so the peak meets the real ridge
  and L-shaped footprints in a large bounding box don't get oversized roofs.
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

**Trees within 150 m of the road.**
- Rejection first, on the **unfiltered 1 m nDSM**: a candidate's blob above 3 m must cover at least 12 m² and have
  height / √area under 4 (posts and pylons are tall and thin). Masked out: building footprints grown by 2 m, the road
  corridor, bridges, the aqueduct, walls, and OSM `power=pole|tower|line` and masts (grown by 2 m).
- Then maxima: nDSM resampled to 2 m with a 3×3 max filter, local maxima above 5 m, minimum spacing 4 m. Crown radius
  from the blob around each maximum, capped at 7 m; height capped at 28 m.
- **Own instance set, own seed** (rule 4), with its own trunk mesh scaled separately from the crown. Foliage cards
  are scaled at most 1.6× on both axes; a taller tree gets a longer trunk and, above 18 m, two stacked crowns, so
  leaf cards are never stretched.
- **How replacing works**: `pines.ts` places OSM, garden and scatter trees, drawing every `rnd()` as today.
  `build()` returns `{ fol, spots, sets, kind }` (the `seasons.build(..., trees)` caller is updated). Replaced trees
  are **hidden** (zero-scale matrix), never removed from `spots`: the scatter loop runs to a tree count, so leaving
  spots out would take more draws and reshuffle the forest. Choices in the swap (fade, thin) use a hash of the spot's
  position, not `rnd()`.
- **No pop-in.** The sidecar is cut into route sections of 500 m, each with its bounding box (trees reach 170 m
  from the road). All distances below are straight-line from the camera to the box, never distance along the route
  (the route passes itself within 300 m at km 18.0/18.74 and across the start/finish).
  - **At the start**: every section whose box is within 600 m of the rider's own starting position (km 0, or
    `joinStart` with its correction for a joined rider) is swapped before the ride starts: before the first frame
    if its matrices fit the P1 share, otherwise after it while the loading overlay still holds; the overlay then
    waits for it (that wait is measured and logged, cap 300 ms). The tree count and ms of this window are measured,
    not assumed (estimate: ~5 000 trees in closed beech forest).
  - **During the ride**: a section commits only when its box is outside the camera frustum (with a 10 % margin; the
    rider can turn the view) or more than 2 km away. Haze at golden hour hides almost nothing at 600 m, so distance
    alone is not enough. Sections are prepared nearest-ahead first.
  - **Fallback**: a section that cannot commit for 20 s while within 2 km (a long straight with it in view)
    cross-fades tree by tree: replaced trees shrink and DSM trees grow over 1 s, in ≤ 8 ms chunks.
  - **Atomic commit**: matrices are computed in earlier ≤ 8 ms chunks; the commit frame only copies a section's
    contiguous range, hides the replaced trees and uploads (one merged min–max `addUpdateRange` per set and
    `needsUpdate` once, on both foliage and trunk meshes).
  - The DSM sets are allocated at full capacity, laid out by section, every instance starting at zero scale, and are
    always added to the scene (`pines.ts` skips meshes with `count === 0`). Two DSM sets, with and without shadows
    (≤ 150 m and 150–170 m), as `kind` splits today.
  - The `shots` spec uses a test hook that forces all commits before it moves the camera.
- DSM trees inside a house's footprint as `houseFit` moved it (up to 3.5 m, past the build's 2 m mask) are skipped in
  the client (`inHouse`).
- **No doubles**: inside 150 m, an OSM `natural=tree` within max(3 m, the DSM crown radius) of a DSM tree is hidden
  (the DSM tree takes its place); synthetic garden trees are hidden inside 130 m and faded back in over 130–170 m
  with the DSM fade, so the 150–170 m band is never doubled; scattered wood trees within the same radius of a DSM
  tree are hidden.
- **No seam**: DSM trees are extracted out to 170 m. In closed forest a maximum is one crown, so the scattered wood
  fill stays between the real trees; inside 130 m scatter is thinned evenly (by spot hash) to keep the wood bitmap's
  total density, and from 130 to 170 m DSM trees fade out while scatter fades back to 100 %, so density is
  continuous across 150 m. "Fade" here means thinning by spot hash (`folMat` uses alphaTest and has no per-instance
  opacity).
- DSM trees cast shadows within 150 m like today's near trees.
- Cap: DSM trees + visible scatter no more than today's count + 30 % (Phase 0 count). If it binds, DSM trees farthest
  from the road go first, never by array truncation.
- Format: uint16 x/z at 0.2 m from the course box's x0/z0 (up to 13 107 m; the box is 10 940 × 8 740 m), uint8
  height and uint8 radius at 0.2 m: 6 bytes a tree, sorted by route section. Start sections before the first frame,
  the rest after it (above). Sidecars count toward the course size limit (`LIMIT` in `build_course.py`, which today
  adds up only the JSON and `heights.bin`; updated).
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
- Trees: on 10 orthophoto windows of 100 × 100 m along the road, hand-marked crowns vs placed trees within 4 m:
  recall ≥ 70 %, precision ≥ 80 %.
- Look: no roof spikes or pancakes, no flat blocks turned pitched, no lone trees on posts or roofs, no doubled
  street trees, no stretched leaf cards, no visible seam at 150 m, forest edges not see-through, in the 13
  viewpoints.
- Start time within the P1 share; sidecar size logged; other courses byte-identical.
- Tests in `tools/test_build_course.py` for the per-edge fit (gable, eaves, unclassified, party wall, a detached
  house with an eaves overhang), flat/pitched classification, pitch clamp, local maxima, pole rejection, spacing and
  the cap; vitest for storey rounding inside `houseFit` (flat ground, eaves = ground + 6.2 m → top = hi + 6.4), for
  hiding replaced trees without changing the draw count, and for a section committing atomically; a `parseCourse`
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
  orchard = scattered fruit trees, only outside 150 m or away from DSM crowns (no doubles with Phase 1).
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
  - Roof form: 20 random buildings, form matches the orthophoto at ≥ 16 (form comes from the DSM, so the
    orthophoto is independent).
  - Roof colour: on the 20 Phase 0 photo buildings with a visible roof, the colour class matches the street photo at
    ≥ 16 (colour comes from the orthophoto, so it is checked against the photos, not against the orthophoto).
  - Look: no landuse edges staircasing or bleeding over the road, church silhouettes where the photos show them,
    `leaf_type` stands read as beech vs pine in the forest viewpoints.
  - Start time within the P2 share; tests for the leaf_type/landuse mapping and roof-colour classes.

### Phase 4: landmarks (before Phase 3)

- **Aquädukt Mödling** (way 26507162, km ≈ 28.96, ~40 m south of the road): overall length and height from OSM and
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
- Stored as a palette-index PNG used as a ground texture (decoded by the browser off the main thread, read in the
  shader with smooth filtering of the decoded colour, not of indices), cap 400 KB. Cropped to the tiles the 300 m
  strip touches, and its GPU upload happens **after the first frame** (an uncropped 2 200 × 1 750 RGBA texture is
  ~15 MB and `texImage2D` runs on the main thread); it is uploaded while the loading overlay holds and fades in
  before the ride starts; if it arrives later, its blend weight fades 0 → 1 over 3 s so field colours never snap. Fades out from 250 to 300 m. Does not repaint vine rows, road,
  kerbs or woods.
- **Done when:** on the Phase 0 reference points whose street photo shows open ground (at least 15; if fewer exist,
  the user decides whether Phase 3 ships), the ground hue class in the game matches the street photo at ≥ 85 %
  (independent of the orthophoto the colour came from); no baked midday shadows or posterised bands in the
  viewpoints; size and start time within the cap and P3 share; tests for the quantiser and the masks.

### Phase 5 (only if needed): stream after the first frame

The Phase 1 trees and the Phase 3 texture already load after the first frame (rule 5). Any other sidecar whose
phase is over its share is awaited after the first frame the same way, nearest data first.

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
