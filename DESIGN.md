# Design

How Golden Hour Ride looks, written down so every new feature looks the same. These rules are binding.

## Rules

1. Colours come only from the CSS variables below. Never write `#…`, `rgb(…)` or `rgba(…)` in CSS, a `style="…"` attribute, or a `cssText` / `.style.` line.
2. No new value without an entry here. Add the variable to the token block and to this file in the same change.
3. New panels follow the panel recipe below.
4. Text is English and short, like the rest of the UI.

`e2e/design.spec.ts` enforces rule 1. The variables live in `src/styles/tokens.css`; the check covers `src/styles/*.css`, `index.html`, `src/**/*.ts` and `public/remote-laptop.js`. Scripts that may run on another page, like `public/remote-laptop.js`, write `var(--c-accent, #ffcf8f)` with the value as fallback. Colours of the 3D scene and its canvas textures are not UI and are not covered.

## Colours

| Variable | Value | Use |
|---|---|---|
| `--c-bg` | `#0b0a09` | Page and loading screen background |
| `--c-white` | `#fff` | Text, borders of selected buttons, QR background |
| `--c-accent` | `#ffcf8f` | Golden accent: Stop button, pacer, toast border, slider |
| `--c-accent-light` | `#ffdcae` | Hover on accent buttons |
| `--c-accent-strong` | `#ffc46b` | Power label while no trainer is connected |
| `--c-on-accent` | `#2a1b0a` | Text on accent buttons |
| `--c-warn` | `#ffb347` | Status dot: needs attention |
| `--c-ok` | `#6fd6ae` | Status dot: connected |
| `--c-ghost` | `#cfe4ff` | Ghost rider in the HUD and summary |
| `--c-loading` | `#cdb99a` | Loading text |
| `--c-loading-bg` | `rgba(10,9,8,.8)` | Overlay while a course loads |
| `--c-loading-22` | `rgba(205,185,154,.22)` | Loading hairline track |
| `--c-quote` | `#f1e6d2` | Loading screen quote |
| `--c-bg-60` | `rgba(11,10,9,.6)` | Loading screen once the ride shows behind |
| `--c-world-err` | `#ffb38f` | Your worlds: a world's problem (border, panel error text) |
| `--c-world-err-bg` | `rgba(40,18,12,.92)` | Your worlds: the problem box behind it |
| `--c-calm-sky`, `--c-calm-dusk`, `--c-calm-ground`, `--c-calm-deep` | `#3a4a63`, `#8a6a5a`, `#2a2622`, `#121110` | The quiet evening gradient behind the ride when a world fails before it draws (`html.calm`) |

Panel backgrounds, `rgba(20,16,12,a)`: `--panel-bg-45` (chips), `-70` (chip hover), `-72` (log), `-74` (menu), `-80` (panels, toast), `-90` (shifter pairing).

White steps for borders and fills, `rgba(255,255,255,a)`: `--white-10`, `-12`, `-14`, `-16`, `-18`, `-20` (lap bar track), `-25`, `-30`, `-35`, `-40`, `-60`, `-75` (lap bar fill). The number is the alpha in hundredths.

**Highland journey** (plan 27): `#jbar` top centre, 14px down, 12px text at `.05em` with a `--shadow-60` shadow, "Day N" in 600 and a `Map` pill (1px `--white-40` border); hidden in `body.clean` and while loading. `#jdone` is a panel (`--panel-bg-90`, `--blur-8`, radius 18px) with an accent button (`--c-accent` on `--c-on-accent`) and a plain one. `#jmap` lies over a `--c-veil` (`rgba(10,8,6,.35)`) (blurred `--blur-5`) in a `--panel-bg-90` panel, radius 20px. Its canvas reads its own palette once from these tokens: `--c-map-bg` `#2a3a3e`, land gradient `--c-map-land-1` `#33464a` to `--c-map-land-2` `#2a3630`, loch and sea `--c-map-water` `rgba(96,140,168,.5)`, river `--c-map-river` `rgba(120,170,200,.7)`, day labels `--c-map-day` `rgba(255,230,190,.95)`, the ridden road `--c-accent` with a `--c-map-glow` `rgba(255,190,110,.7)` glow and `--c-map-ridden` `rgba(255,207,143,.55)` under the profile, and the stages `--c-map-stage-1` … `-7` (`#7fb4c9 #c9a46b #a88f6e #5f8a5a #8aa86a #d49a6a #e7c07a`).

