# 06 Look around
Recommendation: adopt (drag on the picture). Phone look buttons/pad: later, with the relay. Effort: M.

## Goal
Hold and drag on the picture (mouse or finger) to turn your head: up to about 120° left or right, some way up and down. The handlebars stay facing the road, as on a real bike. Let go and the view eases back to the road. A drag is not a click, so it does not close panels or bring hidden info back.

## Upstream commits
- `165b7a3` Look around: drag on the picture to turn your head; the bike stays facing the road
- Later (need the unhosted relay): `2ffdaf6` Phone remote: Look left and Look right (glance); `1ff1ecc` Phone remote: a look pad

## Upstream code (verbatim, 4ca39d8)
`upstream 4ca39d8:index.html L10–10`
```css
  canvas#c { display: block; width: 100vw; height: 100vh; touch-action: none; cursor: grab; } canvas#c.looking { cursor: grabbing; }
```

`upstream 4ca39d8:index.html L2786–2809`
```js
const rig = new THREE.Group();
rig.position.set(0, -0.33, -0.5);
// The bike rides on the body, not the head: the body faces up the road, and the camera is the head on top of it, free to
// turn. So looking round leaves the handlebars where they are, as it would on a real bike.
const body = new THREE.Group(); scene.add(body); body.add(rig);

/* ---------- look around ----------
   Hold and drag on the picture (a finger on a touch screen) to turn your head: about 120 degrees either way, and some way
   up and down. Let go and the view eases back to the road. */
const gaze = { yaw: 0, pitch: 0, held: false, x: 0, y: 0, id: -1, moved: 0, glance: 0, left: 0, far: null };   // far: where the phone's look pad is asking you to look, and when it last said so   // glance: a look to one side asked for by the phone, and how long is left of it
{
  const cv = $('c'), YAW = 2.1, UP = 0.75, DOWN = 0.55;
  cv.addEventListener('pointerdown', e => { if (e.button) return; gaze.glance = 0; gaze.far = null; gaze.held = true; gaze.id = e.pointerId; gaze.x = e.clientX; gaze.y = e.clientY; gaze.moved = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('looking'); });
  cv.addEventListener('pointermove', e => {
    if (!gaze.held || e.pointerId !== gaze.id) return;
    const k = 2.4 / innerWidth, dx = e.clientX - gaze.x, dy = e.clientY - gaze.y; gaze.x = e.clientX; gaze.y = e.clientY; gaze.moved += Math.abs(dx) + Math.abs(dy);
    gaze.yaw = Math.max(-YAW, Math.min(YAW, gaze.yaw + dx * k));              // drag the picture, as on a map: pull it right to see what is to the left
    gaze.pitch = Math.max(-DOWN, Math.min(UP, gaze.pitch + dy * k));
  });
  const drop = e => { if (e.pointerId !== gaze.id) return; gaze.held = false; cv.classList.remove('looking'); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('click', e => { if (gaze.moved > 6) e.stopImmediatePropagation(); }, true);   // a drag is not a click: it must not close panels or bring the screen back
}
const UP_AXIS = new V3(0, 1, 0);
```

`upstream 4ca39d8:index.html L4997–4997`
```js
  body.position.copy(camera.position); body.quaternion.copy(camera.quaternion);          // the bike stays facing the road
```

`upstream 4ca39d8:index.html L5002–5003`
```js
  else if (!gaze.held) { const k = Math.min(1, dt * 3.2); gaze.yaw -= gaze.yaw * k; gaze.pitch -= gaze.pitch * k; if (Math.abs(gaze.yaw) + Math.abs(gaze.pitch) < 0.0005) gaze.yaw = gaze.pitch = 0; }
  if (gaze.yaw || gaze.pitch) { camera.rotateOnWorldAxis(UP_AXIS, gaze.yaw); camera.rotateX(gaze.pitch); }   // then the head turns
```

