# 08 Ride numbers bottom left
Recommendation: maybe. Effort: S for part A, M for part B. Adopt A now; defer B until M6b settles the bottom-left corner.

## Goal
- **Part A (content):** the bottom-left numbers show the ride so far: average watts and time ridden, instead of live watts and speed. Live speed and watts stay on the bike computer (`drawHeadUnit` in `src/scene/cockpit.ts` L32–41 already draws km/h and watts). "no trainer" / "no reading" moves to its own small line under the label so the row stays short.
- **Part B (layout):** the row never sits over the handlebars. It takes only the width up to the left hood, stays one row, and is scaled down (to 0.6) when tight. Only below that does it split into even rows.

## Upstream commits
- `fd33919` Bottom-left numbers show the ride so far: average watts and time. Live speed and watts stay on the bike computer
- `3a13950` The bottom-left numbers never sit over the handlebars: a shorter row that stops at the left-hand hood and wraps upward
- `67036b8` The bottom-left numbers split into even rows of lined-up columns, never four and one left over
- `9fac027` The bottom-left numbers stay in one row, drawn a little smaller when the gap to the handlebars is tight

## Upstream code (verbatim, 4ca39d8)

```css
// upstream 4ca39d8:index.html L27–34
  #hud { position: fixed; left: 30px; bottom: 26px; display: grid; grid-template-columns: repeat(var(--hc, 4), auto); justify-content: start; align-items: start; gap: 10px 22px; transform-origin: left bottom;
    text-shadow: 0 1px 12px rgba(0,0,0,.55); font-variant-numeric: tabular-nums; pointer-events: none; }
  #hud div { text-align: left; min-width: 58px; }
  #hud #h-pwn { display: block; } #hud #h-pwn[hidden] { display: none; }      /* 'no trainer', on its own line under the label so the row stays short */
  #hud b { display: block; font-size: 30px; font-weight: 300; letter-spacing: -.01em; }
  #hud span { font-size: 10px; letter-spacing: .16em; text-transform: uppercase; opacity: .75; }
  #h-power.idle { pointer-events: auto; cursor: pointer; }        /* no trainer power: a click opens Connect bike */
  #h-power.idle #h-pwn { color: #ffc46b; opacity: 1; }
```

```html
// upstream 4ca39d8:index.html L238–246
<div id="hud">
  <div id="h-power"><b id="h-pw">220</b><span id="h-pwl">avg watts</span><span id="h-pwn" hidden></span></div>
  <div><b id="h-sp">0:00</b><span>time</span></div>
  <div><b id="h-gr">0.0</b><span>gradient %</span></div>
  <div><b id="h-di">0.00</b><span>km</span></div>
  <div id="h-gear" hidden><b id="h-ge">6</b><span>gear</span></div>
  <div id="h-pacer" hidden><b id="h-gap">0 s</b><span id="h-pw2">pacer</span></div>
  <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
</div>
```

```js
// upstream 4ca39d8:index.html L2785–2785
const hudEdge = new V3();
```

```js
// upstream 4ca39d8:index.html L5040–5048
  huT -= dt;
  if (huT <= 0) {
    huT = 0.25;
    drawHeadUnit(st.v * 3.6, st.power);
    // down here is the ride so far: average watts and time ridden. Right now (speed, watts) is on the bike computer.
    $('h-pw').textContent = (st.time > 3 ? st.work / st.time : st.power).toFixed(0);
    $('h-sp').textContent = clockTime(st.time);
    $('h-gr').textContent = (grade >= 0 ? '+' : '') + grade.toFixed(1);
    $('h-di').textContent = (st.dist / 1000).toFixed(2);
```

