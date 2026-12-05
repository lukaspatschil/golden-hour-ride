# 07 Loading screen with a riding quote

Recommendation: **adopt**. Effort: **S**.

## Goal

While the course builds, the rider reads one of ten short lines about riding. A different line shows each visit. The screen stays up long enough to read it, or until a click or key. A hairline fills while the quote is up, and the status line pulses gently. Once the first frame has drawn, the ride shows dim and blurred behind the quote and the status line says "Ready · click to ride". The status line names the course from the first moment.

## Upstream commits

- `401c35b` Loading screen: one of ten lines about riding, a different one each visit, held long enough to read or until a click
- `64158db` Loading screen: a hairline that fills while the quote is up, and a gentle pulse on the status line
- `3be2c23` Loading screen: once the ride has drawn, it shows through behind the quote, dim and soft
- `490e865` The loading line names the course being built from the first moment

## Upstream code (verbatim, 4ca39d8)

`upstream 4ca39d8:index.html L11–26`

```css
  #loading { position: fixed; inset: 0; display: grid; place-items: center; background: #0b0a09;
    letter-spacing: .18em; text-transform: uppercase; font-size: 12px; color: #cdb99a; transition: opacity .8s, background-color 2.2s, backdrop-filter 2.2s; z-index: 20; }
  /* once the ride has drawn its first frame it shows through behind the quote, dim and soft: a hint of where you are about to be */
  #loading.hint { background: rgba(11,10,9,.6); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px); }
  #loading q, #loading cite, #loading small { text-shadow: 0 1px 14px rgba(0,0,0,.7); }
  body:has(#loading) :is(#hud, #ctl, #place, #newcourse, #devices, #lapbar) { visibility: hidden; }      /* just the road, until the quote has gone */
  #loading > div { display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 0 24px; text-align: center; }
  #loading q.long { font-size: clamp(19px, 2.5vw, 30px); max-width: 26em; }
  #loading q { font: italic 400 clamp(24px, 3.6vw, 44px)/1.25 Georgia, "Times New Roman", serif; letter-spacing: 0; text-transform: none; color: #f1e6d2; max-width: 20em; quotes: "\201C" "\201D"; }
  #loading cite { font-style: normal; font-size: 11px; letter-spacing: .2em; color: #cdb99a; }
  #loading small { font-size: 10px; letter-spacing: .18em; opacity: .55; margin-top: 26px; animation: loadpulse 2.6s ease-in-out infinite; }
  /* a hairline that fills while the quote is up, so it is plain the ride is on its way */
  #loadbar { width: 132px; height: 1px; background: rgba(205,185,154,.22); overflow: hidden; margin-top: -6px; }
  #loadbar b { display: block; height: 100%; background: #cdb99a; transform-origin: left; transform: scaleX(0); animation: loadfill var(--t, 5s) cubic-bezier(.3,.1,.5,1) forwards; }
  @keyframes loadfill { to { transform: scaleX(1); } }
  @keyframes loadpulse { 0%, 100% { opacity: .4; } 50% { opacity: .8; } }
```

`upstream 4ca39d8:index.html L365–397`

```html
<div id="loading"><div><q id="quote"></q><cite id="quoteby"></cite><small id="loadmsg">Building the ride…</small><i id="loadbar"><b></b></i></div></div>
<script>
// Say what is being built from the first moment, before the ride's own code has loaded: each course has its own line.
(function () { var q = new URLSearchParams(location.search), t = q.get('theme'), m = q.get('course') === 'leckhampton' ? 'Building Leckhampton Hill…' : t === 'coast' ? 'Building the headland…' : t === 'port' ? 'Opening the gate…' : t === 'christmas' ? 'Building the valley under snow…' : t === 'alpine' ? 'Building the pass…' : t === 'cotswolds' ? 'Building the lane…' : q.get('season') !== null ? 'Building the lane…' : 'Building the valley…'; document.getElementById('loadmsg').textContent = m; })();
</script>
<script>
// Something to read while the valley is built: one of ten lines about riding, a different one each visit. ?quote=3 shows a chosen one.
// The screen stays long enough to read it (window.quoteUntil), or until a click or a key.
(() => {
  const Q = [
    ["Don't buy upgrades, ride up grades.", 'Eddy Merckx'],
    ['Ride as much or as little, or as long or as short as you feel. But ride.', 'Eddy Merckx'],
    ['It never gets easier, you just go faster.', 'Greg LeMond'],
    ['Ride your bike, ride your bike, ride your bike.', 'Fausto Coppi'],
    ['Shut up, legs!', 'Jens Voigt'],
    ["To me, it doesn't matter whether it's raining or the sun is shining or whatever: as long as I'm riding a bike I know I'm the luckiest guy in the world.", 'Mark Cavendish'],
    ['Life is like riding a bicycle. To keep your balance you must keep moving.', 'Albert Einstein, in a letter to his son, 1930'],
    ['Get a bicycle. You will not regret it, if you live.', 'Mark Twain, Taming the Bicycle'],
    ['It is by riding a bicycle that you learn the contours of a country best, since you have to sweat up the hills and coast down them.', 'Ernest Hemingway'],
    ['Let me tell you what I think of bicycling. I think it has done more to emancipate women than anything else in the world.', 'Susan B. Anthony, 1896']
  ];
  let i = parseInt(new URLSearchParams(location.search).get('quote'), 10), last = -1;
  try { last = +localStorage.getItem('golden-hour-ride-quote'); } catch (e) {}
  if (!(i >= 1 && i <= Q.length)) { do { i = 1 + Math.floor(Math.random() * Q.length); } while (i === last); }
  try { localStorage.setItem('golden-hour-ride-quote', i); } catch (e) {}
  const [text, by] = Q[i - 1], q = document.getElementById('quote');
  q.textContent = text; document.getElementById('quoteby').textContent = by; if (text.length > 80) q.className = 'long';
  window.quoteUntil = performance.now() + 2600 + text.split(' ').length * 190;      // about four seconds for a short line, eight for the longest
  document.getElementById('loadbar').style.setProperty('--t', Math.round(window.quoteUntil - performance.now()) + 'ms');
  const skip = () => { window.quoteUntil = 0; };
  addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
})();
</script>
```

