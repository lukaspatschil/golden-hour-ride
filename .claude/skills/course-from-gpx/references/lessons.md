# What went wrong on the Wienerwald, and what fixed it

Each entry cost a NOT OK round. The full story of each is in `docs/OPEN_ISSUES.md`, "Realism plan" section.

## Data

- **Orthophoto colour is not ground colour.** Aerial photos are hazy and cool. Taken directly, fields read teal; with
  a per-channel balance they read lavender or brown. What worked: classify each cell (green, straw or stubble, bare
  earth by green − red) and let the game paint its own golden-hour colour for that class (`tools/ground.py`,
  `src/scene/landuse.ts`). Same for roofs: a few calibrated classes (`tools/roof_colour.py`), not the raw median.
- **Mask before you classify.** Midday shadow (dark, or blue-cast) and wood or vine pixels bleed into fields as
  teal patches. Mask shade (`lum < 55`, or `b > g` with `lum < 70`), add woods and vines to the masked set, and fill
  from neighbours before classifying. Pin a real shade colour in a test.
- **Find out the DSM flight season first.** Leaf-on and leaf-off give very different crowns. Wienerwald was leaf-on
  (closed beech canopy 99 % above 10 m), so crowns came straight from the nDSM.
- **Roof heights from the absolute DSM**, per-edge line fits, never a shrunk-footprint percentile (metres too high)
  or per-pixel nDSM (it adds the hillside's drop). Store absolute eaves and ridge, and let the client fit storeys on
  its own ground.
- **Street photos are seasonal.** Count only photos whose season matches the orthophoto's against a colour target
  (the user's ruling); log the others as seasonal, not as misses.
- Overpass answers "at capacity" under load. Cache every query under its own key and retry; don't treat it as a ban.

## Rendering

- **Shader constants from TS: use `toFixed(4)`, not `toFixed(1)`.** The coast's 6.667 m cell written as 6.7 shifted
  the grass grid about 10 m, and grass grew on the road.
- **Terrain triangles can rise over the tarmac.** A 20 m triangle whose corners stand up a slope lifts its middle
  above the road (up to 1 m in road cuts). `terrain.ts` lowers the corners until the mesh is under the road at five
  points across the lane. Scan every new course for it (0 spots expected).
- **Two scatter layers leave a gap unless their ranges overlap.** Verge tufts ended at 3.55–16 m and meadow tufts
  started at 12.5–16.5 m, interpolated over 20 m triangles, so bare stripes ran along the road. The meadow now starts
  at 5–9 m by the signed road distance. A guard throws if cells are too large for it; leave a margin that fits
  every course's cell size (+2 m threw on Wienerwald's 20 m cells).
- **Texture uploads with odd widths**: set `unpackAlignment = 1` on single-byte DataTextures (a 547-wide landuse grid).
- **Instanced landmark meshes**: pick texture axes per pixel, not per vertex (round towers smeared). On closed
  outlines fit a whole number of wave periods into the perimeter (a ruin's top jumped 8 m at the closing corner).
- **Tall trees**: never stretch leaf cards beyond 1.6×. Two stacked crowns above 18 m, offset and turned, or they
  read as a snowman.

## Process

- **Replacing a guess still draws its `rnd()`**, and replaced instances get a zero-scale matrix rather than leaving
  the list. Otherwise the whole layout reshuffles and the pixel diff of the course is meaningless.
- **Nothing streams in after the first frame.** When data doesn't fit the start-time share, the strip narrows or the
  texel grows. Holding the loading overlay longer doesn't help, because the gate's clock stops when it fades.
- **Never push without a green gate, even for a one-line guard.** The guard that threw on Wienerwald went out
  ungated and was broken on main for three minutes.
- **Remove debug lines before the commit**, then rerun the gate.
- **The gate's timing tests fail under host load** (sensors, first-frame), and the gate fails when reviewers hold
  port 8792. Wait for load and the port, then rerun. A red run is not a pass, and neither is "probably load".
- **Review shots go to `tools/.cache/`**, because e2e runs clear `test-results/`.
- **The user decides target readings.** When a reviewer and the plan disagree on what a threshold counts (e.g. "16 of
  20 roofs" when only 7 roofs are visible in the photos), ask the user. Don't pick the reading that passes.