**Downhill challenge** (plan 28): `#dhbar` top centre like `#jbar` (the descent clock 28px 700, tabular figures), `#dhwarn` bend warnings at 22% down (22px 600, `--shadow-70` shadow), the steering dot `--c-accent` with a `--c-map-glow` glow on a `--white-35` track. Danger: `--c-danger` `#b02020` (the crash flash), `--c-danger-75` `rgba(160,30,30,.75)` (the round Brake button on touch), `--c-danger-text` `#ff8a7a` ("BRAKING", "Brake!"). `#dhdone` is the `#jdone` panel recipe.

Shadows, `rgba(0,0,0,a)`: `--shadow-55` (HUD), `--shadow-60` (top bar), `--shadow-70` (credit line).

Blur for `backdrop-filter`: `--blur-5` (loading screen behind the quote), `--blur-6` (chips), `--blur-8` (panels), `--blur-10` (ride summary).

### Jerseys

Riders in a group ride wear one of six jersey colours, in this order: `--jersey-1` `#e8453c` red, `--jersey-2` `#2f6fed` blue, `--jersey-3` `#9b51e0` violet, `--jersey-4` `#ff5fa2` pink, `--jersey-5` `#00b8c8` turquoise, `--jersey-6` `#f4f4f4` white. None matches the pacer (`--c-warn`), the ghost or the grass.

**Name tag** above a rider: panel style (`--panel-bg-80`, 1px border in the jersey colour, pill radius), 11px, uppercase, letter-spacing `.08em`. Hidden in `body.clean`.

**Group list:** `#grp-list` top left, 64px down (142px under `body.stream`, below the strip), 190–260px wide (150–200px below 700px), `--panel-bg-45` with `--blur-5`, radius 14px, 13px text with a `--shadow-55` shadow. One row per rider on this road, you included, ahead first: a 10px dot in their jersey token (`.jN`), the name (text only, 600), watts, and under it the gap in 11px at opacity .8. Shown only while someone else is on the road; hidden in `body.clean`, while loading and while the course list is open. The summary's "You rode with …" line (`#d-group`) is a plain summary line under a `--white-18` rule.

**Minimap:** 140 × 140px bottom left, 30px in and 14px above the HUD (its height is set from `ui/hud.ts`, 96px for one full row), chip style (`--panel-bg-45`, `--blur-6`, border `--white-30`, radius 14px). Road `--white-60`, you `--c-white`, pacer `--c-warn`, ghost `--c-ghost`, each rider dot ringed in `--panel-bg-80` and drawn over yours. Hidden in `body.clean` and below 700 × 500.

**Streaming strip:** `#streambar` at the top left, 64px down, `--panel-bg-72` with a 3px `--c-accent` left border and radius 0 12px 12px 0; name, place and lap in 20px 400, numbers and gap in 13px at opacity .88. With `body.stream` the HUD, `#lapgap` and the minimap hide, and `#place` and `#ctl` fade with the idle pointer.

**Idle buttons:** while riding with the mouse still (`body.nocursor`), `#place` and `#ctl` fade out except the cog `#menubtn` (opacity .45, no chip; gone too under `?stream`); any move, tap or key except the riding keys restores them, and keyboard focus inside keeps them visible.

## Type

Font: `500 14px/1.2 -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif`; buttons use `font: inherit`. The shifter overlay from `remote-laptop.js` still uses `11px/1.4 -apple-system, Segoe UI, sans-serif`; new UI uses the main font. Numbers use `font-variant-numeric: tabular-nums`. Weights in use: 300, 400 (the watts or time under a lap target chip, 10px), 500 and 600. Laps: the line at each quarter (`#lapsay b`) is `clamp(20px, 2.6vw, 30px)` 300, gold (`--c-accent`) when ahead, under an 11px uppercase heading at `.16em`; the gap bottom right (`#lapgap`) is a HUD number with a HUD label, and its lap time 10px uppercase at `.12em`, opacity `.5`; `#d-laps` is a summary line.

