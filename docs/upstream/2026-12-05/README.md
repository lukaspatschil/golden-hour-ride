# Upstream check, 5 December 2026

Upstream: `jamiemarsland/golden-hour-ride`, commits `c31972d..4ca39d8` (90 commits, 28 Nov – 2 Dec 2026). Plans were written against `origin/main` at `a2b68ba` (M5 done); see "Base moved" below.

Upstream is still one `index.html` with inline JS, so no patch applies directly. Each plan maps the feature onto our `src/` modules and quotes the upstream code at `4ca39d8`.

Effort: S = under a day, M = a few days, L = a week or more. Milestones refer to `docs/designs/group-riding.md`.

| # | Feature | Upstream commits | What it does | Effort | Value for us | Roadmap conflicts | Recommendation |
|---|---|---|---|---|---|---|---|
| [01](01-lap-times-and-target.md) | Lap times, lap target, lap post | ba28f2a 798e378 0c31fc1 07ff924 5700bd4 | Times each lap and keeps the best lap per course. A lap target (Easy, Steady, Strong or My best) shows the gap at each quarter and at the bottom right. A marker with gold bands and a bell marks the line. | M | High: a training goal on every ride | M7: do best laps move to the server like ghosts? (open question). Stays out of `core/opponents.ts`. | adopt |
| [02](02-restart-ride.md) | Restart ride | 867b45e (phone: 13bb947) | A button in settings, or the voice command "restart", takes you back to the start with the numbers at zero. | S | Medium | Phone part needs the relay | adopt |
| [03](03-voice-gear-changes.md) | Faster voice gear changes | d6ea563 | Gear words are matched more loosely and acted on faster. Without a trainer, "up" and "down" change power instead. | S | Medium | None. `remote-hooks.spec.ts` needs the fake trainer. | adopt |
| [04](04-hide-idle-pointer.md) | Hide idle pointer | 87c7b2c | Hides the mouse pointer after 3 s of stillness while riding. | S | Small, free | None | adopt |
| [05](05-cockpit-mount-and-hoods.md) | Cockpit: out-front mount, low hoods | adc80ad f24bfbe | Adds a mount from the bike computer to the bar and makes the brake hoods shorter and lower. | S | Small, looks better | None | adopt |
| [06](06-look-around.md) | Look around | 165b7a3 (phone: 2ffdaf6 1ff1ecc) | Drag on the picture to turn your head while the bike keeps facing the road; the view eases back when you let go. | M | Medium | Phone look pad needs the relay | adopt |
| [07](07-loading-screen.md) | Loading screen | 401c35b 64158db 3be2c23 490e865 | A riding quote each visit, a progress hairline, the course name in the loading line, and the ride fading in behind. | S | Medium: better first impression | M7 title screen comes after the loading screen; e2e must skip the quote hold | adopt |
| [08](08-ride-numbers-bottom-left.md) | Ride numbers bottom left | fd33919 3a13950 67036b8 9fac027 | The numbers at the bottom left show average watts and ride time. The row stays clear of the handlebars. | S (A) / M (B) | Medium | The M6b minimap now sits right above the HUD (`#minimap`, `bottom: 96px`), and M6a added the bpm and rpm tiles. Part B (wrapping upward, shrinking) must move the minimap with the row. Take part A now. | maybe |
| [09](09-streaming-view.md) | Streaming view | b612d8c | `?stream` puts the numbers in one strip, leaves the bottom right clear for a camera and hides the buttons. | S–M | Low to medium | Add `stream` to `shouldShowTitle` (M7). Its idle fade builds on 04 (hidden pointer). Hide `#minimap` in the strip. | maybe |
| [10](10-settings-panel.md) | Settings as one panel | 858b7f2 f960a0b | Settings become one row per setting, showing only the usable ones with the rest folded away. Power gets + and −, and voice gets a switch. | M | Medium | Touches the IDs that `remote-laptop.js` and e2e use. Overlaps with 01, 12 and M7 (profile). | maybe |
| [11](11-devices-survive-course-change.md) | Devices survive a course change | caa9493 | After a course change, the trainer reconnects on its own as the new page loads. On upstream, the phone also keeps its pairing. | S | Medium; we already have "Reconnect trainer", and this only adds the automatic rejoin after the page changes | The phone part needs the relay. The heart-rate strap (M6a) should rejoin the same way. | maybe |
| [12](12-world-sounds-and-music.md) | World sounds and music | 722d006 ff80d91 49ed71b 5ccb162 3432f80 | Adds recorded birds, a stream, cowbells, a church, sheep and a skylark at fixed places, plus looping music, with World and Music sliders and voice "music on/off". | M | Medium to high | None. Blocked on the licence of the ElevenLabs mp3s (~6 MB). | maybe |
| [13](13-christmas-extras.md) | Christmas extras | 36a47bd 5abf1c7 efd3c3b 7ef9c00 6dc19b2 (6c804ea) | On the Christmas ride: girls building a snowman, Father Christmas crossing the sky with bells, and a star over the mountains. | M | Seasonal, high in December | M7: the star's direction depends on the start view | maybe |
| [14](14-four-seasons-route.md) | The Four Seasons (new course) | e4f9b3a 18fd2c9 | Adds a 5.2 km lane where each lap moves on one season: foliage, weather and sound follow the year. | L | High: a third course | Needs course.json and the registry (`?course=seasons`), plus a Z1 URL. Needs a sound player (or 12 first). | maybe |
| [15](15-atlantic-coast-route.md) | Atlantic Coast (new course) | 1fccf1a … 844d6b8 (27 commits) + groundwork from a8c6edd | Adds a clifftop loop at dusk in a storm: a mirror sea, a wet road with reflections, lighthouses, lightning and recorded surf. | L | High, but heavy | Needs course.json (`?course=coast`). Two extra render passes cost speed on weak GPUs. | maybe |
| – | Phone remote extras | c34c131 b983713 13bb947 284b743 2ffdaf6 1ff1ecc | The phone gets a sound sheet, a ride summary with lap times, the ride file, restart, look buttons and a pad, and keeps the screen on. | M | Only once the relay runs | The relay is unhosted (Hetzner open) | skip (for now) |
| – | Send to Strava | 563e066 | Uploads the ride from the summary. The relay's Spacefast server swaps the sign-in code for a key. | M | – | Direct conflict with M9 (Supabase Edge Function); `deploy.sh` is gone | skip |
| – | New-course card | 85e80a0 31984c6 eea7be1 | Shows a card once when a new course arrives (Four Seasons, Christmas in December). | S | Low | The M7 title screen will show the course choice | skip |
| – | Night Shift (container port) | 3394026 a8c6edd eea7be1 | An experimental night port in a storm. Upstream has put it away. Plan 15 reuses its wet road. | L | Low | – | skip |
| – | Present Run (game) | 6bae94f 049e307 5173d90 119c677 4ca39d8 | A Christmas game: fly over the roofs, throw presents down chimneys and catch stars. | L | Low, seasonal | Pulls the ride loop into game modes | skip |
| – | Trailer and shorts | ed0c42f 9074a65 6d94891 e928bb9 04952b4 19bd1da c30d687 6e2dd54 aaf8591 aeab756 6c804ea d8a48ee | Marketing videos (`video/`). They are not part of the app. | – | None | – | skip |

