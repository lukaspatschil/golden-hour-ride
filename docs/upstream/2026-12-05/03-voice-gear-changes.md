# 03 Voice gear changes
Recommendation: adopt. Effort: S.

## Goal
Gear changes by voice act at once and catch more of what the browser mishears ("geared up", "gear app", "gears down", "up", "down"). Every phrase acts once, with no 2.5 s lockout, so "gear up, gear up" works. Without a smart trainer, up/down and easier/harder change target power by 20 W instead of doing nothing.

## Upstream commits
- `d6ea563` Voice: gear changes are quicker, more forgiving, and do something without a trainer

## Upstream code (verbatim, 4ca39d8)
`upstream 4ca39d8:index.html L4030–4052`
```js
  const NUM = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
  const GEAR_SAID = new RegExp('\\bgears? (?:number |to |too |into )?(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b|\\bgear (to|too|for)\\s*$'
    + '|\\b(\\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) gear\\b'
    + '|^\\s*(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[.!]?\\s*$');
  const gearSaid = m => { const w = m[1] || m[2] || m[3] || m[4], n = NUM[w] || parseInt(w, 10); if (bike.point && n >= 1 && n <= GEARS) setGear(n); };
  // With no trainer taking the gradient there are no gears or hills to change, so up and down, harder and easier move your power instead (as the handlebar buttons do)
  const shift = d => { if (bike.point) setGear(GEAR + d); else setTarget(st.target + d * 20); };
  const shifted = () => bike.point ? 'Gear ' + GEAR : 'Power ' + Math.round(st.target) + ' W';
  const effort = d => { if (bike.point) setHills(HILLS * 100 + d * 20); else setTarget(st.target + d * 20); };
  const efforted = () => bike.point ? hillsSay() : 'Power ' + Math.round(st.target) + ' W';
  st.say = heard => { const hit = WORDS.find(w => w[0].test(heard)); if (hit) hit[2](heard.match(hit[0])); return hit ? (typeof hit[1] === 'function' ? hit[1]() : hit[1]) : null; };   // for testing without a microphone
  const NOW = () => document.querySelector('#wx .on')?.textContent || '';   // the weather actually showing, in case this season has no such weather
  const WORDS = [                      // the first match in what was heard wins
    ...(GAME ? [[/\b(ho+[ -]?ho+|hoho\w*|hoe hoe|oh oh oh|whoa whoa|ha ha ha)\b/, 'Ho ho ho!', () => st.game && st.game.ho()],
      [/\b(throw|drop|present|presents|now)\b/, 'Present away', () => st.game && st.game.drop()]] : []),
    [GEAR_SAID, () => bike.point ? 'Gear ' + GEAR : 'Gears need a smart trainer', gearSaid],
    // the second lines of each are what the browser often hears instead: "geared up", "gear app", "gears down"
    [/\b(gears? down|geared down|shift(?:ing)? down|change down|(?:lower|easier|smaller|previous) gear|down a gear|down one)\b|^\s*down[.!]?\s*$/, shifted, () => shift(-1)],
    [/\b(gears? up|geared up|gear app|shift(?:ing)? up|change up|(?:higher|harder|bigger|next) gear|up a gear|up one)\b|^\s*up[.!]?\s*$/, shifted, () => shift(1)],
    [/\b(easier|easy|lighter|less|ease)\b/, efforted, () => effort(-1)],
    [/\b(harder|hard|heavier|more|tougher)\b/, efforted, () => effort(1)],
    [/\b(flat|no hills|hills off)\b/, () => hillsSay(), () => setHills(0)],
```

`upstream 4ca39d8:index.html L4071–4071`
```js
  let rec = null, on = false, done = new Set();
```

`upstream 4ca39d8:index.html L4080–4095`
```js
  if (!SR) { btn.title = 'Voice control needs Chrome or Edge'; btn.addEventListener('click', () => label('Voice: needs Chrome')); }
  else btn.addEventListener('click', () => {
    if (on) { on = false; rec.stop(); label('Voice: off'); return; }
    rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = 'en-GB';
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (done.has(i)) continue;                           // this thing said has been acted on already; the browser is only refining it
        const heard = e.results[i][0].transcript.toLowerCase(), hit = WORDS.find(w => w[0].test(heard));
        if (hit && hit[0] === GEAR_SAID && !e.results[i].isFinal && /\b(gears?|to|too|for|into|number)\s*$/.test(heard)) continue;   // "gear to…" may yet become "gear to five": wait for the end
        if (hit) { done.add(i); hit[2](heard.match(hit[0])); label('Voice: ' + (typeof hit[1] === 'function' ? hit[1]() : hit[1])); }
      }
    };
    rec.onend = () => { if (on) { try { rec.start(); } catch (err) {} } };          // the browser stops listening after a silence, so start again
    rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; label('Voice: blocked'); } };
    rec.onstart = () => { done = new Set(); };               // each time listening begins again the browser counts from nothing
    on = true; rec.start(); label('Voice: listening');
```