| Role | Size | Weight | Letter-spacing | Other |
|---|---|---|---|---|
| HUD number | 30px | 300 | `-.01em` | |
| Summary number | 28px | 300 | | |
| Log total | 22px | 300 | | |
| Dialog title (shifter pairing) | 17px | 600 | `.01em` | |
| Summary line (ghost, pacer), pairing status | 14px | 500 | | |
| Panel text, toast | 13px | 500 | toast `.04em` | Help: line-height 1.5 |
| Panel button, device detail | 12px | 500 | `.06em` | |
| Top bar, chips, panel heading | 11px | 500, heading 600 | chips `.08em`, heading `.12em`–`.16em` | heading uppercase, opacity `.75` |
| Menu section label, help heading | 10px | 500, help 600 | `.14em` | uppercase, opacity `.7` |
| Label under a number | 10px | 500 | `.1em`–`.16em` | uppercase, opacity `.7`–`.75` |
| Loading screen | 12px | 500 | `.18em` | uppercase, `--c-loading` |
| Loading quote | `clamp(24px,3.6vw,44px)`, long lines `clamp(19px,2.5vw,30px)` | 400 italic | 0 | Georgia serif, line-height 1.25, `--c-quote`; author 11px `.2em`; status line 10px `.18em`, pulsing; a 132px hairline fills while the quote is held (none with reduced motion) |
| Course loading overlay | 13px | 500 | `.1em` | `--c-loading-bg` |
| Credit | 10px | 500 | `.04em` | opacity `.7` |

Line heights: 1.2 (body), 1.4 (shifter overlay), 1.5 (help), 1 and 13px for icon buttons.

## Panels

Menu, Devices, Help and Ride log open under the top bar on the right: `position: fixed; top: 62px; right: 18px`, width 268–300px, padding `14px`, `14px 16px`, `16px 18px` or `4px 16px` (devices, whose rows pad `12px 0`), `border-radius: 14px`, `background: var(--panel-bg-80)` (menu `-74`, log `-72`), `border: 1px solid var(--white-30)`, `backdrop-filter: blur(var(--blur-8))`. Dividers inside: `1px solid var(--white-16)` (log rows `-14`, summary `-18`).

Settings (`#menu`) is the menu panel as above but 304px wide, `overflow: hidden` with a scrolling body (padding 8px) and a footer (`.pfoot`: Help as plain text, Restart as a quiet pill, Stop ride primary; `border-top: 1px solid var(--white-12)`). Text 13px. Each setting is a `.row`: 40px high, padding `0 8px`, radius 10px, name left (`.k`), control right; a closed value is `.v` at opacity .6. Controls: `.stepper` (round 30px − and + buttons, border `--white-30`, background `--white-10`, hover `--white-16`, value 62px wide), `.slide` (range 124px, `accent-color: var(--c-accent)`, value 44px), `.seg` (segmented buttons in a `--white-10` track, radius 10px/7px, selected `--white-25` and 600), `.switch` (40 × 24px, off `--white-20`, on `--c-accent` with a `--c-on-accent` knob). Rarely changed settings sit in `.fold`s (a row with a chevron, opening an `.inner` on `--white-10`); one is open at a time. A `.sep` (`--white-12`) divides the open lines from the folds. Lines that cannot be used are left out (`hidden`), not greyed.

**Your worlds** (`#worlds`) is a centred dialog: up to 460px wide, radius 18px, padding `20px 22px 18px`, `--panel-bg-90`, border `--white-30`, `--blur-8`, 13px text; rows divided by `--white-12`; pill buttons (`.pill` panel button, `.gold` accent, `.quiet` borderless). Remove takes two clicks (`.sure`, as Restart). A world's problem (`#world-err`) sits centred 96px above the bottom on `--c-world-err-bg` with a `--c-world-err` border, the text in a 12px monospace block.

