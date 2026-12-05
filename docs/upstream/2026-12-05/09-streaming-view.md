# 09 Streaming view

Recommendation: **maybe**. Effort: **S–M** (M if the idle-cursor part is included).

## Goal

A rider who streams to YouTube or Twitch (OBS) gets a clean picture. The numbers gather into one strip at top left. The bottom corners stay clear, the right one for a camera overlay. The buttons fade once the mouse is still while riding. On with `?stream` or `?stream=Name`, or a switch in Settings; kept in this browser.

## Upstream commits

- `b612d8c` A streaming view: one strip of numbers for viewers, the bottom right left clear for a camera, buttons hidden while riding

(The final markup is from `858b7f2`, which turned the segmented On/Off into a switch.)

## Upstream code (verbatim, 4ca39d8)

`upstream 4ca39d8:index.html L158–165`

```css
  @media (prefers-reduced-motion: reduce) { #menu .chev, #menu .switch, #menu .switch::after { transition: none; } }
  /* Streaming view: for riders putting the ride on YouTube or Twitch with streaming software. The numbers gather into one strip,
     the bottom corners are left clear (the right one for the rider's own camera), and the buttons hide while riding. */
  #streambar { position: fixed; left: 0; top: 64px; padding: 10px 18px 11px 27px; background: rgba(20,16,12,.72); border-left: 3px solid #ffcf8f; border-radius: 0 12px 12px 0; text-shadow: 0 1px 8px rgba(0,0,0,.5); font-variant-numeric: tabular-nums; pointer-events: none; }
  #streambar[hidden], body.clean #streambar, body:has(#loading) #streambar { display: none; }
  #streambar b { display: block; font-size: 20px; font-weight: 400; } #streambar span { display: block; font-size: 13px; opacity: .88; margin-top: 3px; letter-spacing: .02em; }
  body.stream #hud, body.stream #lapgap, body.stream #newcourse { display: none; }
  body.stream.nocursor #place, body.stream.nocursor #ctl { opacity: 0; } body.stream #place, body.stream #ctl { transition: opacity .6s; }
```

`upstream 4ca39d8:index.html L219–219`

```css
  body.nocursor, body.nocursor * { cursor: none !important; }      /* riding, and the mouse left alone for a few seconds */
```

`upstream 4ca39d8:index.html L298–299`

```html
        <div class="row" title="For putting your ride on YouTube or Twitch with streaming software such as OBS. Gathers the numbers into one strip, leaves the bottom right clear for your camera, and hides the buttons while you ride."><span class="k">Streaming view</span><button class="switch" id="stream" role="switch" aria-checked="false" aria-label="Streaming view"></button></div>
        <div class="row" id="snrow" hidden><span class="k">Name</span><input id="sname" type="text" maxlength="24" placeholder="Shown to viewers" aria-label="Your name, shown to viewers"></div>
```

`upstream 4ca39d8:index.html L313–313`

```html
<div id="streambar" hidden><b id="sb-a"></b><span id="sb-b"></span></div>
```

`upstream 4ca39d8:index.html L4660–4675`

```js
/* ---------- streaming view ----------
   Switched on in Settings, or by ending the address with ?stream (or ?stream=Your+name). Kept in this browser. */
{
  const KEY = 'golden-hour-ride-stream', sv = { on: false, name: '' };
  try { Object.assign(sv, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
  if (QS.has('stream')) { sv.on = true; if (QS.get('stream')) sv.name = QS.get('stream').slice(0, 24); }
  const apply = () => {
    document.body.classList.toggle('stream', sv.on); $('streambar').hidden = !sv.on; $('snrow').hidden = !sv.on;
    $('stream').setAttribute('aria-checked', sv.on);
    try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch {}
  };
  $('stream').addEventListener('click', () => { sv.on = !sv.on; apply(); });
  $('sname').value = sv.name;
  $('sname').addEventListener('input', () => { sv.name = $('sname').value.trim().slice(0, 24); apply(); });
  $('sname').addEventListener('keydown', e => e.stopPropagation());      // typing a name must not press the ride's keys (H would hide everything)
  apply();
```

`upstream 4ca39d8:index.html L4679–4680`