All 90 commits are listed above. The remaining Atlantic Coast commits (f5e808d c586474 e25fe4e 9189d3f 9f67ee5 380d116 1645c42 0fcc3df 15b63a0 d29a9b9 c03d354 df9992a 8daeb85 0673f58 b36e57b 358c418 f741e07 298160f bfef99c 0708cbe 31984c6 a0a6e0d 549bd27 5c03262 1efcd16) are in plan 15.

## Base moved

While this report was written, `origin/main` moved from `a2b68ba` to `b2345ec`. Four commits landed:

- M6a: heart-rate strap (`src/devices/heart-rate.ts`), cadence, bpm and rpm tiles in the HUD, and HR and cadence in the TCX file.
- M6b: the minimap (`src/ui/minimap.ts`, `minimap-math.ts`, `#minimap` at the bottom left above the HUD).
- `src/core/opponents.ts` now exists.

Line numbers in the plans refer to `a2b68ba`. Plans that cite files changed since then are 01, 02, 04–15. The changed files are `main.ts`, `state.ts`, `hud.ts`, `trainer.ts`, `prefs.ts`, `app.css` and `index.html`. Before you implement a plan, re-read those files on the current `main`. The approach in each plan still holds. Plans 08, 09 and 11 have notes on the new minimap and heart-rate strap.

## Order and dependencies

- **Quick wins:** 04, 05, 02 and 03.
- **Next:** 07 and 06, then 01. 01 and 08 share `clockTime`, so whichever lands first moves it to `core/gap-text.ts`.
- **12 before 14 and 15:** both courses need an mp3 player, and 12 brings it.
- **10 after 01 and 12:** 10 changes the settings those two add to.
- **Licence:** the mp3s (12, 14, 15) need the upstream author's permission, or new takes from our own ElevenLabs account, before we commit them.
