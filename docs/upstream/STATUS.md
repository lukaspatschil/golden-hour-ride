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
| 15 | Atlantic Coast course | done (route, headland, sea, wet road, storm sky, lighthouses, lightning, sound hooks; see OPEN_ISSUES) | 7f020b7 |

## Run of 2026-12-26 (report 2026-12-25, plus plan 22)

On 2026-12-26 the owner asked to adopt everything in the 2026-12-25 report ("setze alles um"). Plan 22 (2026-12-21) came along because 29 builds on it. Plans 16–21 are still open.

| # | Plan | Status | Commit |
|---|---|---|---|
| 23 | Gaps in words | done | c41850a |
| 24 | Buttons fade while riding | done (plus a review fix: the cog is hidden on a stream, riding keys don't wake the buttons) | 30701fe, f967b15 |
| 25 | Phone remote: pair once | done; a real phone reconnecting the next day is unverified | 22b4b77, b1ca98c |
| 22 | Group list | done | dbda9cd |
| 29 | Height strip in the group list | done | a6ddf7e, c629b2a |
| 26 | World sandbox and Your worlds | done; worlds don't load on `npm run dev` in a real Chrome (local network access), see OPEN_ISSUES | c13b16c, a27d23a |
| 27 | Highland journey and map | done; rides stay local, textures 7.3 MB | 8cf6f57, 64195ab |
| 28 | Downhill challenge and tilt steering | done; tilt on a real phone is unverified, and the relay needs a redeploy for `steer:` | 89eb0d8, 98cbe74 |