```js
  st.stream = sv; st.setStream = (on, name) => { sv.on = !!on; if (name !== undefined) { sv.name = String(name).slice(0, 24); $('sname').value = sv.name; } apply(); };
}
```

`upstream 4ca39d8:index.html L5049–5053`

```js
    if (st.stream && st.stream.on) {                         // the strip for viewers: who and where, then how it is going
      $('sb-a').textContent = [st.stream.name, st.place, 'Lap ' + lap.n].filter(Boolean).join(' · ');
      const g = $('lg-n').textContent, tg = !$('lapgap').hidden && g !== '—' ? (g[0] === '+' ? g.slice(1) + ' ahead of ' : g[0] === '−' ? g.slice(1) + ' behind ' : 'level with ') + $('lg-l').textContent : '';
      $('sb-b').textContent = [st.power.toFixed(0) + ' W', (st.v * 3.6).toFixed(0) + ' km/h', (grade >= 0 ? '+' : '') + grade.toFixed(1) + ' %', tg].filter(Boolean).join(' · ');
    }
```

`upstream 4ca39d8:index.html L2777–2782`

```js
// The pointer gets out of the way: once you are riding and the mouse has been still for three seconds it hides, and any movement brings it back.
{ let still = null;
  const idle = () => { if (st.v > 1 && !st.stopped && !document.querySelector('#menu:not([hidden]), #devices:not([hidden]), #help:not([hidden]), #places:not([hidden]), #log:not([hidden])')) document.body.classList.add('nocursor'); else still = setTimeout(idle, 3000); };
  const moved = e => { if (e.type === 'mousemove' && !e.movementX && !e.movementY) return; document.body.classList.remove('nocursor'); clearTimeout(still); still = setTimeout(idle, 3000); };
  addEventListener('mousemove', moved); addEventListener('mousedown', moved); still = setTimeout(idle, 3000);
}
```

Note: L158–160 are menu CSS, not stream; port only L160–165 (`/* Streaming view …*/` onward). L4676–4678 in the block are unrelated phone-look hooks; skip them.

## Target files

| Path | New/changed | What |
|---|---|---|
| `src/ui/stream.ts` | new, DOM | `initStream(params)`, `updateStream()`; state `{ on, name }`. |
| `src/ui/stream-text.ts` | new, pure | `streamLines({ name, place, power, v, grade, gap })` → `[a, b]`. |
| `src/ui/stream-text.test.ts` | new | Unit tests. |
| `src/ui/cursor.ts` | new, DOM | Idle cursor → `body.nocursor` (port L2777–2782). Needed for "buttons hidden while riding". |
| `index.html` | changed | `#streambar` after `#credit`; switch row + `#snrow` in `#menu` before `.acts`. |
| `src/styles/app.css` | changed | Port L160–165 and L219. |
| `src/storage/keys.ts` | changed | `stream: 'golden-hour-ride-stream'` (same string). |
| `src/storage/prefs.ts` | changed | `loadStream()` / `saveStream()` via `readJson`. |
| `src/ui/hud.ts` | changed | Call `updateStream()` in `updateHud` after L18 (same 0.25 s cadence). |
| `src/main.ts` | changed | `initStream(params)` near `initMenu()`. |
| `src/state.ts` | changed | `stream?`, `setStream?` in `RideState`. |
| `docs/designs/group-riding.md` | changed | Add `stream` to the title-screen param list. |
| `vitest.config.ts` | changed | Add `src/ui/stream-text.ts` to `PURE`. |

## Steps

