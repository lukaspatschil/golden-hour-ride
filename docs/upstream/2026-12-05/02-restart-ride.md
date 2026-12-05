# 02 Restart ride
Recommendation: adopt. Effort: S.

## Goal
A Restart button in the settings menu, and the voice command "restart", put you back at the course start with distance, time, work and climb at zero. No page reload, so the trainer stays connected. The ride so far is saved to the ride log and may become the ghost. The button asks once ("Restart now?") so a stray tap costs nothing.

## Upstream commits
- `867b45e` Restart: a button in settings (and by voice) takes you back to the start with the numbers at nothing
- Out of scope, later: `13bb947` The phone can restart the ride (relay action `restart`, `remote/remote-laptop.js` `restart: () => { if (ride().restart) ride().restart(); ... }`). Needs the relay, which is unhosted. Our `st.restart` hook makes it a one-line add to `public/remote-laptop.js` once the relay runs.

## Upstream code (verbatim, 4ca39d8)
`upstream 4ca39d8:index.html L156–156`
```css
  #menu #restart { border: 1px solid rgba(255,255,255,.3); border-radius: 999px; background: none; padding: 8px 14px; cursor: pointer; white-space: nowrap; } #menu #restart:hover, #menu #restart.sure { background: rgba(255,255,255,.14); border-color: #fff; }
```

`upstream 4ca39d8:index.html L303–303`
```html
  <div class="pfoot"><button id="helpbtn" title="How to ride, voice commands and keys">Help</button><span class="right"><button id="restart" title="Back to the start with the numbers at nothing. The ride so far is kept in your ride log, and your trainer stays connected. Also by voice: “restart”.">Restart</button><button id="stop" title="Stop and see your ride. You can carry on afterwards. Also by voice: “stop”.">Stop ride</button></span></div>
```

`upstream 4ca39d8:index.html L3569–3582`
```js
$('again').addEventListener('click', () => { if (st.newRide) st.newRide(); st.dist = st.time = st.work = st.climb = 0; st.track = []; st.sampled = -1; if (st.pacerReset) st.pacerReset(); if (st.ghostReset) st.ghostReset(); if (st.lapReset) st.lapReset(); resumeRide(); });
// Restart: back to the start with the numbers at nothing, without loading the page again, so the trainer and everything else stay as they are.
// The ride so far stays in the log (and may be your new ghost). The button asks once, so a stray tap mid-ride costs nothing.
const restartRide = () => {
  if (st.keepGhost) st.keepGhost();
  if (st.newRide) st.newRide(); st.dist = st.time = st.work = st.climb = 0; st.track = []; st.sampled = -1;
  st.s = st.s0 ?? START; st.v = 6;
  if (st.pacerReset) st.pacerReset(); if (st.ghostReset) st.ghostReset(); if (st.lapReset) st.lapReset(); if (st.lapStart) st.lapStart();
  if (st.game) st.game.reset();
  setMenu(false); resumeRide(); toast('Back to the start');
};
{ const b = $('restart'); let t = 0; const calm = () => { clearTimeout(t); b.textContent = 'Restart'; b.classList.remove('sure'); };
  b.addEventListener('click', () => { if (b.classList.contains('sure')) { calm(); restartRide(); } else { b.textContent = 'Restart now?'; b.classList.add('sure'); t = setTimeout(calm, 3500); } }); }
st.restart = restartRide;                                   // for testing
```

`upstream 4ca39d8:index.html L4064–4064`
```js
    [/\b(restart|start again|start over|new ride|from the start)\b/, 'Back to the start', () => restartRide()],
```

`upstream 4ca39d8:index.html L4726–4726`
```js
st.s0 = st.s;                                                // where this ride began, for Restart
```

Upstream extras we do not have: `st.lapReset`/`st.lapStart` (no laps in our fork), `st.game` (upstream game mode), `stravaReset()` in `resumeRide`. Drop those calls.

## Target files
| Path | New/changed | What |
|---|---|---|
| `src/ui/done.ts` | changed | add `export function restartRide(start: number)`, wire `#restart` with the ask-once logic, set `st.restart` |
| `src/state.ts` | changed | add `restart?: () => void` to `RideState`, list it in the header comment |
| `src/main.ts` | changed | pass the start: `initDone(rideFile, course.file.start)` (or read `st.s` right after `createState`) |
| `src/voice/voice.ts` | changed | add the restart word before the `stop` word |
| `index.html` | changed | `#restart` button in `#menu .foot`; add "restart" to the `#voice` title and the Help "Finish" row |
| `src/styles/app.css` | changed | `.right` wrapper and `#restart.sure` |
| `e2e/ride-end.spec.ts` | changed | restart test |