`upstream 4ca39d8:index.html L5082–5083`

```js
  if (first && !$('loading').classList.contains('hint')) { $('loading').classList.add('hint'); $('loadmsg').textContent = 'Ready · click to ride'; }   // the world is built: say so, and that a click skips the wait
  if (first && performance.now() >= (window.quoteUntil || 0)) { first = false; $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 900); }
```

Upstream L366–369 (the inline course-name script for `490e865`) is not needed: see step 3.

## Target files

| Path | New/changed | What |
|---|---|---|
| `src/ui/quotes.ts` | new, pure | `QUOTES` (10 × `[text, by]`), `pickQuote(param, last, rnd)` → index 1..10, `holdMs(text)` = `2600 + words * 190`. |
| `src/ui/quotes.test.ts` | new | Unit tests, see Tests. |
| `src/ui/loading.ts` | new, DOM | `initLoading()` fills `#quote`/`#quoteby`, sets `--t` on `#loadbar`, skip on `pointerdown`/`keydown`; `loadingHint()`, `loadingDone(now)`, `setLoadMsg(text)`. |
| `index.html` | changed | `#loading` gets the inner markup (L365 shape), default text `Building the ride…`. |
| `src/styles/app.css` | changed | Port L11–26 with tokens. |
| `src/styles/tokens.css`, `DESIGN.md` | changed | New tokens (see DESIGN.md impact). |
| `src/storage/keys.ts` | changed | `quote: 'golden-hour-ride-quote'` (same string as upstream). |
| `src/main.ts` | changed | L58/L60 write via `setLoadMsg`; L161 uses the hold. |
| `vitest.config.ts` | changed | Add `src/ui/quotes.ts` to `PURE`. |

## Steps

1. Create `src/ui/quotes.ts`. Copy the ten `Q` entries from L376–385 unchanged. `pickQuote(param: string | null, last: number, rnd = Math.random)`: if `param` parses to 1..10 return it; else draw until it differs from `last` (port L386–388). `holdMs(text) = 2600 + text.split(' ').length * 190`.
2. Add `KEYS.quote` in `src/storage/keys.ts`. Read/write it through `src/storage/local.ts` helpers (the try/catch upstream does inline).
3. Course name: we already do this. `src/main.ts` L58 sets `Building ${ENTRY.name}…` from `src/course/registry.ts` (`the valley`, `Leckhampton Hill`). Only change: write to `#loadmsg`, not `#loading` (L58 and the error at L60 — an error must also clear the hold so it stays readable; put the error in `#loadmsg` and stop the pulse). For Christmas, use `Building ${ENTRY.name} under snow…` when `XMAS`. The static fallback in `index.html` is `Building the ride…`. Do not port upstream's inline theme switch; the module loads fast enough and our names live in the registry. Upstream `'Building the lane…'` / headland / port have no course here.
4. Create `src/ui/loading.ts`. `initLoading()` runs first in `main.ts` (before the `await` at L60) so the quote shows while the course loads. Upstream `window.quoteUntil` becomes a module variable `until`. `--t` on `#loadbar` = `until - performance.now()` ms (L393).
5. Test flag: skip the hold when `navigator.webdriver` is true, or with `?quote=0`. Set `until = 0` then. This keeps `e2e/fixtures/test.ts` `waitForFirstFrame` (waits for `#loading` opacity `0`) and the `first frame` timing test in `e2e/smoke.spec.ts` (writes `test-results/first-frame.json`, compared to `e2e/first-frame-baseline.json`) unchanged. `?quote=N` still picks a quote and holds — that is for screenshots only.
6. `src/main.ts` `tick()` L161: replace with the two lines of upstream L5082–5083: on the first frame add class `hint` to `#loading` and set `#loadmsg` to `Ready · click to ride`; fade only when `performance.now() >= until`. Keep `first = false` inside the second branch, as upstream.
7. CSS: port L11–26 into `src/styles/app.css`. Keep `body:has(#loading) :is(#hud, #ctl, #place, #devices) { visibility: hidden; }` with only our IDs (no `#newcourse`, `#lapbar`). Leave `#credit` (licence text) visible.
8. `prefers-reduced-motion`: add `@media (prefers-reduced-motion: reduce) { #loading small, #loadbar b { animation: none; } }`. Upstream lacks it; DESIGN.md wants it.