Laptop side of the later phone step (small, so quoted here). Do not build it now.
`upstream 4ca39d8:index.html L4676–4678`
```js
  st.gaze = gaze; st.glance = side => { gaze.glance = side === 'right' ? -1 : 1; gaze.left = 2.2; return side === 'right' ? 'Looking right' : 'Looking left'; };   // from the phone: look over one shoulder for a couple of seconds
  // from the phone's look pad: degrees left (plus) or right, and up (plus) or down; null when the thumb lifts
  st.lookTo = (yaw, pitch) => { if (yaw === null) { gaze.far = null; return; } gaze.glance = 0; gaze.far = { yaw: Math.max(-2.1, Math.min(2.1, yaw * Math.PI / 180)), pitch: Math.max(-0.55, Math.min(0.75, pitch * Math.PI / 180)), at: performance.now() }; };
```

`upstream 4ca39d8:index.html L4999–5001`
```js
  if (gaze.far && performance.now() - gaze.far.at > 2500) gaze.far = null;          // the phone went quiet without saying it had let go: come back to the road
  if (gaze.far && !gaze.held) { const k = Math.min(1, dt * 5); gaze.yaw += (gaze.far.yaw - gaze.yaw) * k; gaze.pitch += (gaze.far.pitch - gaze.pitch) * k; }   // glide to where the thumb is: the news comes in steps, the view should not
  else if (gaze.glance && !gaze.held) { gaze.left -= dt; const k = Math.min(1, dt * 4.5); gaze.yaw += (gaze.glance * 1.05 - gaze.yaw) * k; gaze.pitch -= gaze.pitch * k; if (gaze.left <= 0) gaze.glance = 0; }   // a glance: round to about 60 degrees, hold, then back as usual
```

`upstream 4ca39d8:remote/remote-laptop.js` (phone actions `glance:left|right` and `look:<yaw>:<pitch>|off`, relay `ACTION` regex in `remote/server/index.ts` L6 accepts them):
```js
    'glance:left': () => ride().glance ? ride().glance('left') : null, 'glance:right': () => ride().glance ? ride().glance('right') : null,
  // look:-40:12 (degrees left or right, up or down) while a thumb is on the phone's pad; look:off when it lifts. Only the first is announced.
  let looking = false;
  const look = a => { const m = /^look:(off|(-?\d+):(-?\d+))$/.exec(a); if (!m || !ride().lookTo) return undefined;
    if (m[1] === 'off') { ride().lookTo(null); looking = false; return ''; }
    ride().lookTo(+m[2], +m[3]); const first = !looking; looking = true; return first ? 'Looking around · from your phone' : ''; };
```
The phone UI (`remote/remote.html` L28–29, L64–67, L125–160: look buttons and a thumb pad that sends `look:` six times a second) is not quoted; take it from `4ca39d8:remote/remote.html` when the relay is hosted.

Upstream-only parts to drop: `hudEdge` guards (L4587, L5066) — we do not clamp the HUD to the bars; `st.game` lines in the tick; `gaze.glance`/`gaze.far` fields until the phone step.

## Target files
| Path | New/changed | What |
|---|---|---|
| `src/core/gaze.ts` | new | pure: `createGaze()`, `dragGaze(g, dx, dy, width)` (clamp YAW 2.1, UP 0.75, DOWN 0.55, k = 2.4/width), `easeGaze(g, dt)` (k = min(1, dt·3.2), snap to 0 under 0.0005) |
| `src/core/gaze.test.ts` | new | unit tests |
| `src/scene/cockpit.ts` | changed | `build(scene)` puts `rig` in a `body` group in the scene instead of `camera.add(rig)` (L10–12); `createView(camera, road, gaze)` copies camera pose to `body` after `rotateZ(-lean)` (L64), then eases and applies the gaze |
| `src/ui/look.ts` | new | pointer handlers on `#c` (upstream L2797–2808), sets `st.gaze` |
| `src/main.ts` | changed | `cockpit.build(scene)` (L87); create gaze, pass to `createView` (L123) and `initLook` |
| `src/state.ts` | changed | `gaze?: { yaw: number; pitch: number; held: boolean }` |
| `src/styles/app.css` | changed | L3: `touch-action: none; cursor: grab;` and `canvas#c.looking { cursor: grabbing; }` |
| `vitest.config.ts` | changed | `src/core/**` already in `PURE`; nothing to add |
| `e2e/look.spec.ts` | new | drag test |
| `README.md` | changed | one feature line, like upstream's |