```js
// upstream 4ca39d8:index.html L5059–5076
    $('connrow').hidden = !!bike.dev;                       // and until a bike is connected, the way to connect one
    // say when the watts are not the rider's: no trainer at all, or one that has sent no power yet
    const mute = bike.dev && !bike.heard && performance.now() - bike.since > 5000;
    const pl = !bike.dev ? 'no trainer' : mute ? 'no reading' : '';
    if ($('h-pwn').textContent !== pl) { $('h-pwn').textContent = pl; $('h-pwn').hidden = !pl; $('h-power').classList.toggle('idle', !!pl); }
    // the numbers never sit over the handlebars: they take only the gap to the left-hand hood, in one row. When the row is too long for
    // the gap it is drawn smaller, down to six tenths; only on a screen too small even for that does it split, into even rows of lined-up columns
    if (!gaze.yaw && !gaze.pitch) { hudEdge.set(-0.24, 0.03, -0.11); rig.localToWorld(hudEdge).project(camera);     // (left as it was while the head is turned: the bars slide across the screen then)
    hudEdge.w = Math.max(150, (hudEdge.x * 0.5 + 0.5) * innerWidth - 30 - 14); }
    { const hud = $('hud'), kids = [...hud.children].filter(d => !d.hidden), av = hudEdge.w || 150, now = performance.now(), key = kids.length + ':' + Math.round(av / 8);
      if (key !== hudEdge.key || now - (hudEdge.at || 0) > 1000) { hudEdge.key = key; hudEdge.at = now;      // (and once a second, as the numbers themselves grow longer)
        hud.style.setProperty('--hc', kids.length);
        const k = Math.min(1, av / hud.offsetWidth);
        if (k >= 0.6) hud.style.transform = k < 1 ? `scale(${k.toFixed(3)})` : '';
        else { hud.style.transform = '';
          const per = Math.max(58, ...kids.map(d => d.offsetWidth)) + 22, fit = Math.max(1, Math.floor((av + 22) / per)), rows = Math.ceil(kids.length / fit);
          hud.style.setProperty('--hc', Math.ceil(kids.length / rows)); } } }
  }
```

Lines L5049–5058 (stream strip, pacer/ghost gap, `pwrkeys`, `connrow`) belong to other features (plan 09 and others). Leave them out.

## Target files

| Path | New/changed | What |
|---|---|---|
| `index.html` | changed | A: `#h-pwl` text `avg watts`, add `<span id="h-pwn" hidden></span>`; `#h-sp` initial `0:00`, label `time` (L13–14) |
| `src/ui/hud.ts` | changed | A: average watts, `clockTime(st.time)`, the `h-pwn` logic. B: layout step |
| `src/core/gap-text.ts` | changed | A: `clockTime` moved here from `src/ui/done.ts` L6 (shared with plan 01; first to land does it) |
| `src/core/hud-fit.ts` | new (pure), B only | `hudFit(avail, rowWidth, widths, gap=22, min=58) → { cols, scale }` |
| `src/core/hud-fit.test.ts` | new, B only | cases below |
| `src/scene/cockpit.ts` | changed, B only | return `hoodX(side, camera)`: the hood's screen x in CSS px (shared with plan 01) |
| `src/styles/app.css` | changed | A: `#h-pwn` rules, `#h-power.idle #h-pwn`. B: grid + `transform-origin` |
| `src/main.ts` | changed, B only | pass `() => bars.hoodX(-1, camera)` to `updateHud` |

## Steps
### Part A
1. Move `clockTime` from `src/ui/done.ts` L6 to `src/core/gap-text.ts` (exported) unless plan 01 did it. Import it in `done.ts` and `hud.ts`.
2. `index.html` L13–14: `<div id="h-power"><b id="h-pw">220</b><span id="h-pwl">avg watts</span><span id="h-pwn" hidden></span></div>` and `<div><b id="h-sp">0:00</b><span>time</span></div>`. Keep the IDs `h-pw` and `h-sp` (the meaning of `h-sp` changes; no external user reads it).
3. `src/ui/hud.ts` L15–16: `$('h-pw').textContent = (st.time > 3 ? st.work / st.time : st.power).toFixed(0);` and `$('h-sp').textContent = clockTime(st.time);`. Upstream `st.work`, `st.time` → same fields in `src/state.ts`.
4. `src/ui/hud.ts` L23–26: replace the `pl` logic with upstream's `h-pwn` version (`'no trainer'`, `'no reading'`, `''`; toggle `idle` on `!!pl`). The click handler in `src/devices/trainer.ts` L178 still checks `.idle` and needs no change.
5. `src/styles/app.css` L12: `#h-power.idle span` → `#h-power.idle #h-pwn { color: var(--c-accent-strong); opacity: 1; }`. Add `#hud #h-pwn { display: block; } #hud #h-pwn[hidden] { display: none; }`. Change `#hud div { min-width: 70px }` to 58px only with part B.

