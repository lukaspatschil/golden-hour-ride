# 04 Hide idle pointer
Recommendation: adopt. Effort: S.

## Goal
While you ride, the mouse pointer hides after 3 s without movement. Any move or click brings it back. It never hides while a panel is open or the ride is stopped.

## Upstream commits
- `87c7b2c` Hide the pointer once you are riding and the mouse has been still for three seconds

## Upstream code (verbatim, 4ca39d8)
`upstream 4ca39d8:index.html L219–219`
```css
  body.nocursor, body.nocursor * { cursor: none !important; }      /* riding, and the mouse left alone for a few seconds */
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

Upstream L165 also fades the streaming view on `nocursor`; we have no streaming view, skip it.

## Target files
| Path | New/changed | What |
|---|---|---|
| `src/ui/menu.ts` | changed | add `initIdlePointer()` next to `setClean` (L44), called from `initMenu()` |
| `src/styles/app.css` | changed | `body.nocursor` rule next to `body.clean { cursor: none; }` (L91) |
| `e2e/smoke.spec.ts` or new `e2e/pointer.spec.ts` | new test | see Tests |

## Steps
1. `src/styles/app.css` after L91: `body.nocursor, body.nocursor * { cursor: none !important; }`.
2. `src/ui/menu.ts`: copy the upstream block as a function. Type `still` as `ReturnType<typeof setTimeout> | undefined`, `moved = (e: MouseEvent) => …`. `st.v`, `st.stopped` map 1:1 (`src/state.ts`). Panel IDs `#menu #devices #help #places #log` all exist in our `index.html`.
3. Call it once from `initMenu()` (after L77). No new state, no storage.

## Tests
- No pure logic; no unit test.
- e2e (`e2e/pointer.spec.ts`): `page.clock.install()` before goto is not usable with the render loop; instead goto `/`, `waitForFirstFrame`, `page.mouse.move(100,100)`, then `expect(page.locator('body')).toHaveClass(/nocursor/, { timeout: 6000 })`; `page.mouse.move(200,200)` → class gone. With `#menu` open (`#menubtn` click) wait 4 s → no `nocursor`. Keep it out of the gate if it adds >8 s; otherwise in.

## DESIGN.md impact
None. No colours.

## window.ride / DOM IDs
None. New body class `nocursor` only.

## Roadmap conflicts
- M7 title screen overlay: add its ID to the selector so the pointer stays while it shows.
- M6b minimap: no conflict (not interactive).
- 06 look-around sets `cursor: grab` on `#c`; `!important` here wins, which is wanted (a mouse-down clears `nocursor` first anyway).

## Risks
- `!important` overrides every cursor; fine because any mouse event clears it.
- Synthetic `mousemove` with zero movement (Chrome fires one on scroll/layout) is ignored by design.

## Acceptance
- `npm run verify` passes.
- Manual: ride, leave mouse 3 s → pointer gone; move → back; open menu → never hides.