Centred dialogs (ride summary, shifter pairing): `border-radius: 18px`, padding `22px 24px` or `18px`, width up to 340–360px.

## Buttons

All buttons are pills: `border-radius: 999px`, `1px` border, `font: inherit`, no wrapping.

| Kind | Background | Border | Padding | Hover |
|---|---|---|---|---|
| Chip (top bar, menu) | `--panel-bg-45`, `blur-6` | `--white-35` | `7px 13px` | `--panel-bg-70` |
| Chip, selected (`.on`) | `--white-30` | `--c-white` | | |
| Panel button | `--white-10` / `-12` | `--white-40` | `6px 12px`, summary `9px 16px` | `--white-25` |
| Quiet button | none | `--white-35` | `5px 12px`, log `4px 10px` | |
| Primary (Stop ride) | `--c-accent`, text `--c-on-accent`, 600 | `--c-accent` | `8px 16px` | `--c-accent-light` |

## Status dots

`.dd`: 7px circle, `1px solid var(--white-60)`, 5px gap to the right. `.dd.ok` fills with `--c-ok`, `.dd.warn` with `--c-warn`.

The server dot (`#netdot`) stands alone at the left of the top bar while signed in: `ok` when the server answers and nothing waits to upload, `warn` when it does not answer or rides wait. Its title says which.

## Title screen and sign-in

`#title` is a centred dialog like the ride summary (radius 18px, padding `22px 24px`, width up to 360px, `--panel-bg-80`, border `--white-30`, `--blur-10`), over the standing scene; the top bar stays usable. Heading as the summary's. Section labels as the menu's. Rides as the log's table. Inputs and the jersey select are pills: `--white-10`, border `1px solid var(--white-40)`, padding `8px 14px` (`6px 12px` in a row). Buttons are panel buttons (`6px 12px`); the main action (Sign in, Ride again, Retry) is primary (`--c-accent`, padding `8px 16px`). Errors and "waiting to upload" are `--c-warn`. "Ride without signing in" and "Ride offline" are always there: signing in never stands between anyone and a ride.

Strava (M9): each ride row ends in small buttons (`2px 8px`, 11px): "Upload to Strava" (only when connected) and ".tcx" (download). Once on Strava the upload button becomes the link "On Strava ✓" in `--c-accent`, 12px; the ride log shows a ✓ column. "Connect Strava" sits under the profile, a panel button. The summary puts "Upload to Strava" beside "Download .tcx" once the ride is saved.

## Toast

Pill at the top centre (`top: 22px`), padding `8px 16px`, `--panel-bg-80`, border `1px solid var(--c-accent)`, 13px. Fades in and out over `.25s`, no pointer events.

## Spacing and radii

Screen inset 18px for the top bar, 30px left and 26px bottom for the HUD; the lap gap mirrors it bottom right (30px, 26px), lifted by the credit's height and to 132px when the right hood is near. The lap bar is 3px high at the top edge. Gaps used: 4, 6, 8, 10, 12, 18 and 26px, and in grids `3px 12px` (help) and `16px 10px` (summary). The HUD is a grid, gap `10px 22px`, tiles at least 58px: one row up to the left hood (on a phone below 480px, the width less 30px insets and the map credit, wrapping into full-size rows), scaled down to 0.6 when tight, and below that even rows at 0.6. Gap tiles (pacer, ghost, lap gap): the number is the size of the gap, the words under it say which side; gold only while you lead (pacer `#h-pacer.lead`, otherwise `--white-75`). Under the power tile a note (`#h-pwn`, 10px 500 `.16em` uppercase) says "no trainer" or "no reading" in `--c-accent-strong`. Radii: 999px (pills), 18px (dialogs), 14px (panels), 10px (QR), 5px (`kbd`), 50% (dots, close button).

Text over the scene gets a shadow: HUD `0 1px 12px var(--shadow-55)`, top bar `0 1px 8px var(--shadow-60)`, credit `0 1px 6px var(--shadow-70)`.
