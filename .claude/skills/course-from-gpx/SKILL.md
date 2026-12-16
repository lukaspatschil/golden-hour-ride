---
name: course-from-gpx
description: Build a new ride course for golden-hour-ride from a GPX track, as detailed and true to the real place as the open data allows (real terrain, buildings with real heights and roof colours, real trees, landuse, ground colour, landmarks), checked phase by phase by three independent reviewers (Map fidelity, Look, Code and cost) who must all say OK. Use this whenever the user hands over a .gpx file or a route and wants it as a course or Strecke ("mach daraus eine Strecke", "neue Strecke aus dieser GPX", "add this ride as a course"), or wants an existing real course made more realistic the way the Wienerwald was.
---

# A course from a GPX, as real as the data allows

The Wienerwald course (`public/courses/wienerwald/`) was built this way over many review rounds. This skill is that
run, written down so the next course starts where it ended. The plan it followed, with every acceptance number and
why it is there, is `docs/designs/wienerwald-realism.md`; the decisions and the mistakes are in `docs/OPEN_ISSUES.md`
("Realism plan" section). Read both before you plan; this file tells you the order and what to watch for.

The goal is not "looks nice". A rider who knows the road recognises it: houses at the right height and roof colour,
trees where trees stand, fields in their real colour, the landmarks seen from the road. That is measured against
references the build did not use (street photos, OSM tags, published heights), never against its own input.

## 0. Before anything: talk to the user

Ask, in one AskUserQuestion round, only what you cannot find out:
- **Course id and display name**, which side of the road one rides on, the region text.
- **Region data.** Each course names its sources in `tools/courses/<id>.json`: `heights` (a key of `HEIGHTS` in
  `tools/build_course.py`: DTM and DSM, read through `bc.dem(cfg, product)` by every tool) and `ortho` (a key of
  `ORTHO` in `tools/vine_rows.py`: a Web Mercator tile URL, its cache folder and credit). Only Austria exists today
  (`at-dgm`: BEV ALS 1 m; `basemap-at`). Elsewhere, find the country's open 1 m DTM/DSM and orthophoto first (e.g.
  England: Environment Agency LiDAR, see `tools/build_leckhampton.py`), and tell the user what exists and its
  licence. A new country is a new `HEIGHTS` class (the interface is in the comment above it) and a new `ORTHO`
  entry, plus the credit lines (`credit`, `far_credit`, `dsm_credit`). A phase whose data does not exist there is dropped, and the
  user hears which.
- **Review loop**: the default is three reviewers, all OK, max four rounds per phase, then ask the user. Confirm the
  reviewer model if the user has not fixed one (Wienerwald: claudeAgent claude-opus-5-5, effort medium, no Gemini).
- **Street photos**: Panoramax needs nothing; Mapillary needs a token. If the user wants Mapillary, get it with
  `request_secret` and pass it only as `MAPILLARY_TOKEN=...` in the command's environment. Never write it to a file,
  the repo, a commit or a reviewer brief.

Then write the plan as `docs/designs/<id>-realism.md`, copying the Wienerwald plan's structure and numbers, cut to
what this region's data supports. The plan itself goes through the three reviewers (it took ten rounds the first
time, mostly on start-time budget and "nothing changes during the ride").

## 1. The base build

1. GPX to `tools/sources/<id>.gpx`; config `tools/courses/<id>.json` like `tools/courses/wienerwald.json`:
   `source`, `heights`, `ortho`, `credit`, `far_credit`, `dsm_credit`, `start`, `cell` (20 m is what the start-time budget allowed
   for a 30 km loop), `margin`, `scrub`, `version: 1`. `landmarks` and `views` come later (Phases 0 and 4). The
   build ignores `side` and `scenery` there; they live in the registry (step 4).
2. Base build, now: `python3 tools/build_course.py <id>`, then `python3.11 tools/vine_rows.py <id>` (only with
   vineyards), then `python3.11 tools/horizon.py <id>`. Every tool defaults to `wienerwald` when no id is given:
   always pass the id.
3. The realism tools run later, each in its phase, never before Phase 0 has fixed the baselines. Each rewrites
   `public/courses/<id>/course.json`, so **rerunning one means rerunning every one after it**. This full order
   rebuilds the Wienerwald byte for byte from its GPX (checked 2026-12-16):

   | Step | Command | Phase |
   |---|---|---|
   | roofs from the DSM | `python3.11 tools/dsm.py <id> roofs` | 1 |
   | roof colour and shape | `python3.11 tools/roof_colour.py <id>` (needs roofs.bin fresh from `dsm.py roofs`) | 2 |
   | landuse | `python3.11 tools/landuse.py <id>` | 2 |
   | churches, shrines, sights, aqueduct | `python3.11 tools/landmarks.py <id>` | 2 / 4 |
   | real trees | `python3.11 tools/dsm.py <id> trees --w <W>` (after landmarks: it masks the aqueduct) | 1 |
   | ground colour | `python3.11 tools/ground.py <id>` | 3 |

   Landmarks are per course in `tools/courses/<id>.json` `landmarks` (format in the comment at the top of
   `tools/landmarks.py`): `sights` are the OSM ways the user picked from `python3.11 tools/sightlines.py <id>`'s
   list, with kind and style as their photos show them; `aqueduct` only where one spans the road, with its published
   arch count and span. Without the key a course gets churches and shrines only.
