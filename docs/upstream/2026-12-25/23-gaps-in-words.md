# 23 Gaps in words (pacer, ghost and lap target)

**Effort: S** · **Recommendation: adopt.** Upstream calls the old `−12 s` / `+7 s` "a plus or minus, which nobody could read the right way round". Pure-module change with tests, no new tokens.

## Goal

The gap tiles show only the size of the gap ("12 s", "1:40", "—" when level), and the line under each says which side you are on:

- Pacer tile (`#h-pacer`): `12 s` / `behind the 180 W pacer` (or `ahead of …`, `level with …`). The number turns gold (`--c-accent`) only while you lead; otherwise `--white-75` (see DESIGN below).
- Ghost tile (`#h-ghost`): `12 s` / `behind ghost`; when the ghost has finished: `—` / `ghost has finished` (was `done`).
- Lap target (`#lapgap`): `#lg-n` shows `4 s` or `—`, `#lg-l` shows `ahead of best lap` (falls back to the target name while quiet). Gold as today (`n >= 0`).
- Streaming strip: built from the same words (`4 s ahead of Steady`, `12 s behind ghost`).
- Help gains a short "Gaps" paragraph; the pacer row tooltip in Settings no longer explains minus/plus.

## Upstream

`9b0d800` "Races, your own worlds and the world kit, and Loch at dusk" (the gap part only), `index.html`.

### Upstream code (verbatim, `git show 9b0d800 -- index.html`)

CSS (pacer number gold only when leading):

```diff
@@ -173,7 +179,7 @@
   #help dt { opacity: .7; white-space: nowrap; } #help dd { margin: 0; }
   #help kbd { font: inherit; padding: 0 5px; border: 1px solid rgba(255,255,255,.35); border-radius: 5px; }
   #help button { margin-top: 14px; font: inherit; font-size: 11px; color: #fff; background: none; border: 1px solid rgba(255,255,255,.35); border-radius: 999px; padding: 5px 12px; cursor: pointer; }
-  #h-pacer b { color: #ffcf8f; }
+  #h-pacer b { color: rgba(255,255,255,.85); } #h-pacer.lead b { color: #ffcf8f; }
   #h-ghost b { color: #cfe4ff; }
   #lapbar { position: fixed; left: 0; right: 0; top: 0; height: 3px; background: rgba(255,255,255,.2); pointer-events: none; }
```

Pacer tooltip and Help:

```diff
@@ -299,7 +305,7 @@
     <div class="fold">
       <button class="row" aria-expanded="false"><span class="k" id="pacerk">Pacer</span><span class="right"><span class="v" id="pacerv">Off</span><span class="chev"></span></span></button>
       <div class="inner">
-        <div class="row" title="A computer rider who holds a set power on your road, obeying the same hills you do. The number at the bottom is the gap: minus when they are ahead of you, plus when you are ahead."><span class="k">Ride with a pacer</span><button class="switch" id="pacer" role="switch" aria-checked="false" aria-label="Pacer"></button></div>
+        <div class="row" title="A computer rider who holds a set power on your road, obeying the same hills you do. The gap shows at the bottom left: how many seconds apart you are, and whether you are ahead or behind."><span class="k">Ride with a pacer</span><button class="switch" id="pacer" role="switch" aria-checked="false" aria-label="Pacer"></button></div>
         <div id="pacermore" hidden>
           <div class="row"><span class="k">Their power</span><span class="stepper"><button id="pless" aria-label="Pacer easier">−</button><output id="pwatts">180 W</output><button id="pmore" aria-label="Pacer harder">+</button></span></div>
           <div class="stack" title="They wait: the pacer eases off when you fall more than 20 seconds behind. They ride on: they leave you."><span class="k">If you drop behind</span><div class="seg" id="pwait"><button data-wait="1" class="on">They wait</button><button data-wait="0">They ride on</button></div></div>
@@ -389,6 +397,8 @@
   </dl>
   <h3>Gears and hills</h3>
   <p>Both need a smart trainer. A gear changes how hard the pedals feel. Hills sets how much of each slope you feel: 50 % makes a 10 % climb pedal like 5 %.</p>
+  <h3>Gaps</h3>
+  <p>The pacer, the ghost and the lap target each show a number and the words under it: the number is how many seconds apart you are, and the words say whether you are ahead or behind. Gold means you are ahead.</p>
   <h3>Ghost</h3>
   <p>Ride a course for five minutes or more and stop, and your fastest ride there is kept. Turn on <b>Ghost</b> in Settings to race it: a see-through rider sets off beside you and rides it again.</p>
   <h3>Lap target</h3>
```

