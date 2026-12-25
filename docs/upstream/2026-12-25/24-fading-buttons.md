# 24 Buttons fade while riding

**Effort: S** · **Recommendation: adopt.** Builds directly on plan 04 (idle pointer, done: `initIdlePointer` in `src/ui/menu.ts`). CSS plus three lines of TS.

## Goal

Once you are riding and the mouse has been still for three seconds (the existing `body.nocursor` state), the Course button (`#place`) and every control in `#ctl` fade out, except the settings cog `#menubtn`, which stays faintly visible (opacity .45, no chip background) so you know where the buttons went. Any mouse move, any pointer down (a tap on a touch screen), or any key brings them back. Keyboard focus inside `#place`/`#ctl` keeps them visible.

## Upstream

`9b0d800` (the "Buttons fade while riding" part), `index.html`.

### Upstream code (verbatim, `git show 9b0d800 -- index.html`)

```diff
@@ -51,6 +51,12 @@
     border-radius: 999px; padding: 7px 13px; cursor: pointer; backdrop-filter: blur(6px); white-space: nowrap; }
   #place button:hover, #ctl button:hover { background: rgba(20,16,12,.7); }
   #place button.on, #ctl button.on { background: rgba(255,255,255,.3); border-color: #fff; }
+  /* While you ride and leave the mouse alone, the buttons fade away. The settings cog stays, faintly, so you know where they went:
+     move the mouse or tap the screen and they all come back. */
+  #place, #ctl > * { transition: opacity .35s, background-color .35s, border-color .35s; }
+  body.nocursor #place, body.nocursor #ctl > :not(#menubtn) { opacity: 0; pointer-events: none; transition-duration: 1.2s; }
+  body.nocursor #menubtn { opacity: .45; background: transparent; border-color: transparent; transition-duration: 1.2s; }
+  body.nocursor:has(#place :focus-visible, #ctl :focus-visible) #place, body.nocursor:has(#place :focus-visible, #ctl :focus-visible) #ctl > * { opacity: 1; pointer-events: auto; }
   /* Devices: how you are connected. One chip with a dot per device, opening a panel with a line and a button for each. */
   .dd { display: inline-block; box-sizing: border-box; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; border: 1px solid rgba(255,255,255,.6); vertical-align: 1px; }
   .dd.ok { background: #6fd6ae; border-color: #6fd6ae; } .dd.warn { background: #ffb347; border-color: #ffb347; }
@@ -2845,11 +2870,12 @@ if (COTS) {
 }
 addEventListener('keydown', e => { const b = document.querySelectorAll('#wx button')[+e.key - 1]; if (b) setWeather(b.dataset.w); });   // number keys follow the buttons, left to right
 
-// The pointer gets out of the way: once you are riding and the mouse has been still for three seconds it hides, and any movement brings it back.
+// The pointer and the buttons get out of the way: once you are riding and the mouse has been still for three seconds they hide
+// (all but a faint settings cog), and any movement, a tap or a key brings them back.
 { let still = null;
-  const idle = () => { if (st.v > 1 && !st.stopped && !document.querySelector('#menu:not([hidden]), #devices:not([hidden]), #help:not([hidden]), #places:not([hidden]), #log:not([hidden]), #grp:not([hidden])')) document.body.classList.add('nocursor'); else still = setTimeout(idle, 3000); };
+  const idle = () => { if (st.v > 1 && !st.stopped && !document.querySelector('#menu:not([hidden]), #devices:not([hidden]), #help:not([hidden]), #places:not([hidden]), #log:not([hidden]), #grp:not([hidden]), #workouts:not([hidden]), #done:not([hidden])')) document.body.classList.add('nocursor'); else still = setTimeout(idle, 3000); };
   const moved = e => { if (e.type === 'mousemove' && !e.movementX && !e.movementY) return; document.body.classList.remove('nocursor'); clearTimeout(still); still = setTimeout(idle, 3000); };
-  addEventListener('mousemove', moved); addEventListener('mousedown', moved); still = setTimeout(idle, 3000);
+  addEventListener('mousemove', moved); addEventListener('pointerdown', moved); addEventListener('keydown', moved); still = setTimeout(idle, 3000);
 }
 
 /* ---------- cockpit ---------- */
```

## What we have (origin/main `1070d06`)

- `src/ui/menu.ts` L93–110 `initIdlePointer()`: panels `['menu','devices','help','places','log','title','done']`, a `MutationObserver` that drops `nocursor` when a panel opens by key/voice/phone, listens to `mousemove` and `mousedown` only.
- `src/styles/app.css` L141 `body.nocursor, body.nocursor * { cursor: none !important; }`; L219 already fades `#place`/`#ctl` but only in `body.stream`.
- `index.html` L26 `#place`, L29 `#ctl`, L32 `#menubtn` (cog).
- `e2e/pointer.spec.ts` covers the class toggling.

## Target files

| File | New / change | What |
|---|---|---|
| `src/styles/app.css` | change | Add the four rules below; drop the now-redundant `body.stream.nocursor #place, body.stream.nocursor #ctl { opacity: 0; }` part of L219 (keep the `transition` only if still needed: the new rule covers it). |
| `src/ui/menu.ts` | change | `initIdlePointer`: listen to `pointerdown` instead of `mousedown`, and add `keydown` (a key brings the buttons back). Add `'grp'` only if plan 22/M8 has a panel id of that name: ours has none — leave the list. |
| `e2e/pointer.spec.ts` | change | New test (below). |

CSS (tokens only; `transparent` is a keyword, allowed by DESIGN rule 1):

```css
/* riding with the mouse left alone: the buttons fade away, the cog stays faintly so you know where they went */
#place, #ctl > * { transition: opacity .35s, background-color .35s, border-color .35s; }
body.nocursor #place, body.nocursor #ctl > :not(#menubtn) { opacity: 0; pointer-events: none; transition-duration: 1.2s; }
body.nocursor #menubtn { opacity: .45; background: transparent; border-color: transparent; transition-duration: 1.2s; }
body.nocursor:has(#place :focus-visible, #ctl :focus-visible) :is(#place, #ctl > *) { opacity: 1; pointer-events: auto; }
```

## Steps

1. CSS as above in `app.css` next to L141.
2. `menu.ts`: `addEventListener('pointerdown', moved); addEventListener('keydown', moved as any)` — `moved` takes `MouseEvent`; widen to `Event` and keep the `movementX` guard only for `mousemove`.
3. Check the remote's Devices chip dot (`#dd-phone`, inserted by `public/remote-laptop.js` into `#devbtn`) fades with its parent (it does: it is inside a `#ctl` child).
4. `npm run verify`.

## Tests

- **e2e** `pointer.spec.ts`: ride (`window.ride.v = 8`), wait for `nocursor`; expect `#course` to have CSS `opacity` `0` (poll with `toHaveCSS('opacity', '0')`), `#menubtn` opacity `0.45`; press `Shift` → `nocursor` gone and `#course` opacity back to `1`.
- `e2e/design.spec.ts` keeps rule 1 (no raw colours).
- No unit test: no new logic beyond event wiring.

## DESIGN.md

No new token. Add to the controls section: "While riding with the mouse still, `#place` and `#ctl` fade out except the cog (opacity .45, no chip); any move, tap or key restores them."

## Risks

- `pointer-events: none` on hidden buttons: a tap on a touch screen first lands on the canvas (look-around starts) — upstream accepts that; `pointerdown` on `window` fires first and restores the buttons, so the second tap works.
- `keydown` restoring the buttons means power keys (↑ ↓) also reveal them. Acceptable (upstream identical).

## Acceptance

`npm run verify` green.
