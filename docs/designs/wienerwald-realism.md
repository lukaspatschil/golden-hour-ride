# Wienerwald: closer to the real place

Status: draft, waiting for the three reviewers' OK (2026-12-14).

## Goal

A rider who knows the route around Mödling recognises it: houses at the right height and roof, trees where trees
stand, fields in their real colour, the landmarks one sees from the road. Measured against street photos, not by
feel. Every other course renders exactly as before.

## What we have today (measured)

| Layer | Source | Used for |
|---|---|---|
| Route | GPX, OSM | road, 30.4 km |
| Ground heights | BEV ALS DTM 1 m (CC BY 4.0), range reads from BEV's COGs (`tools/build_course.py`, `AtDgm`) | terrain, 20 m cells |
| Buildings | OSM, 7 507 in the course box | boxes from the footprint; height from `building:levels` (783 of 16 341 have it), else guessed |
| Trees | OSM `natural=tree` (1 057) + wood polygons as a 20 m bitmap | single trees; the woods are scattered at random inside the bitmap |
| Walls, hedges | OSM `barrier` (186 walls, 31 retaining walls, 58 hedges) | already drawn as lines |
| Vine rows | basemap.at orthophoto (`tools/vine_rows.py`) | row direction per parcel |
| Far ground | DTM + basemap.at orthophoto (`tools/horizon.py`) | horizon |

What OSM offers here and we don't read: `roof:shape` on 359 buildings (2 %), colours on 15 (nothing),
`leaf_type` on 535 wood polygons (466 broadleaved, 42 needle, 27 mixed), 39 places of worship, 18 wayside shrines,
7 castles, 8 towers, the aqueduct (way 26507162). `landuse` other than forest/vineyard is not fetched at all.

What is not used at all: the BEV ALS **DSM** 1 m (surface incl. roofs and crowns), same server, same tile grid,
same COG format, CC BY 4.0 (`data.bev.gv.at/download/ALS/DSM/<date>/...`). Surface minus ground = the real height of
every roof and crown.

Budget: Wienerwald's first frame is 1 600–1 750 ms against the gate's 1 760 ms. course.json is 1.4 MB,
heights.bin 468 KB. There is almost no headroom: every phase pays for what it adds, or moves work into the build.

## Rules for every phase

1. **Build, don't ship work.** Everything that can be computed in `tools/build_course.py` is computed there and
   stored compactly in the course files. The client does no new per-cell scans at start.
2. **Wienerwald only.** New data sits in new course-file fields; a course without them renders as today. No new
   shared `rnd()` draws.
3. **Gate green before every push** (vitest, Playwright gate incl. first-frame budget). If a phase cannot fit the
   budget, it either streams its data after the first frame or is cut back. The budget is not raised to make room.
4. **Credits** for each new source in `credit` and on the course's credit line before it ships.
5. **Commit and push each step** to `main`; decisions and leftovers into `docs/OPEN_ISSUES.md`.

## Review: three reviewers, each must say OK

Every phase ends with the same review. A phase is done only when **all three** answer **OK**.

| Reviewer | Model | Looks at | Gets |
|---|---|---|---|
| Look | antigravity · gemini-4-neon, thought level high | does it look right and better, any new ugliness | before/after shots, reference photo pairs |
| Map fidelity | claudeAgent · claude-opus-5-5, effort medium | does it match the real place: positions, heights, roofs, land use, landmarks | shots, reference pairs, the course data, OSM / orthophoto / DSM |
| Code and cost | claudeAgent · claude-opus-5-5, effort medium | correctness, tests, other courses untouched, start time, file size, licences | the diff, gate output, sizes, timings |

Each reviewer answers **OK** or **NOT OK**, with blocking findings (must fix) apart from the rest (logged in
OPEN_ISSUES). After a NOT OK: fix, gate, push, and send a fresh review to all three (a fix for one may break what
another passed). If a phase has no OK from all three after four rounds, I stop and ask the user. This plan itself
passes the same three reviewers before Phase 0 starts.

## Phases

### Phase 0: the yardstick (reference photos)

