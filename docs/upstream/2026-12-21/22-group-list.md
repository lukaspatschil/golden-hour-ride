# 22 Group list (rider list with gaps and power, "You rode with" line)

**Effort: S** (one small pure helper, one DOM list, one done-screen line, carry `w` through `peers.ts`; no server change)

**Recommendation: maybe.** Our HUD already shows the rider count and the nearest gap ahead and behind, name tags and the
minimap show who is where, and the jersey colours exist. What is new is a per-rider list with each rider's power, and a
"You rode with A and B" line on the summary. Both are cheap and harmless, but nice to have, not needed.

## Goal

While riding with others, show a small panel at the top left: one row per live rider (you included) with a dot in their
jersey colour, their name, their power in W, and under it the gap in seconds ("12 s ahead", "beside you", "connection
lost"). On the done screen, name who you rode with.

## Upstream commit

`c65d23a` "Ride together: up to eight friends on one course, by a private link" (jamiemarsland/golden-hour-ride),
file `together.js`.

### Upstream code (verbatim)

Colours, `gapWords`, `names`:

```js
export const COLOURS = ['#e8503f', '#3f8ff0', '#43b55a', '#f3c733', '#b26be0', '#ff8fc4', '#22bdb4', '#f4f1ea'];
const SEND_MS = 1000, STALE_MS = 6000, GONE_MS = 25000, JUMP = 120, SLACK = 2.5;

export const gapWords = (gap, v, mine, len) => {           // gap in metres, plus when they are up the road
  const t = Math.round(Math.abs(gap) / Math.max(1.5, gap > 0 ? mine : v)), way = gap > 0 ? ' ahead' : ' behind', laps = Math.floor(Math.abs(gap) / len);
  if (laps) return laps + (laps > 1 ? ' laps' : ' lap') + way;
  return t < 1 ? 'beside you' : (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')) + way;
};
export const names = list => list.length < 2 ? list[0] || '' : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
```

List rendering:

```js
  const drawList = all => {
    const rows = [{ me: true, slot: me.slot, name: me.name, pos: me.pos, w: st.power }, ...all.map(f => ({ ...f, pos: f.shown }))];
    rows.sort((a, b) => me.together ? (b.me ? 1 : 0) - (a.me ? 1 : 0) || a.slot - b.slot : b.pos - a.pos);
    const el = (t, text) => { const e = document.createElement(t); if (text !== undefined) e.textContent = text; return e; };
    const out = rows.map(r => {
      const row = el('div'), dot = el('i'), say = r.me ? (!me.on && me.together && all.length ? (st.stopped ? 'stopped' : 'pedal to rejoin the group') : '') : !fresh(r) ? 'connection lost' : r.stop ? 'stopped' : !r.on ? 'not pedalling' : r.pack ? '' : gapWords(r.pos - me.pos, r.v, st.v, LEN);
      dot.style.background = COLOURS[r.slot] || 'transparent'; row.append(dot, el('b', r.name + (r.me ? ' (you)' : '')), el('span', Math.round(r.w) + ' W')); if (say) row.append(el('small', say)); return row; });
    if (me.fails > 2) out.push(el('p', 'Lost the group. Trying again…')); else if (!all.length) out.push(el('p', 'Waiting for your friends'));
    $('grp-list').replaceChildren(...out); $('grp-list').hidden = false;
  };
```

Its CSS:

```css
  #grp-list { position: fixed; top: 64px; left: 18px; min-width: 190px; max-width: 260px; box-sizing: border-box; padding: 9px 13px 10px; border-radius: 14px; background: rgba(20,16,12,.5); backdrop-filter: blur(4px); color: #fff; font-size: 13px; line-height: 1.3; font-variant-numeric: tabular-nums; text-shadow: 0 1px 6px rgba(0,0,0,.5); pointer-events: none; }
  #grp-list[hidden], body.clean #grp-list, body.clean #grp-tags, body:has(#loading) #grp-list, body:has(#places:not([hidden])) #grp-list, body.grp #newcourse { display: none; }
  #grp-list div { display: grid; grid-template-columns: 10px 1fr auto; gap: 0 8px; align-items: center; padding: 3px 0; } #grp-list i { width: 10px; height: 10px; border-radius: 50%; }
  #grp-list b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #grp-list small { grid-column: 2 / 4; font-size: 11px; opacity: .8; } #grp-list p { margin: 4px 0 0; font-size: 12px; color: #ffcf8f; }
  body.stream #grp-list { top: 142px; }
  @media (max-width: 1240px) { body.work #grp-list { top: 264px; } }
  @media (max-width: 700px) { #ctl .long { display: none; } #ctl .short { display: inline; } #grp-list { max-width: 200px; min-width: 150px; } }
```

Done-screen group line:

```js
  const line = document.createElement('div'); line.id = 'd-group'; line.hidden = true; $('d-work').after(line);
```

```js
    result: () => { const n = [...me.met].filter(([, s]) => s > 20).map(([k]) => k); line.hidden = !n.length; line.textContent = n.length ? 'You rode with ' + names(n) : ''; } };
```

```css
  #done #d-group { margin: -6px 0 18px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.18); font-size: 14px; }
```

## What we already have (checked on origin/main)

| Upstream piece | Ours |
|---|---|
| rider colours `COLOURS[slot]` | `--jersey-1..6` in `src/styles/tokens.css`, chosen per profile; used by `scene/riders.ts`, `#tags .jN`, minimap (`src/ui/minimap.ts`) |
| name tags `#grp-tags` | `src/ui/name-tags.ts` (nearest 3, hidden in `body.clean`) |
| gap to others | `#h-peers` in `src/ui/hud.ts`: count plus nearest gap ahead/behind **in metres**, via `nearestGaps` (`src/core/opponents.ts`) |
| gap in seconds | `gapSecs` and `gapText` in `src/core/gap-text.ts` (same 1.5 m/s floor as upstream) |
| stale / gone | `status()` in `src/net/peers.ts` (5 s / 30 s) |
| power of others | **sent but dropped.** `encodePos`/`decodePos` carry `w` (0–3000, clamped), but `ingest` does not keep it in `Peer`, and `LiveRider` has no `w` |
| "You rode with" | nothing |
| per-rider list | nothing |

So the list and the done line are new; colours, tags and gap maths are not.

## Deliberately not ported

* **Relay transport** (`remote/server/index.ts`): we use self-hosted Supabase Realtime. group-riding.md "Alternative A".
* **Private session links, invite panel `#grp`, "Ride together" button**: group-riding.md "Nicht-Ziele" (Session-Links,
  Einladungen) and "Alternative I". Our "Bei X starten" covers joining.
* **"Keep us together" (`pack`, `me.together`, "pedal to rejoin the group")**: "Nicht-Ziele" („Gruppe zusammenhalten“).
* **`COLOURS` array and slots**: we keep the six jersey tokens; a rider's colour comes from their profile, not a slot.
* **"N laps ahead"**: our positions are wrapped to the loop and the gap is taken modulo the loop (`signedGap`,
  group-riding.md "Live-Mitfahrer"), so a lap up looks like level. Supporting it needs a lap count or unwrapped distance
  in `pos`. Not worth it for a handful of friends; the `laps` branch is dropped.
* **"stopped" / "not pedalling"**: we do not send that state; a rider who stops stops sending and goes stale, shown as
  "connection lost". Good enough.
* **"Lost the group. Trying again…" / "Waiting for your friends"**: the list only shows when someone is on the road, and
  channel errors go to diag (`src/net/live.ts`).

## Power: no schema change

`w` is already in the `pos` broadcast (group-riding.md "Live-Mitfahrer", `src/net/peers.ts` `Pos`). Broadcasts are never
stored in Postgres, so nothing in `supabase/` changes. We only keep it on receipt:

* `Peer` gets `w: number`; `ingest` copies `m.w`.
* `LiveRider` (`src/core/opponents.ts`) gets `w: number`; `liveRiders()` in `src/net/live.ts` fills it from the peer.

## Target files

New:
* `src/ui/group-list.ts` (DOM; `updateGroupList(...)`)
* `src/ui/group-list.test.ts` is not needed if the logic lives in a pure helper; see below.

Changed:
* `src/core/gap-text.ts`: add `gapWords(gap, myV, theirV)` and `names(list)` (pure).
* `src/core/gap-text.test.ts`: tests for both.
* `src/net/peers.ts` (+ `peers.test.ts`): `w` on `Peer`.
* `src/core/opponents.ts` (+ test fixtures that build `LiveRider`): `w` on `LiveRider`.
* `src/net/live.ts`: pass `w`; count seconds spent within 50 m of each rider for the done line.
* `src/ui/hud.ts`: call `updateGroupList` in the 4 Hz tick.
* `src/ui/done.ts`: fill `#d-group`.
* `index.html`: `<div id="grp-list" hidden aria-live="off"></div>` and `<div id="d-group" hidden></div>` after `#d-laps`.
* `src/styles/app.css`: list and done-line CSS with tokens.
* `DESIGN.md`: one entry for the group list.
* `e2e/multiplayer.spec.ts`: list assertions.

## Steps

1. **`gapWords` and `names` in `src/core/gap-text.ts`**, built on what is there, no laps:

   ```ts
   /** A live rider's gap in words: "12 s ahead", "1:05 behind", "beside you". gap in m, plus when they are up the road. */
   export const gapWords = (gap: number, myV: number, theirV: number): string => {
     const t = Math.round(Math.abs(gapSecs(gap, myV, theirV)));
     return t < 1 ? 'beside you' : (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')) + (gap > 0 ? ' ahead' : ' behind');
   };
   /** "A", "A and B", "A, B and C". */
   export const names = (list: readonly string[]): string => list.length < 2 ? list[0] ?? '' : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);
   ```

2. **Keep power**: `w` on `Peer` (from `ingest`) and on `LiveRider` (from `liveRiders`). Their speed `spd` is needed by
   `gapWords` too, so add `spd` to `LiveRider` as well.
3. **`src/ui/group-list.ts`**: rows = me (`st.power`, "(you)") plus `liveRiders()`, sorted by position along the road
   (ahead first, by `signedGap`). Each row: `<i class="jN">`, `<b>` name (textContent only, names are untrusted),
   `<span>` "N W", `<small>` `gapWords(...)` or "connection lost" when stale. `replaceChildren` as upstream. Hidden when
   nobody else is on the road. Called from `updateHud` (already throttled to 4 Hz).
4. **Rode-with**: in `live.ts` keep `met: Map<uid, seconds>`; in the once-a-second send tick add 1 s for every live rider
   within 50 m. `stopRide()` writes "You rode with " + `names(...)` of those over 20 s into `#d-group`. Reset in
   `resetNumbers()` via an `st.groupReset?.()` hook, like the lap/pacer hooks.
5. **CSS** with tokens (below); hidden in `body.clean`, like `#tags`.
6. **Overlap check**: the list sits top left under the stream overlay (`body.stream`); check against `#work` and the
   menu at 1240 px and 700 px widths, as upstream does with its media queries.
7. **`#h-peers` stays** (it is the compact view and fits the HUD row); optionally drop the metre gaps from it later if
   the list makes them redundant. Not part of this plan.

## Tests

Unit (Vitest; `src/core/gap-text.ts` and `src/net/peers.ts` are pure, keep 90 % coverage):
* `gapWords`: ahead uses my speed, behind uses theirs; 1.5 m/s floor at standstill; `< 1 s` → "beside you"; 99 s vs
  100 s switches to `1:40`; negative gap → "behind".
* `names`: `[]` → `''`, one, two ("A and B"), three ("A, B and C").
* `peers.ingest` keeps `w`; a dropped (old `seq`) message keeps the previous `w`.
* `liveRiders` returns `w` and `spd` (existing live tests with a fake peer).

E2E (Playwright, project `net`, `e2e/multiplayer.spec.ts`, real local Supabase via `npm run verify:net`):
* After B joins A: `#grp-list` is visible in both, has 2 rows, B's row for A shows a name, a number followed by " W",
  and a gap text matching `/beside you|\d+ s (ahead|behind)/`.
* `body.clean` hides it.
* After A's network goes (existing CUJ 3 part): A's row says "connection lost".
* Stop B after riding next to A for > 20 s: `#d-group` reads "You rode with <A's name>".
* `e2e/multiplayer-gate.spec.ts` (signed out / no server): `#grp-list` stays hidden.

## DESIGN.md impact

Map upstream's hard-coded colours to existing tokens, no new colour tokens:

| Upstream | Token |
|---|---|
| `#ffcf8f` (status line) | `--c-accent` |
| `rgba(20,16,12,.5)` (panel) | `--panel-bg-45` (nearest; matches the HUD's lighter panels) |
| `blur(4px)` | `--blur-5` |
| `rgba(0,0,0,.5)` text shadow | `--shadow-55` |
| `rgba(255,255,255,.18)` done-line rule | `--white-18` |
| rider colours `COLOURS[]` | `--jersey-1..6` via a `.jN` class, like `#tags .jN` and `#online .jN` |

Add a short "Group list" entry to DESIGN.md: where it sits, that it is hidden in clean mode, that rider dots use the
jersey tokens, and that names are text only.

## Risks

* **Screen clutter**: one more panel on top of HUD, minimap, tags and stream overlay. Mitigate: hidden in clean mode,
  max 8 rows (`MAX_RIDERS`), check the narrow layouts.
* **Power is self-reported**: anyone signed in can send any `w` (accepted in group-riding.md "Nicht-Ziele"); it is
  clamped to 0–3000 already.
* **Slider riders**: their W is a slider value, not a trainer; `src` is in the message, the row could add "(slider)".
  Left out to keep it small.
* **Lapped riders read as close**: known limit, see "Not ported".

## Acceptance

`npm run verify` passes (lint, types, unit tests with coverage, e2e), plus `npm run verify:net` for the multiplayer spec.