## Tests

- `src/ui/quotes.test.ts`: `pickQuote('3', 5)` → 3; `pickQuote('11', 0)` and `pickQuote('x', 0)` → random in 1..10; never equals `last` (stub `rnd` to return `last` first, then another); `holdMs` of a 5-word line is 3550; longest quote ≤ 9000 ms; all ten have text and author. 90 % lines.
- `e2e/loading.spec.ts` (new): with `?quote=2`, before the first frame `#quote` has the Merckx line and `#quoteby` "Eddy Merckx"; `#loadmsg` says `Building the valley…` on `/` and `Building Leckhampton Hill…` on `/?course=leckhampton`. A click removes `#loading`. Use `page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }))` in this spec only, to exercise the hold.
- Existing `e2e/smoke.spec.ts` and `frame.spec.ts` must not change, and first-frame time must stay within the baseline.

## DESIGN.md impact

| Upstream | Use | Token |
|---|---|---|
| `#0b0a09` | loading bg | existing `--c-bg` |
| `#cdb99a` | cite, bar fill | existing `--c-loading` |
| `#f1e6d2` | quote text | new `--c-quote: #f1e6d2` |
| `rgba(205,185,154,.22)` | bar track | new `--c-loading-22: rgba(205,185,154,.22)` |
| `rgba(11,10,9,.6)` | `.hint` bg | new `--c-bg-60: rgba(11,10,9,.6)` |
| `rgba(0,0,0,.7)` | text-shadow | existing `--shadow-70` |
| `blur(5px)` | `.hint` | new `--blur-5: 5px` |

New type: serif italic quote `clamp(24px,3.6vw,44px)/1.25 Georgia` (long: `clamp(19px,2.5vw,30px)`), cite 11px, small 10px. Add a "Loading screen" entry to DESIGN.md with these. `e2e/design.spec.ts` must stay green.

## window.ride / DOM IDs

New IDs: `quote`, `quoteby`, `loadmsg`, `loadbar`. `#loading` stays (used by `waitForFirstFrame`). No `window.ride` change; `remote-hooks.spec.ts` unaffected.

## Roadmap conflicts

- **M7 title screen** (`src/ui/title.ts`, group-riding.md "Titelbildschirm"): an overlay over a still scene, only at `/` without params. Order: loading screen first (it covers the build), then fades into the title overlay. On title visits, skip `Ready · click to ride` (the title has its own buttons) and do not hold the quote past the first frame, or hold it and let the title appear after — decide in M7. Simplest: `loadingDone` ignores the hold when `shouldShowTitle(location)` is true. Note this in step 76 of M7.
- **M6a/M6d**: new courses get their name from the registry automatically.

## Risks

- `navigator.webdriver` also true for other automation; harmless.
- Upstream quotes are attributed quotes; Einstein/Twain/Hemingway attributions are as upstream ships them.
- `body:has()` needs Chrome 105+/Safari 15.4+. Same as our target.
- `body:has(#loading) … visibility: hidden` hides `#ctl`/`#devices` until `#loading` is removed (900 ms after the fade). Specs that click `#bt` or `#menubtn` right after `goto` (`e2e/trainer.spec.ts`, `legacy-data.spec.ts`, `ride-end.spec.ts`) rely on Playwright auto-wait; they get a little slower but should pass. Check their timings in `npm run verify`.

## Acceptance

- `npm run verify` passes.
- Manual: open `/` in a normal browser: quote shows ~4–8 s, bar fills, pulse runs; the scene appears blurred behind with "Ready · click to ride"; a click ends it early. Reload shows a different quote. `/?course=leckhampton` says `Building Leckhampton Hill…` from the start.
