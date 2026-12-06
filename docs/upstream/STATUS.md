# Upstream plans: status

Plans live on branch `upstream-watch` under `docs/upstream/2026-12-05/`. On 2026-12-06 the owner asked to adopt all 15. Order follows that README.

Standing decisions for this run:
- Phone parts (02, 06, 11) are in scope: the relay now runs as plain Node (`remote/server/`).
- No upstream mp3s or other upstream binaries are committed. Missing audio stays silent, without 404s or console errors. See `docs/OPEN_ISSUES.md`.
- Best laps (01) stay in localStorage, like ghosts.

| # | Plan | Status | Commit |
|---|---|---|---|
| 04 | Hide idle pointer | done | 9f06711 |
| 05 | Cockpit mount and hoods | done | e0c121e |
| 02 | Restart ride | done | b284224 |
| 03 | Voice gear changes | done | 44c78a4 |
| 07 | Loading screen | done | f9b64b7 |
| 06 | Look around | done | b25e667 |
| 01 | Lap times and target | done | 849afc8 |
| 08 | Ride numbers bottom left | done (A and B) | d0f8527 |
| 09 | Streaming view | done | ed0d932 |
| 11 | Devices survive course change | done | 3c27cba |
| 13 | Christmas extras | done | d4e55cd |
| 12 | World sounds and music | done (no recordings, see OPEN_ISSUES) | e98e417 |
| 10 | Settings panel | done | f169a19 |
| 14 | Four Seasons course | done (lane, lake, trees, weather; fields and lying snow not ported, see OPEN_ISSUES) | 0c55a32 |
| 15 | Atlantic Coast course | done (route, headland, sea, wet road, storm sky, lighthouses, lightning, sound hooks; see OPEN_ISSUES) | see git log |