The two helpers, the ghost gap:

```diff
@@ -4777,10 +4804,11 @@ function buildRider(who, ghost) {
   who.pedal();
 }
 buildRider(pacer, false);
-const gapText = () => {                                    // seconds between you: minus when they are ahead, plus when you are
-  const t = Math.round(Math.abs(pacer.secs)); if (!t) return '0 s';
-  return (pacer.secs > 0 ? '−' : '+') + (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
-};
+// The gap to the pacer or the ghost: the number is how far apart you are, and the words under it say which side of them you are.
+// (It was once a plus or minus, which nobody could read the right way round.)
+const gapNum = secs => { const t = Math.round(Math.abs(secs)); return !t ? '—' : t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
+const gapSide = (secs, who) => !Math.round(secs) ? 'level with ' + who : secs > 0 ? 'behind ' + who : 'ahead of ' + who;
+const gapText = () => gapNum(pacer.secs);
 const foldLabel = () => { $('pacerv').textContent = [pacer.on ? pacer.watts + ' W' : '', st.ghostOn && st.ghostOn() ? 'Ghost' : ''].filter(Boolean).join(' · ') || 'Off'; };
 const pacerLabel = () => { $('h-pw2').textContent = 'pacer · ' + pacer.watts + ' W'; $('pacer').setAttribute('aria-checked', pacer.on); $('pacermore').hidden = !pacer.on; $('pwatts').textContent = pacer.watts + ' W'; foldLabel(); };
 const setPacer = on => {
@@ -4871,11 +4899,7 @@ $('ghost').addEventListener('click', () => setGhost(!ghost.on));
 ghostLabel();
 st.ghost = ghost; st.setGhost = setGhost; st.keepGhost = keepGhost; st.trace = trace;   // for testing
 st.ghostReset = () => { trace.length = 0; traceId = new Date().toISOString(); if (ghost.on) setGhost(true); };
-const ghostGapText = () => {                               // as the pacer's gap: minus when the ghost is ahead
-  if (ghost.done) return 'done';
-  const t = Math.round(Math.abs(ghost.secs)); if (!t) return '0 s';
-  return (ghost.secs > 0 ? '−' : '+') + (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
-};
+const ghostGapText = () => ghost.done ? '—' : gapNum(ghost.secs);
 st.ghostResult = () => {
   if (!ghost.on || st.time - ghost.t0 < 30) return '';
   if (ghost.done) return 'You outlasted your ghost: its ride was shorter than yours';
```

Lap target gap:

```diff
@@ -5080,9 +5104,11 @@ function stepLap(dt) {
   if (show && (lap.gapT = (lap.gapT || 0) - dt) <= 0) {
     lap.gapT = 1;
     const T = targetTable(), gap = T ? timeAt(T, p) - lap.t : null, quiet = gap === null || lap.t < 20 || gap < -60, n = quiet ? 0 : Math.round(gap);
-    $('lg-n').textContent = quiet ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' s';
+    // the number is only the gap; the words under it say which side of it you are, as the pacer's and the ghost's do
+    const name = targetName(); lap.word = quiet ? '' : n > 0 ? 'ahead of ' + name : n < 0 ? 'behind ' + name : 'level with ' + name;
+    $('lg-n').textContent = quiet || !n ? '—' : Math.abs(n) + ' s';
     lg.classList.toggle('gold', !quiet && n >= 0);
-    const name = targetName(); $('lg-l').textContent = name[0].toUpperCase() + name.slice(1);
+    $('lg-l').textContent = lap.word || name[0].toUpperCase() + name.slice(1);
     $('lg-t').textContent = `Lap ${lap.n} · ${clockTime(lap.t)}`;
     if (!gaze.yaw && !gaze.pitch) { hudEdge.set(0.24, 0.03, -0.11); rig.localToWorld(hudEdge).project(camera);            // never over the right-hand hood: in a narrow window it moves up above the bars
     lg.classList.toggle('high', innerWidth - 30 - (hudEdge.x * 0.5 + 0.5) * innerWidth < 150); }
```

Each frame (HUD and streaming strip):