## Steps
1. `src/core/gaze.ts`: state `{ yaw: 0, pitch: 0, held: false }`. `dragGaze` and `easeGaze` hold the maths from upstream L2801–2803 and L5002 (ease only when `!held`). No three.js import.
2. `src/scene/cockpit.ts` `build`: take `scene: THREE.Scene`; `const body = new THREE.Group(); scene.add(body); body.add(rig);` return `body` too. Keep `rig.position.set(0, -0.33, -0.5)`.
3. `createView(camera, road, body, gaze)`: in `follow`, after `camera.rotateZ(-lean)` (L64): `body.position.copy(camera.position); body.quaternion.copy(camera.quaternion); easeGaze(gaze, dt); if (gaze.yaw || gaze.pitch) { camera.rotateOnWorldAxis(UP_AXIS, gaze.yaw); camera.rotateX(gaze.pitch); }` with module `const UP_AXIS = new V3(0, 1, 0)`. Before the fov lines.
4. `src/ui/look.ts` `initLook(gaze)`: port upstream L2797–2808 (pointerdown/move/up/cancel, capture-phase `click` swallow when `moved > 6`). Keep `x, y, id, moved` local to the module. Register it in `main.ts` BEFORE `initMenu()` so the capture listener exists before `menu.ts` L60/L78 click handlers (capture runs first anyway; ordering is belt and braces). Set `st.gaze = gaze`.
5. CSS as in the table. `body.nocursor` from plan 04 still wins with `!important`.
6. `main.ts` L120: `?scenery=nobars` hides `bars.rig`; unchanged.
7. Help text in `index.html` "Riding": add "Drag on the picture to look around."

## Tests
- `src/core/gaze.test.ts`: drag right by width/2 → yaw = 1.2; huge drag clamps to ±2.1, pitch to +0.75/−0.55; `easeGaze` with held does nothing; without held after 2 s of 1/60 steps yaw is exactly 0; dt huge (k capped at 1) → 0 in one step.
- `e2e/look.spec.ts`: goto `/`, `waitForFirstFrame`; read `ride.lens().sunUv`; `page.mouse.move(cx,cy)`, `down()`, `move(cx-300, cy, {steps: 5})`; expect `ride.gaze.yaw < 0` (drag left → yaw negative) and `held` true; `up()`; poll until `ride.gaze.yaw === 0` within 5 s. Open the menu first and check it is still open after the drag (click swallowed). `pageErrors` empty.
- `e2e/frame.spec.ts`: unaffected. It checks `lens().time` advances and `speed > 0`; at rest gaze is 0, so the camera pose is the same as today. `e2e/smoke.spec.ts` luma check and screenshot of `#c` also see the rest pose. The lens rays (`src/scene/lens.ts` L104) now follow the head, intended.

## DESIGN.md impact
None. Cursor values only, no colours.

## window.ride / DOM IDs
- New `st.gaze` (read by tests; later by the phone). Later step adds `st.glance(side)` and `st.lookTo(yaw, pitch)` and the remote actions above; list them in the `src/state.ts` header then.
- `#c` gets class `looking` while dragging. `remote-hooks.spec.ts` only checks `#c` exists: unaffected.

## Roadmap conflicts
- M6b minimap (canvas bottom-left): drag must start on `#c`, not the minimap; fine since it is a separate element.
- M7 title screen overlay: covers `#c`, so no drag while it shows. Good.
- M8 live riders / opponents list: none.
- Phone look buttons/pad: blocked on the relay (Hetzner), see `docs/OPEN_ISSUES.md`.
- Plan 05 (cockpit meshes) touches the same file, different lines.

## Risks
- `touch-action: none` on `#c` stops pinch-zoom on touch screens; fine for a full-screen ride.
- Pointer capture plus the window-level click in `menu.ts` L60 (leave clean mode): a drag must not leave clean mode; the capture-phase swallow handles it, e2e should check it once with `body.clean`.
- Rain/dust/verge use `camera.position` only, unaffected by head turn.

## Acceptance
- `npm run verify` passes (gaze unit tests at 90 %, look.spec green, frame/smoke unchanged).
- Manual: drag left/right to ~120°, up/down; bars stay put; release eases back in ~1 s; a drag with the menu open keeps it open; a plain click still closes it.