### Part B (defer, see Roadmap conflicts)
6. `src/scene/cockpit.ts`: add `hoodX(side: -1 | 1, camera)`; project `(side * 0.207, 0.022, -0.115)` (our hood, L22; upstream uses `±0.24, 0.03, -0.11`; use plan 05's numbers if it landed) through `rig.localToWorld(v).project(camera)` and return `(v.x * 0.5 + 0.5) * innerWidth`. No `gaze` in our fork, so no guard.
7. `src/core/hud-fit.ts`: pure version of the upstream block. Input `avail = max(150, hoodX − 30 − 14)`, the row's natural width and each child's width. Output `cols = kids` and `scale = min(1, avail / rowWidth)` when `scale >= 0.6`, else `scale = 1` and `cols = ceil(kids / ceil(kids / fit))` with `fit = max(1, floor((avail + 22) / (max(58, ...widths) + 22)))`.
8. `src/ui/hud.ts`: every 0.25 s step, recompute when `kids:round(avail/8)` changes or once a second. Set `--hc` with `style.setProperty` and `style.transform = scale(k)`. These lines carry no colour, so `e2e/design.spec.ts` passes.
9. `src/styles/app.css` L6–8: `#hud` becomes `display: grid; grid-template-columns: repeat(var(--hc, 4), auto); justify-content: start; align-items: start; gap: 10px 22px; transform-origin: left bottom;`.

## Tests
- A: `src/core/gap-text.test.ts`: `clockTime` (0 → `0:00`, 59.6 → `1:00`, 3725 → `1:02:05`).
- A: e2e, add to `e2e/smoke.spec.ts`: after the first frame `#h-pwl` reads "avg watts", `#h-sp` matches `/^\d+:\d\d$/`; with no trainer `#h-pwn` is visible with "no trainer" and `#h-power` has class `idle`; clicking it opens `#devices`. Check `e2e/trainer.spec.ts`: it must not assert the old "watts · no trainer" label (grep showed no e2e reads `h-pwl`, so nothing should break).
- B: `src/core/hud-fit.test.ts`: plenty of room → scale 1, cols = n; 80 % room → scale 0.8; 50 % room → scale 1 and cols split 5 → 3 (never 4 + 1); avail floor of 150. It sits under `src/core/**`, so the 90 % gate applies automatically.
- B: e2e: at a 900×600 viewport, the `#hud` right edge (bounding box × scale) stays left of the left hood's screen x (read via a test hook `ride.hoodX?.(-1)`).

## DESIGN.md impact
- No new colours. `#ffc46b` → `--c-accent-strong` (exists). `rgba(0,0,0,.55)` → `--shadow-55` (exists).
- A: add "Note under a number (`#h-pwn`) | 10px | 500 | `.16em` | uppercase, `--c-accent-strong` while idle" to the type table. Update the text for `--c-accent-strong` ("Power note while no trainer is connected").
- B: HUD gap changes from 26px to `10px 22px`; add 22px to "Gaps used". Min column width 58px. Note that the HUD may scale to 0.6.

## window.ride / DOM IDs
- New ID `h-pwn`. `h-pw`, `h-sp` keep their IDs but show average watts and ride time. `remote-laptop.js` does not read them. No `RideState` change (B optionally adds `hoodX` for tests).

## Roadmap conflicts
- **M6b minimap (140×140 canvas, bottom left):** direct clash with part B. Upstream assumes the HUD owns the corner from `left: 30px` to the hood. With the minimap in the same corner, either the minimap goes above the HUD (then the HUD's height matters, not width) or the HUD starts right of the minimap (then `avail` shrinks by 140 + gap and scale hits 0.6 on laptops). Decide the corner layout in M6b first, then do B. Part A is not affected.
- **M6a HR/cadence:** adds one or two more HUD columns. This makes B more useful, and makes the 0.6 limit more likely to trigger. Do B after M6a.
- **Plan 01 (lap target):** `#lapgap` mirrors this HUD bottom right and uses the same hood projection. Share `hoodX`.
- **Plan 05 (hoods):** moves the hoods; use its numbers in `hoodX`.
- **core/opponents (M6b/M8):** pacer and ghost gaps stay in the HUD row; more riders in M8 should not add HUD columns.

## Risks
- Users lose live speed in the HUD. It is still on the head unit, which is small on a phone-sized window; check legibility there before adopting A.
- B reads `offsetWidth` every second: a layout read inside the frame. Cheap, but keep it at the 0.25 s HUD tick, not every frame.
- `transform: scale` blurs text slightly on some GPUs.

## Acceptance
- `npm run verify` passes.
- A: bottom left shows avg watts and time; "no trainer" under the label in accent; click still opens Devices.
- B (later): resize the window from wide to 800 px; the numbers shrink and never overlap the left hood; with pacer and ghost on they stay one row until the scale would drop below 0.6.

## Update after b2345ec (M6a, M6b landed)

`#minimap` now exists: `left: 30px; bottom: 96px`, 140 × 140, hidden below 700 × 500 and in `body.clean` (`src/styles/app.css`). The HUD gained `#h-hrt` (bpm) and `#h-cadt` (rpm), shown only once a strap or a cadence is seen, and wraps on phones (`max-width: 480px`). For part B, the fitted HUD height must also set the minimap's `bottom` (for example a CSS variable `--hud-h` that both use). Otherwise a wrapped row runs under the minimap. Part A is unaffected.