1. `prefs.ts`: `loadStream(): { on: boolean; name: string }` from `KEYS.stream`, default `{ on: false, name: '' }`; `saveStream(sv)`.
2. `stream-text.ts`: line a = `[name, place].filter(Boolean).join(' · ')`. We have no laps, so drop upstream `'Lap ' + lap.n`. Line b = `W · km/h · grade %` plus a gap text. Upstream reads `#lg-n` (lap target gap; we have none). Use our pacer/ghost gap instead: if `ghost.on && !ghost.done`, `gapText(ghost.secs)` + ` ghost`; else if `pacer.on`, `gapText(pacer.secs)` + ` pacer` (`src/core/gap-text.ts`). Mapping: upstream `st.power`, `st.v`, `grade` → our `st.power`, `st.v`, `st.grade`; upstream `st.place` → `courseById(COURSE).name` from `src/course/registry.ts`, capitalised (`The valley`) or the `#places` button text (`Alps`). Use the button text, as the rider sees it.
3. `stream.ts`: port L4660–4675 and L4679. `QS` → the `params` from `main.ts` L48. `localStorage` → prefs from step 1. Keep `sname` `keydown` `stopPropagation` (H and M keys). Expose `st.stream`, `st.setStream`.
4. `cursor.ts`: port L2777–2782. The selector list keeps only our panels: `#menu, #devices, #help, #places, #log`. Call from `main.ts`. Useful without streaming too; the CSS `body.nocursor` rule (L219) applies always, as upstream.
5. CSS: `body.stream #hud { display: none; }` (no `#lapgap`, `#newcourse` here). `body.clean #streambar` and `body:has(#loading) #streambar` hidden. Scenery mode needs nothing extra: `src/main.ts` L120 calls `setClean(true)`, so `body.clean #streambar` hides the strip.
6. Title screen: group-riding.md "Titelbildschirm" and step 76 (`shouldShowTitle(url)` in `src/ui/title-logic.ts`, M7) list the params that skip the title: `course`, `theme`, `scenery`, `hills`, `join`, `controller`. Add `stream`, so a streamer's OBS browser source opens straight into the ride. Edit both places in group-riding.md in this change.
7. Phone remote: none. Upstream has no remote action for it either.

## Tests

- `src/ui/stream-text.test.ts`: name + place joined with ` · `; empty name gives only place; grade sign `+3.0 %` / `-1.2 %`; ghost gap preferred over pacer; no gap when both off.
- `e2e/stream.spec.ts` (new): `/?stream=Lukas` after `waitForFirstFrame`: `#streambar` visible, `#sb-a` contains `Lukas`, `#hud` hidden; `#sb-b` matches `/\d+ W · \d+ km\/h/`. Reload `/` without the param: still on (kept). Switch `#stream` off in the menu: `#hud` visible, `#streambar` hidden. H key while `#sname` focused does not set `body.clean`.

## DESIGN.md impact

| Upstream | Use | Token |
|---|---|---|
| `rgba(20,16,12,.72)` | strip bg | existing `--panel-bg-72` |
| `#ffcf8f` | left border | existing `--c-accent` |
| `rgba(0,0,0,.5)` | text-shadow | existing `--shadow-55` (close enough; no new token) |

New type sizes: strip 20px/400 and 13px. Add a "Streaming strip" line in DESIGN.md. The switch styling comes from plan 10; until then use the existing segmented `.on` buttons (`Off`/`On`, as in `b612d8c`).

## window.ride / DOM IDs

New IDs: `streambar`, `sb-a`, `sb-b`, `stream`, `snrow`, `sname`. New hooks `st.stream`, `st.setStream(on, name?)`; add to the `RideState` doc comment as test hooks. `remote-hooks.spec.ts` unaffected.

## Roadmap conflicts

- **M7 title screen**: `stream` joins the skip list (step 6).
- **M6b minimap** sits bottom-left 140×140. Streaming leaves bottom-left clear only by accident upstream. Decide: keep the minimap in stream mode (viewers like it) — it does not touch the bottom-right camera area. No conflict.
- **M8 live riders**: line a could later show riders online. Not now.
- **M6a HR/cadence**: line b may add `bpm`; easy in `streamLines`.

## Risks

- Stream state is sticky in localStorage. A rider who tried `?stream` once keeps a hidden HUD. The menu switch is the way back; mention in help.
- The idle-cursor fade also hides `#place`/`#ctl` in stream mode only; outside stream mode only the cursor hides.

## Acceptance

- `npm run verify` passes.
- Manual: OBS browser source at `/?stream=Name` 1920×1080 shows only the road, the strip top-left, and nothing bottom-right; buttons fade after 3 s of still mouse while riding; moving the mouse brings them back.

## Update after b2345ec

The minimap (`#minimap`, bottom left) landed. In stream mode, hide it like the other buttons or move it out of the camera corner. The idle-cursor part builds on plan 04 (`body.nocursor`). If 04 is in, reuse its timer instead of adding a second one.
