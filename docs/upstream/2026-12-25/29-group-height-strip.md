# 29 Height strip in the group list (add-on to plan 22)

**Effort: S** · **Recommendation: maybe (with or after plan 22).** Not a feature of its own: upstream added a slim height profile of one lap to the top of its rider list, with every rider as a dot in their jersey colour. It only makes sense once plan 22's `#grp-list` exists. The race part of the same upstream commit is skipped (see the README).

## Goal

At the top of the group list (plan 22), a 34 px high canvas: the course's height profile over one lap (97 samples), filled faintly, outlined, and each live rider (you included, drawn last, a bit bigger with a white ring) as a dot at their position along the lap, at the profile's height there. Redrawn with the list (every 0.4 s).

## Upstream

`9b0d800`, `together.js` (`drawMap`, used by `drawList` with `rc = null`; the race variant with start/finish is not ported).

### Upstream code (verbatim)

CSS:

```css
  #grp-list canvas { display: block; width: 100%; height: 34px; margin: 2px 0 6px; } #grp-list h4 { margin: 0 0 6px; font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; opacity: .85; } #grp-list div.done b { color: #ffcf8f; }
```

Map:

```js
  // a slim picture of the road ahead: the race from start to finish, or else one lap, with everyone on it as a coloured dot
  const map = document.createElement('canvas'), mctx = map.getContext('2d'), prof = { key: '' };
  const drawMap = (rc, rows) => {
    const w = Math.max(150, $('grp-list').clientWidth - 26), h = 34, dpr = Math.min(2, devicePixelRatio || 1), from = rc ? rc.from : 0, len = rc ? rc.dist : LEN, key = from + ':' + len;
    if (map.width !== Math.round(w * dpr)) { map.width = Math.round(w * dpr); map.height = h * dpr; }
    if (prof.key !== key) { prof.key = key; prof.y = []; for (let i = 0; i <= 96; i++) prof.y.push(at(from + len * i / 96, mp).p.y); prof.lo = Math.min(...prof.y); prof.hi = Math.max(prof.lo + 12, ...prof.y); }
    const X = f => 4 + Math.max(0, Math.min(1, f)) * (w - 8), Y = f => { const i = Math.max(0, Math.min(96, f * 96)), a = Math.floor(i), b = Math.min(96, a + 1), y = prof.y[a] + (prof.y[b] - prof.y[a]) * (i - a); return h - 5 - (y - prof.lo) / (prof.hi - prof.lo) * (h - 12); };
    const c = mctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.beginPath(); c.moveTo(X(0), h); for (let i = 0; i <= 96; i++) c.lineTo(X(i / 96), Y(i / 96)); c.lineTo(X(1), h); c.closePath(); c.fillStyle = 'rgba(255,255,255,.1)'; c.fill();
    c.beginPath(); for (let i = 0; i <= 96; i++) c[i ? 'lineTo' : 'moveTo'](X(i / 96), Y(i / 96)); c.strokeStyle = 'rgba(255,255,255,.38)'; c.lineWidth = 1; c.stroke();
    if (rc) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(X(1) - 0.5, Y(1) - 9, 1, 9); }      // the finish
    const at01 = p => rc ? p / len : mod(p) / LEN;
    for (const r of rows.slice().sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0))) {
      const f = at01(r.pos), x = X(f), y = Y(Math.max(0, Math.min(1, f))) - 1;
      c.beginPath(); c.arc(x, y, r.me ? 4.2 : 3.4, 0, Math.PI * 2); c.fillStyle = COLOURS[r.slot] || '#fff'; c.fill();
      c.lineWidth = r.me ? 1.6 : 1; c.strokeStyle = r.me ? '#fff' : 'rgba(20,16,12,.7)'; c.stroke();
    }
    return map;
  };
```

Used in the list:

```js
    $('grp-list').replaceChildren(drawMap(null, rows.map(r => ({ ...r, pos: r.pos }))), ...out); $('grp-list').hidden = false;
```


The same commit also changed `gapWords` (plan 22 quotes the old version): "12 s ahead **of you**", "12 s behind **you**". Take this version when building plan 22's list:

```js
export const gapWords = (gap, v, mine, len) => {           // gap in metres, plus when they are up the road
  const t = Math.round(Math.abs(gap) / Math.max(1.5, gap > 0 ? mine : v)), way = gap > 0 ? ' ahead' : ' behind', laps = Math.floor(Math.abs(gap) / len);
  if (laps) return laps + (laps > 1 ? ' laps' : ' lap') + way;
  return t < 1 ? 'beside you' : (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')) + way + (gap > 0 ? ' of you' : ' you');
};
export const nth = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
```

## What we have

- Plan 22 (not on main) builds `#grp-list` from M8's live riders (`src/net/peers.ts`, `LiveRider { uid, name, jersey, s, stale }` in `src/core/opponents.ts` L14).
- Heights along the road: `route.at(s, out).p.y` (`src/course/route.ts`); course length `o.len` / `L`.
- Jersey colours: tokens `--jersey-1` … `--jersey-6` (DESIGN.md "Jerseys").
- The minimap already reads tokens for canvas drawing (`src/ui/minimap.ts`): reuse that helper.

## Target files

| File | New / change | What |
|---|---|---|
| `src/ui/group-strip-math.ts`, `.test.ts` | new | Pure: `profile(heightAt, len, n = 96)` → `{ y: number[], lo, hi }` with `hi ≥ lo + 12`; `xOf(f, w)`, `yOf(f, prof, h)` (linear interpolation between samples, as upstream `Y`); `frac(s, len)` (wrap into 0..1). |
| `src/ui/group-list.ts` (plan 22's file) | change | Prepend the canvas; draw with tokens (`--white-10` fill, `--white-35` line, `--jersey-N` dots, `--c-white` ring for you, `--panel-bg-70` ring for others). Cache the profile per course. |
| `src/styles/app.css` | change | `#grp-list canvas { display: block; width: 100%; height: 34px; margin: 2px 0 6px; }` |
| `e2e/multiplayer.spec.ts` | change | With two fake live riders, `#grp-list canvas` is visible and has width > 0. |

## Steps

1. Pure maths + tests.
2. Canvas in plan 22's list; colours read once via `getComputedStyle`.
3. CSS, e2e, `npm run verify`.

## Tests

- **Vitest** `group-strip-math.test.ts`: flat course → `hi − lo === 12`; `yOf` at a sample equals that sample's y mapped into the strip; `frac(-1, 100)` → 0.99; `xOf` clamps to [4, w − 4].
- **e2e** as in the table.

## DESIGN.md

No new tokens (upstream's `rgba(255,255,255,.1)`, `.38`, `.55` → `--white-10`, `--white-35`, `--white-60`; `rgba(20,16,12,.7)` → `--panel-bg-70`).

## Risks

- Canvas drawn every 0.4 s: cheap (≤ 9 riders, 97 points).
- Our live positions wrap per lap like upstream's `mod(p)`, so a rider a lap ahead shows at the same place (fine: the list's gap text already says it, and plan 22 drops "N laps ahead").

## Acceptance

`npm run verify` green.