- `tools/ref_photos.py`: every 500 m along the route (≈ 61 points), the nearest street photo within 15 m whose
  heading is within 30° of the riding direction, from Panoramax first, Mapillary second. Stores id, licence, heading.
  The photos stay in `tools/.cache` and are never committed or shipped (CC BY-SA); the repo keeps only the id list.
- A committed shot spec (successor of the uncommitted `zz-shots.spec.ts`) that renders the same points at the same
  heading, and a local HTML sheet: photo left, game right, km and links.
- Baseline: the Map-fidelity reviewer scores each pair 0–3 (0 = unrecognisable, 3 = clearly the place). Every later
  phase reports the same score next to the Look score.
- Done when: sheet builds from a clean cache, licence per photo shown, baseline score logged. Points without a photo
  are listed, not filled.

### Phase 1: real heights from the surface model

- `AtDgm` gets a DSM twin (same reader, other URL). Build computes nDSM = DSM − DTM at 1 m.
- **Buildings:** per footprint the 50th and 95th percentile of nDSM inside it give eaves and ridge height. That
  replaces the guessed height and gives the roof pitch; flat vs pitched from the spread. OSM `building:levels`
  stays as a cross-check, not the source.
- **Trees near the road (≤ 150 m):** local maxima of nDSM outside buildings and above 4 m become trees with their
  real height and crown radius. They replace the random scatter there; further out the bitmap scatter stays.
- Size budget: the new fields add at most +300 KB to course.json (quantised integers). If more, they go into a
  binary file next to heights.bin.
- Done when: building heights within ±1.5 m of the DSM on a 30-building sample, trees visibly where the orthophoto
  shows crowns at 10 checked spots, start time inside the budget, other courses byte-identical.

### Phase 2: what OSM already knows

- Woods take `leaf_type`: broadleaved → beech, needle → pine, mixed → today's mix.
- Fetch `landuse` (meadow, farmland, grass, orchard, residential, allotments) into a second 20 m bitmap;
  ground and grass use it (farmland = crop colour, residential = lawn, orchard = scattered fruit trees).
- `roof:shape` where tagged (2 %); everywhere else the Phase 1 DSM decides flat or pitched.
- Small things from OSM: wayside shrines and crosses (18 + 4) as one shared model each, places of worship get a
  tower where the DSM shows one.
- Roof and wall colour: OSM has almost none, so roof colour is sampled from the orthophoto at the footprint
  centre (red tile / grey / dark) into three to four classes.
- Done when: all three OK; a checked list of 20 buildings where roof form and colour match the orthophoto.

### Phase 3: real ground colour near the road

- From the basemap.at orthophoto, one colour per 5 m cell within 300 m of the road, quantised to a small palette,
  stored in the course data, used as tint for ground and grass. Fields, stubble, tracks and lawns get their real
  colour, but in the same golden-hour light.
- Must not repaint the vine rows, road, kerbs or woods; those keep their own look.
- Done when: the reference pairs show field patterns in the right place and no daylight-photo colour cast at sunset.

### Phase 4: landmarks

- **Aquädukt Mödling** (OSM way 26507162, km ≈ 28.96, ~40 m south of the road): span, height and arch count from
  the DSM and photos, a dedicated mesh with stone texture, Wienerwald only.
- Then only what can be seen from the road: a visibility check (DSM line of sight from the route) over the OSM
  castles, towers, churches and viewpoints; the list goes to the user before more are built.
- Done when: the aqueduct is recognisable in a photo pair, the list of further landmarks is agreed.

### Phase 5 (only if needed): stream after the first frame

If Phases 1–3 do not fit the start budget even when built compactly, their data loads after the first frame, nearest
first. Not started unless a phase needs it.

## Open decisions (for the user)

- Order: I propose 0 → 1 → 2 → 4 (aqueduct) → 3. Phase 3 is the riskiest for the look (photo colours at sunset).
- Phase 4: which landmarks beyond the aqueduct, after the visibility list.
- Phase 0: if a stretch has no usable street photos, the reviewers judge it against the orthophoto only.

## Not in this plan

Facade textures from photos, real house numbers and shop signs, traffic, people, interiors, other courses.
