# Golden Hour Ride

A proof-of-concept indoor cycling ride that runs in the browser (Three.js, Vite, TypeScript).

## What's in it

- Two courses: an invented mountain valley, and a real 11.9 km Leckhampton loop built from Environment Agency lidar, dressed as the 19th-century hill (sheep, hay stooks, quarry smoke).
- Four looks: Golden, Overcast, Rain and Mist. Buttons at the top, keys 1–4, or by voice.
- Skip forward and back 250 m with the arrow keys.
- Hide everything on screen for a clean view: the Hide info button, the H key, or say "hide". Press H, click, or say "show" to bring it back.
- Power from − and + in Settings (a slider on a touch screen, or the ↑ ↓ keys), or from a Bluetooth trainer (Chrome or Edge). If the trainer supports resistance control (FTMS), the ride also sends it the road gradient, so climbs feel harder; the button shows "Trainer: power and gradient" or "Trainer: power only". The trainer feels half the road gradient by default; the − and + buttons beside the trainer button change that in steps of 10 %, from off to the full gradient, and the choice is kept in the browser (`?hills=` sets it for one visit). With voice on, say "easier" or "harder" to move it by 20 %, "flat" for off, or "full" for all of it. The last trainer is remembered: the button reads "Reconnect trainer" and rejoins it without the browser's device list where Chrome allows that, and a dropped connection is retried automatically.
- Descents count half in the speed model and the rider brakes above 54 km/h, so downhill speed stays sensible.
- Christmas sounds on the Christmas ride, all made in the browser: snow crunching under the tyres, a sleigh going by now and then (its bells shake faster the faster you ride), a church far down the valley ringing rounds, and a crackling fire and a music box playing Silent Night as you pass each chalet.
- Sound settings: World turns the wind, tyres, rain and any recorded world sounds up, down or off; Music plays a looping piece once one is added (`docs/audio.md`), also by voice: "music on", "music off".
- On the Christmas ride, three girls build a snowman by lantern light in the meadow below a chalet, Father Christmas crosses the sky far off every few minutes with faint sleigh bells, and one star stands over the mountains ahead of where the ride begins.
- Race your ghost: ride a course for five minutes or more and stop, and your fastest ride there is kept in the browser. Turn on Ghost in Settings (or say "ghost") and a see-through rider rides it again beside you.
- Hold and drag on the picture (or a finger on a touch screen) to look around; the bike keeps facing the road and the view eases back when you let go. The phone has Look left, Look right and a look pad.
- Use your phone as a gear shifter: open Connect bike, choose Pair phone and scan the code. Tap Weather or Pacer on the phone for their choices. This needs the small relay in `remote/`: run `npm run remote` next to `npm run dev`; in production it runs beside the site (`deploy/`).

## Run it locally

Needs Node 22 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:8791/. `npm run verify` runs every check: types, lint, unit tests, the build and the end-to-end tests. To publish, see `deploy/README.md`.

## Layout

- `index.html` – the page: the HUD, menu and panels.
- `src/` – the ride. `main.ts` is only the start-up order; `state.ts` is the ride state, published as `window.ride` (its hooks are documented there). Pure logic with unit tests: `core/` (physics, pacer, ghost rules, gaps), `course/route.ts`, `devices/parse/` and `devices/connection.ts`, `export/tcx.ts`, `diag/`. The rest: `scene/` (the 3D world), `ui/`, `devices/` (trainer, controller), `storage/`, `audio/`, `voice/`, and the styles (`styles/tokens.css`, `styles/app.css`).
- `public/` – served as is: textures, course data (`courses/legacy/`), the phone page and the shifter's laptop script.
- `e2e/` – end-to-end tests (Playwright).
- `tools/` – scripts that build the course data. `python3 tools/build_course.py wienerwald` builds a course from a GPX (`tools/courses/<id>.json`), standard-library Python only; GDAL is not needed. Downloads are cached in `tools/.cache/`. `python3 -m unittest discover tools` tests it. `tools/vine_rows.py <id>` then measures which way the vine rows run in each vineyard cell from basemap.at orthophotos (needs Pillow and numpy), and `tools/horizon.py <id>` adds the far country round the grid (BEV heights, orthophoto colours).
- `remote/` – the phone gear shifter's relay, a small Node server. See `remote/README.md`.
- `deploy/` – hosting on one Hetzner VPS: Caddy, the relay and self-hosted Supabase. Step by step in `deploy/README.md`.
- `DESIGN.md` – how the UI looks. Binding for every change.

## Credits

- Textures: Poly Haven (CC0).
- Terrain, Leckhampton: Environment Agency LiDAR Composite DTM, Open Government Licence v3.0.
- Terrain, Wienerwald: Datenquelle BEV – Bundesamt für Eich- und Vermessungswesen, ALS DTM 1 m, CC BY 4.0.
- Roads, woodland and field boundaries: © OpenStreetMap contributors, ODbL.
- 3D engine: Three.js (MIT).
- The Four Seasons lane (route, ground, lake, weathers): ported from Jamie Marsland's golden-hour-ride (upstream 4ca39d8), MIT.
- The Atlantic Coast (headland, sea, wet road, storm sky, lighthouses, lightning): ported from the same, MIT.
- Your worlds (the world sandbox, `public/world-kit/KIT.md`, `public/world-kit/starter/world.js` and the world kit page): ported from the same (upstream 9b0d800, d1dbf6a, 3d009f1), MIT. three.js add-ons for worlds are served from our own `/vendor/three/` (copied from `node_modules/three` at build).
- The Highland journey (`public/journeys/highlands/world.js`, the journey bar and map): ported from the same (upstream d1dbf6a, 3d009f1), MIT. Its textures in `public/worlds/shared-textures/` are Poly Haven's (CC0), see `CREDITS.txt` there.
- The downhill challenge (`public/challenges/downhill/world.js`, its steering, bar and card, and tilt steering from the phone): ported from the same (upstream 8d79c44, 5c49bcf), MIT, with the same textures.

## Licence

The code is released under the MIT licence: see `LICENSE`. Use it, change it, build your own ride.

The MIT licence covers the code only. The course data in `public/courses/legacy/leckhampton.js` and `public/courses/legacy/leckhampton_osm.js` is derived from the sources credited above and stays under their terms: the Open Government Licence v3.0 (Leckhampton) and CC BY 4.0 (Wienerwald, `public/courses/wienerwald/`) for the terrain and the ODbL for the OpenStreetMap data. If you share or adapt that data, keep those credits.