```diff
@@ -5566,14 +5604,14 @@ function tick() {
     $('h-di').textContent = (st.dist / 1000).toFixed(2);
     if (st.stream && st.stream.on) {                         // the strip for viewers: who and where, then how it is going
       $('sb-a').textContent = [st.stream.name, st.place, 'Lap ' + lap.n].filter(Boolean).join(' · ');
-      const g = $('lg-n').textContent, tg = !$('lapgap').hidden && g !== '—' ? (g[0] === '+' ? g.slice(1) + ' ahead of ' : g[0] === '−' ? g.slice(1) + ' behind ' : 'level with ') + $('lg-l').textContent : '';
+      const g = $('lg-n').textContent, tg = !$('lapgap').hidden && lap.word ? (g === '—' ? '' : g + ' ') + lap.word : '';
       $('sb-b').textContent = [st.power.toFixed(0) + ' W', (st.v * 3.6).toFixed(0) + ' km/h', (grade >= 0 ? '+' : '') + grade.toFixed(1) + ' %', tg].filter(Boolean).join(' · ');
     }
     drawWork();
     { const b = hrNow(), c = cadNow(); $('h-hr').hidden = !hrm.dev; if (hrm.dev) $('h-bpm').textContent = b || '–'; $('h-cad').hidden = c === null; if (c !== null) $('h-rpm').textContent = Math.round(c); }
     $('h-gear').hidden = $('gearrow').hidden = $('hills').hidden = !bike.point || wo.on; // gears and hills only mean something while a trainer is taking the gradient
-    $('h-pacer').hidden = !pacer.on; if (pacer.on) $('h-gap').textContent = gapText();
-    $('h-ghost').hidden = !ghost.on; if (ghost.on) $('h-ggap').textContent = ghostGapText();
+    $('h-pacer').hidden = !pacer.on; if (pacer.on) { $('h-gap').textContent = gapText(); $('h-pw2').textContent = gapSide(pacer.secs, 'the ' + pacer.watts + ' W pacer'); $('h-pacer').classList.toggle('lead', Math.round(pacer.secs) < 0); }
+    $('h-ghost').hidden = !ghost.on; if (ghost.on) { $('h-ggap').textContent = ghostGapText(); $('h-ghost').querySelector('span').textContent = ghost.done ? 'ghost has finished' : gapSide(ghost.secs, 'ghost'); }
     $('pwrrow').hidden = !!bike.dev || !TOUCH;              // the power slider only with no trainer to read and no keys to press;
     $('pwrkeys').hidden = !!bike.dev || TOUCH;              // with a mouse and keys, plus and minus buttons instead;
```

## What we have (origin/main `1070d06`)

- `src/core/gap-text.ts` `gapText(secs)` → `'−12 s'` / `'+7 s'` / `'0 s'`; tested in `gap-text.test.ts` L4–8.
- `src/core/laps.ts` L92 `gapLine(gap, lapT)` → `{ text: '+4 s' | '−3 s' | '0 s' | '—', gold }`; tested in `laps.test.ts` L76 and nearby.
- `src/core/stream-text.ts` parses the sign back out of `lapGap.text` (`g.text[0] === '+'`) and uses `gapText(i.ghost) + ' ghost'`.
- `src/ui/hud.ts` L30–31 writes `#h-gap` / `#h-ggap`; `src/ui/pacer.ts` L14 writes `#h-pw2` = `'pacer · 180 W'`.
- `src/ui/laps.ts` L76–79 writes `#lg-n` / `#lg-l`; `src/ui/stream.ts` L38 reads `#lg-n` and `#lg-l` back.
- `e2e/laps.spec.ts` L29 expects `/^[+−]?\d+ s$/` on `#lg-n`.
- CSS `src/styles/app.css` L113 `#h-pacer b { color: var(--c-accent); }`.

## Target files