## Steps
1. `src/state.ts`: add `restart?: () => void;` under the test hooks.
2. `src/ui/done.ts`: change `initDone(rideFile)` to `initDone(rideFile, start: number)`. Add, next to the `again` handler (L39–45):
   ```ts
   export function restartRide(): void {
     if (st.keepGhost) st.keepGhost();
     if (st.newRide) st.newRide();
     st.dist = st.time = st.work = st.climb = 0; st.track = []; st.sampled = -1;
     st.s = start0; st.v = 6;
     if (st.pacerReset) st.pacerReset();
     if (st.ghostReset) st.ghostReset();
     setMenu(false); resumeRide(); toast('Back to the start');
   }
   ```
   `start0` is a module `let` set in `initDone`. Import `toast` from `./toast`. Upstream `st.s0 ?? START` maps to this `start0` (our start is `course.file.start`, `src/main.ts` L91). The `again` handler shares the reset lines: factor them into one local `resetNumbers()` used by both.
3. In `initDone`, copy the ask-once block (upstream L3580–3581) as is, typed (`let t = 0` → `let t: ReturnType<typeof setTimeout> | undefined`). Set `st.restart = restartRide`.
4. `src/main.ts` L104: pass `course.file.start` as the second argument.
5. `src/voice/voice.ts` L52: insert before the `stop` entry (order matters: "start" in the resume word would win otherwise, and "restart" contains "start" only without a word boundary, so `\bstart\b` does not match "restart"; "start again"/"start over" must sit above resume):
   `[/\b(restart|start again|start over|new ride|from the start)\b/, 'Back to the start', () => restartRide()],` and import `restartRide` from `../ui/done`.
6. `index.html` L46: wrap: `<span class="right"><button id="restart" title="…">Restart</button><button id="stop" …>Stop ride</button></span>`. Title text as upstream L303.
7. `index.html`: Help "Finish" row → `“stop”, “carry on”, “restart”`; add `restart` to the `#voice` title list.
8. `src/styles/app.css` after L58: `#menu .foot .right { display: inline-flex; align-items: center; gap: 6px; }` and `#menu #restart.sure { background: var(--white-30); border-color: var(--c-white); }` (same look as `button.on`, L22). Base button look already comes from `#menu button` (L19).

## Tests
- No new pure module; no `PURE` change.
- `e2e/ride-end.spec.ts`, new test "Restart setzt zurück": goto `/`, `waitForFirstFrame`, wait until `ride.dist > 0`, open menu (`#menubtn`), click `#restart` → text `Restart now?`; click again → `ride.dist` resets (poll `< 5`), `ride.time < 2`, `ride.stopped === false`, `#menu` hidden, `#toast` text `Back to the start`. Second case: `ride.say('restart')` returns `'Back to the start'`; `ride.say('start')` still returns `'Riding'`.
- Check the ride log got an entry (existing log storage fixture in `e2e/fixtures/storage.ts`), if cheap.

## DESIGN.md impact
- `rgba(255,255,255,.3)` → `--white-30`; `rgba(255,255,255,.14)` → not needed (we reuse `.on` look `--white-30`); `#fff` → `--c-white`. No new tokens. Spacing `gap: 6px` matches `#menu .acts`.

## window.ride / DOM IDs
- New hook `st.restart` (also future phone hook). New ID `#restart`. `remote-hooks.spec.ts` unaffected.

## Roadmap conflicts
- M7 (rides on server): restart calls `st.newRide`, which saves the current entry; server save must hook the same place.
- M6a (HR/cadence): any new per-ride accumulators must reset in the shared `resetNumbers()`.
- M8 (live riders): restart teleports you; opponents' gaps jump. Accept.
- Phone `restart` action: later, with the relay.

## Risks
- Voice word order: "new ride" matches restart, fine. "start" alone still means resume.
- `keepGhost` before `newRide` may make a short ride the ghost only if it qualifies (5 min rule in `core/ghost-rules.ts`), so safe.

## Acceptance
- `npm run verify` passes.
- Manual: ride, Restart twice-click → back at start, numbers zero, trainer still "Power and gradient"; ride log shows the earlier ride.