4. Register it in `src/course/registry.ts`: `version` equal to course.json, `side`, `region`, and the `scenery` tags
   that fit the place (`town` draws every mapped house, `forest` denser woods with conifers, `vines` vineyard rows;
   see the comment on `CourseEntry`). Add it to `e2e/smoke.spec.ts` (URL list and the first-frame budget loop) and
   `e2e/pixels.spec.ts`. Tests that pin which courses carry a sidecar (`src/scene/ground.test.ts`, `sights.test.ts`,
   `aqueduct.test.ts` check `has == ['wienerwald']`) get the new id where it now has that data.
5. Fixed look viewpoints for the reference sheet go into `tools/courses/<id>.json` `views` (name, km, yaw, pitch,
   note), chosen in Phase 0; `COURSE=<id> OUT=<dir> npx playwright test --project=shots e2e/ref-shots.spec.ts`.

Phase order after the base: **0 → 1 → 2 → 4 → 3** (yardstick, DSM heights and trees, OSM landuse and roofs,
landmarks, ground colour). Phase 3 runs only if the Phase 2 review says the fields still look wrong.

## 2. Phase 0: the yardstick, before any realism work

- `python3 tools/ref_photos.py <id>` (photo every 500 m) and `python3 tools/sample_sets.py <id>` (fixed seed: 40
  landuse points, 20 photo buildings, 10 tree windows). Fixed once, never redrawn to make a phase pass.
- Baselines: Map score 0–3 per photo pair, Look score 0–10 per viewpoint, first-frame median of 5 runs and its spread.
- Start time is the hard limit (the gate's first-frame budget). Measure it before adding anything, and free room
  first if there is none. Every later phase has a ms share; data that does not fit is cut back (narrower tree strip,
  coarser texel), **never streamed in after the first frame** (user's rule: nothing changes during the ride).

## 3. Every phase: build, measure, review

For each phase: implement → measure against the plan's numbers → gate → commit and push → review.

**Rules that held across all phases** (details and reasons in the Wienerwald plan, "Rules for every phase"):
- Compute in the build, not in the client. New bulk data goes into a binary sidecar next to `heights.bin`, named in
  course.json, optional in `CourseFile`, length-checked in `parseCourse`, tested in `format.test.ts`.
- **Other courses stay byte- and pixel-identical**: `git diff --stat public/courses/<others>` empty and the pixel diff
  (`e2e/pixels.spec.ts`, REF/OUT) zero. Real data replacing a guess still draws the guess's `rnd()`, so the rest of
  the layout does not reshuffle; new instances get their own seed.
- **Version bump on every data change**, in course.json, `tools/courses/<id>.json` and `registry.ts`, or browsers
  keep the old file. Code-only changes need none.
- A credit line for every new source before it ships.
- Every new Overpass layer is its own query with its own cache key.
- Gate (`npm run e2e`) green before every push; under heavy host load its timing tests fail, so wait for low load
  and a free port 8792 rather than pushing on a red run. Log every decision and leftover in `docs/OPEN_ISSUES.md`.
- Measure, don't eyeball: each "done when" in the plan is a number from an independent source (OSM `building:levels`,
  `height` tags, hand-marked orthophoto crowns, street photos, published landmark dimensions).

**The review** is three new `delegate_task` calls per round (role `review`, the model the user confirmed), never a
message to an old reviewer thread. How to brief them, what each gets, and how a round ends: read
`references/review.md` before the first review.

## 4. Done

The course is done when every phase the region supports has three OKs, the gate is green, the first-frame median is
within budget, and OPEN_ISSUES lists what is left. Then show the user a screenshot sheet along the route
(`COURSE=<id> SHOTS="km,..." OUT=tools/.cache/<dir> npx playwright test --project=shots e2e/zz-shots.spec.ts`; that
spec is local only: copy it from this skill's `scripts/zz-shots.spec.ts` if missing, never commit it) and the
reference sheet, and name what was measured, what was skipped and what the user still has to decide.

## Mistakes already made once (don't repeat them)

Read `references/lessons.md` before writing shader or terrain code; each entry cost a review round.