Comparison with ours (`src/voice/voice.ts`): L22–27 are the old `NUM`/`GEAR_SAID`; L34 `gearSaid` has no trainer check; L38–42 the old gear/hills words; L61 `last` and L74 the 2.5 s lockout. Our `Recognition` type (L12–18) lacks `isFinal` and `onstart`.

## Target files
| Path | New/changed | What |
|---|---|---|
| `src/voice/words.ts` | new | pure: `NUM`, `GEAR_SAID`, `gearNumber(m)`, `waitForMore(heard, isFinal)` |
| `src/voice/words.test.ts` | new | Vitest for the patterns |
| `src/voice/voice.ts` | changed | new word list, `done` set, `onstart`, typed `isFinal` |
| `vitest.config.ts` | changed | add `src/voice/words.ts` to `PURE` |
| `index.html` | changed | `#voice` title: mention up/down without a trainer |
| `e2e/remote-hooks.spec.ts` | changed | see Tests: gear+ without trainer now changes power |

## Steps
1. Create `src/voice/words.ts`: move `NUM` and the new `GEAR_SAID` (upstream L4032–4034) there. Export `gearNumber(m: RegExpMatchArray | null): number | null` = `NUM[w] || parseInt(w, 10)` from `m[1]||m[2]||m[3]||m[4]`, returning null if not 1..`GEARS` (pass `GEARS` in or import from `devices/trainer` — prefer a param to keep it pure). Export `waitForMore = (heard, isFinal) => !isFinal && /\b(gears?|to|too|for|into|number)\s*$/.test(heard)` and the two shift regexes `DOWN`, `UP` (upstream L4049–4050).
2. `src/voice/voice.ts`: upstream `bike.point` → our `bike.point` (import `bike` from `../devices/trainer`); `GEAR` → `gear()`; `setGear(GEAR + d)` → `setGear(gear() + d)`; `HILLS * 100` → `hills() * 100`; `hillsSay()` → our `hval`; `setTarget` → import from `../ui/menu` (L41). Add `shift`, `shifted`, `effort`, `efforted` as upstream L4037–4041.
3. Replace WORDS L38–42 with upstream L4046–4052 mapped as above. `gearSaid` = `n = gearNumber(m, GEARS); if (bike.point && n) setGear(n)`.
4. Recognition: add `isFinal: boolean` to the result type and `onstart: (() => void) | null`. Replace `last` with `let done = new Set<number>()`; loop body as upstream L4084–4089 (with `report` kept in `onend`/`onerror`). Add `r.onstart = () => { done = new Set(); };`.
5. `index.html` L51 `#voice` title: add "Without a trainer, up and down change your power." Help "Gears" row: add “up”, “down”.

## Tests
- `src/voice/words.test.ts`: `GEAR_SAID` matches "gear four", "gears to five" (→5), "gear into 3", "fourth gear", "7" alone, "gear for" at end (→4), and does NOT match "gear to" mid-sentence before a number arrives in the sense that `waitForMore('gear to', false)` is true and `waitForMore('gear to', true)` false. `UP` matches "geared up", "gear app", "up one", "up." ; `DOWN` matches "gears down", "previous gear", "down". "upstairs" must not match `UP`. `gearNumber` rejects 0 and 13. Add file to `PURE`, reach 90 %.
- `e2e/remote-hooks.spec.ts` L16–18: today 'gear+' calls `say('gear up')` with no trainer and expects `Gear 7`. After this change that raises power instead. Either `test.use({ bt: 'ftms' })` and click `#bt` before tapping (fixture `e2e/fixtures/bluetooth.ts`, as in `e2e/trainer.spec.ts`), or assert `ride.target` rose by 20 and `#gval` stays `Gear 6`. Prefer the FTMS route: it keeps the "shifter shifts gears" intent. Add a no-trainer case: `ride.say('gear up')` → `'Power 240 W'` from target 220.

## DESIGN.md impact
None (no CSS).

## window.ride / DOM IDs
`st.say` keeps its signature; its replies change without a trainer (`'Power … W'`, `'Gears need a smart trainer'`). The phone shifter relies on `say('gear up')`; behaviour without trainer changes, which is the point.

## Roadmap conflicts
None with M6a–M9. Note `src/devices/controller.ts` L31–33 `shift` already falls back to power, but uses `bike.dev` and ±10 W; voice uses `bike.point` and ±20 W as upstream. Leave both as upstream has them.

## Risks
- Without the lockout, a browser that re-emits a final result under a new index could double-shift. Upstream accepted it; `done` covers interim refinements.
- Bare "up"/"down" only match the whole utterance, so chatter is safe.

## Acceptance
- `npm run verify` passes (incl. new unit tests and the updated remote-hooks spec).
- Manual in Chrome: "gear up gear up" shifts twice quickly; "gears to five" lands on 5; without trainer "harder" raises power by 20 W.