| File | New / change | What |
|---|---|---|
| `src/core/gap-text.ts`, `.test.ts` | change | Replace `gapText` with `gapNum(secs)` (`'—'` when it rounds to 0, `'12 s'`, `'1:40'`) and `gapSide(secs, who)` (`'level with X'`, `'behind X'` when secs > 0, `'ahead of X'`). Keep `byText`, `gapSecs`, `clockTime`. |
| `src/core/laps.ts`, `.test.ts` | change | `gapLine(gap, lapT, name)` returns `{ text, word, gold }`: `text` = `'—'` if quiet or `n === 0`, else `Math.abs(n) + ' s'`; `word` = `''` if quiet, else `ahead of / behind / level with ${name}` (n > 0 ahead). |
| `src/core/stream-text.ts`, `.test.ts` | change | `StreamIn.lapGap` becomes `{ text, word } \| null`; gap = `(text === '—' ? '' : text + ' ') + word` when `word`; ghost/pacer: `gapNum(x) + ' ' + gapSide(x, 'ghost' / 'pacer')` (empty number → only the words). |
| `src/ui/hud.ts` | change | Pacer: `#h-gap` = `gapNum`, `#h-pw2` = `gapSide(pacer.secs, 'the ' + pacer.watts + ' W pacer')`, toggle class `lead` on `#h-pacer` when `Math.round(pacer.secs) < 0`. Ghost: `#h-ggap` = `ghost.done ? '—' : gapNum(..)`, its `<span>` = `ghost.done ? 'ghost has finished' : gapSide(ghost.secs, 'ghost')`. |
| `src/ui/pacer.ts` | change | `label()` stops writing `#h-pw2` (hud.ts owns it now) — otherwise it flickers back to `pacer · 180 W`. |
| `src/ui/laps.ts` | change | Use `g.word`: `#lg-l` = `g.word \|\| Name`; keep a module-level `lapWord` for stream. |
| `src/ui/stream.ts` | change | Pass `{ text: #lg-n, word: lapWord }` instead of re-parsing. Export the word from `ui/laps.ts` (`export const lapWord = () => word`). |
| `index.html` | change | `<span>` of `#h-ghost` gets `id="h-gw"` (so hud.ts needs no `querySelector`); Help paragraph "Gaps" (upstream text verbatim) after "Gears and hills"; pacer row `title` (upstream text). |
| `src/styles/app.css` | change | `#h-pacer b { color: var(--white-75); } #h-pacer.lead b { color: var(--c-accent); }` |
| `e2e/laps.spec.ts` | change | L29 → `/^(\d+ s\|—)$/`, plus `#lg-l` matches `/^(ahead of\|behind\|level with) /` once the gap is live. |

## Steps

1. `gap-text.ts`: add `gapNum`, `gapSide`; delete `gapText`; fix every importer (`grep -rn gapText src`: hud.ts, stream-text.ts).
2. `laps.ts` `gapLine` new signature; update `ui/laps.ts` caller (`targetName(lap.target)` is already computed there).
3. `stream-text.ts` and `ui/stream.ts` as in the table.
4. `hud.ts`, `pacer.ts`, `index.html`, `app.css`.
5. Tests, then `npm run verify`.

## Tests

- **Vitest** `gap-text.test.ts`: `gapNum(0)`/`gapNum(0.4)` → `'—'`; `gapNum(12.4)` → `'12 s'`; `gapNum(-100)` → `'1:40'`; `gapSide(5,'ghost')` → `'behind ghost'`, `gapSide(-5,…)` → `'ahead of ghost'`, `gapSide(0.3,…)` → `'level with ghost'`.
- `laps.test.ts`: `gapLine(-3, 100, 'best lap')` → `{ text: '3 s', word: 'behind best lap', gold: false }`; `gapLine(0.2, 100, x)` → `{ text: '—', word: 'level with x', gold: true }`; quiet cases keep `word: ''`.
- `stream-text.test.ts`: the existing `l(text)` helper becomes `l(text, word)`; ghost case → `'… · 5 s behind ghost'`.
- Coverage stays ≥ 90 % (all three modules are pure).
- **e2e** `laps.spec.ts` as above; one new assertion in an existing pacer test (or `settings.spec.ts`): with the pacer on and you faster, `#h-pw2` contains `ahead of the` and `#h-pacer` has class `lead`.

## DESIGN.md

No new token: upstream uses `rgba(255,255,255,.85)`; we take the existing `--white-75` instead of adding `--white-85`. Add one line under the HUD section: "Gap tiles: the number is the size of the gap, the words under it say which side; gold only while you lead."

## Risks

- `ui/pacer.ts` and `ui/hud.ts` both writing `#h-pw2` → flicker. Remove it from `pacer.ts`.
- The phone remote and the streaming strip are the only other readers of `#lg-n`; `git grep -n "h-gap\|h-ggap\|h-pw2\|lg-n\|lg-l" origin/main -- e2e public` finds only `e2e/laps.spec.ts` L29, so neither the remote nor other specs read these elements.
- Words are longer than the old number: check the HUD tile width on a 700 px window (`hudFit` in `core/hud-fit.ts` measures the bottom row; run `e2e/frame.spec.ts`).

## Acceptance

`npm run verify` green.
