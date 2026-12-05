# 11 Devices survive a course change

Recommendation: **maybe** (trainer part: cheap, worth doing; phone part: defer until the relay is hosted). Effort: **S** (trainer), **S** (phone, later).

## Goal

Choosing another course (or season) reloads the page. Today the trainer drops and the rider must open Connect bike and press Reconnect. After this, the new page rejoins the trainer by itself where the browser allows it. The phone shifter keeps its pairing code for the life of the tab, so the phone carries on without a new scan.

## Do we already have this?

Partly. `src/devices/connection.ts` `DeviceConnection` already remembers the trainer (`memory` → `storage/prefs.ts` `loadTrainer`/`saveTrainer`, key `golden-hour-ride-trainer`) and `candidates()` (L70–78) lists permitted devices with the remembered one first via `navigator.bluetooth.getDevices`. `src/devices/trainer.ts` `btLabel()` (L61–68) then shows **Reconnect**, and the `#bt` click handler (L179–205) tries `candidates()` before the browser picker. `e2e/legacy-data.spec.ts` L20 checks the Reconnect label.

Missing: nothing runs on page load. A reload always needs one click. Upstream adds exactly that: a `pagehide` flag in `sessionStorage` and an automatic rejoin on the next page within 2 minutes. That is ~15 lines on top of what we have.

## Upstream commits

- `caa9493` Changing course no longer loses your devices: the trainer is rejoined as the new page arrives, and the phone keeps its pairing for the life of the tab

## Upstream code (verbatim, 4ca39d8)

`upstream 4ca39d8:index.html L3777–3783`

```js
async function knownTrainers() {
  const list = bike.known ? [bike.known] : [], last = lastTrainer();
  if (navigator.bluetooth.getDevices) {
    try { for (const d of await navigator.bluetooth.getDevices()) if (!list.includes(d)) (last && d.id === last.id ? list.unshift(d) : list.push(d)); } catch {}
  }
  return list;
}
```

`upstream 4ca39d8:index.html L3822–3843`

```js
// Choosing another course reloads the page, and a reload drops the trainer. So as the page goes, note that a trainer was
// connected; and as the next page arrives, go straight back to it, with no click where the browser allows that. Where it
// does not, Connect bike opens with one Reconnect button to press.
const REJOIN_KEY = 'golden-hour-ride-rejoin';
addEventListener('pagehide', () => { try { if (bike.dev) sessionStorage.setItem(REJOIN_KEY, Date.now()); } catch {} });
(async () => {
  let t = 0; try { t = +sessionStorage.getItem(REJOIN_KEY); sessionStorage.removeItem(REJOIN_KEY); } catch {}
  if (!t || Date.now() - t > 120000 || !navigator.bluetooth) return;
  const ask = () => { btLabel(); setDevices(true); $('ds-trainer').textContent = 'Press Reconnect to carry on'; };
  if (!navigator.bluetooth.getDevices) { ask(); return; }
  bike.busyJoin = true; $('ds-trainer').textContent = 'Reconnecting…'; $('devlabel').textContent = 'Reconnecting bike…';
  try {
    for (let go = 0; go < 3 && !bike.dev; go++) {            // the trainer may still be letting go of the last page, so try a few times
      if (go) await new Promise(r => setTimeout(r, 1500));
      for (const dev of await knownTrainers()) {
        try { await useTrainer(dev); break; } catch (err) { clearInterval(bike.timer); bike.dev = bike.point = null; }
      }
    }
  } finally { bike.busyJoin = false; }
  if (bike.dev) btLabel(); else ask();
})();
st.rejoinKey = REJOIN_KEY;
```

`upstream 4ca39d8:remote/remote-laptop.js L5–12`

```js
  // Quick while the phone is in use, slower once it has been quiet for two minutes.
  const FAST_MS = 110, IDLE_MS = 600;
  let inflight = 0;
  // The pairing code lasts as long as the tab, not the page: choosing another course reloads the page, and the phone should carry on working.
  const KEEP = 'golden-hour-ride-remote';
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEEP)); } catch (e) {}
  if (!kept || !/^[a-z0-9]{8}$/.test(kept.code)) kept = null;
  const code = kept ? kept.code : Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
```

`upstream 4ca39d8:remote/remote-laptop.js L66–69`

```js
  const report = () => { const st = JSON.stringify(state()); if (st === sentState) return; sentState = st;
    fetch('/api/remote/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, state: JSON.parse(st) }) }).catch(() => { sentState = ''; }); };
  let started = false, after = kept && kept.after > Date.now() - 600000 ? kept.after : Date.now() - 1000, skew = 0, taps = 0, sum = 0;
  const keep = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ code, seen, after })); } catch (e) {} };
```

`upstream 4ca39d8:remote/remote-laptop.js L104–108`

```js
        const did = named ? (named.click(), 'Weather: ' + named.textContent) : act[t.action] ? act[t.action]() : lk !== undefined ? lk : sound(t.action), took = Math.max(0, Date.now() + skew - t.at);
        if (t.action !== 'hello' && lk === undefined) { taps++; sum += took; }
        if (did) show(did);
        seen = Date.now(); phoneState(); keep();
        if (lk === undefined || did) status((did || t.action) + ' · ' + took + ' ms' + (taps > 1 ? ' · average ' + Math.round(sum / taps) + ' ms' : ''));
```

`upstream 4ca39d8:remote/remote-laptop.js L116–131`

```js
  btn.onclick = () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden && ride().setDevices) ride().setDevices(false);   // close Devices so the code is in clear view
    if (!qr) { qr = true; drawCode(); }
    begin();
  };
  let qr = false;
  const begin = () => { if (started) { phoneState(); return; } started = true; phoneState(); keep(); tick(); setInterval(report, 3000); };   // and keep the phone up to date with changes made on the laptop
  const drawCode = () => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
    s.onload = () => { const q = qrcode(0, 'M'); q.addData(url); q.make(); $('rm-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); $('rm-qr').firstChild.style.cssText = 'background:#fff;border-radius:10px;display:block;margin:0 auto;width:min(260px,100%);height:auto'; };
    s.onerror = () => { $('rm-qr').textContent = 'Could not draw the code. Type the address below into your phone.'; };
    document.head.appendChild(s);
  };
  // a phone that was in use within the last half hour, in this tab: carry straight on, without showing the code again
  if (kept && kept.seen && Date.now() - kept.seen < 30 * 60000) { seen = kept.seen; begin(); }
```

## Target files

| Path | New/changed | What |
|---|---|---|
| `src/devices/connection.ts` | changed (pure) | `rejoinDue(flag: string \| null, now: number): boolean` — true if the flag parses and `now - t <= 120000`. |
| `src/devices/connection.test.ts` | changed | Cases for `rejoinDue`. |
| `src/storage/keys.ts` | changed | `SESSION_KEYS = { rejoin: 'golden-hour-ride-rejoin', remote: 'golden-hour-ride-remote' }` (same strings as upstream; sessionStorage, so a separate const). |
| `src/devices/trainer.ts` | changed | `pagehide` writer + `autoRejoin()` called at the end of `initTrainer()`. |
| `public/remote-laptop.js` | changed (later) | Keep code/`after`/`seen` in `sessionStorage` (upstream diff). |
| `e2e/trainer.spec.ts` | changed | Reload test. |

## Steps

1. `connection.ts`: add `export const rejoinDue = (flag: string | null, now: number): boolean => { const t = Number(flag); return t > 0 && now - t >= 0 && now - t <= 120_000; };` Already in `PURE` (`src/devices/connection.ts`).
2. `keys.ts`: add `SESSION_KEYS` as above.
3. `trainer.ts`, inside `initTrainer()` after `btLabel()`:
   - `addEventListener('pagehide', () => { try { if (bike.dev) sessionStorage.setItem(SESSION_KEYS.rejoin, String(Date.now())); } catch (err) { report('storage', err); } });`
   - `void autoRejoin()`: read and remove the flag (try/catch → `report`). If `!rejoinDue(flag, Date.now()) || !navigator.bluetooth` return. If no `getDevices`, call `btLabel(); setDevices(true); $('ds-trainer').textContent = 'Press Reconnect to carry on'` (upstream `ask`). Else set `bike.busyJoin = true`, `#ds-trainer` `Reconnecting…`, `#devlabel` `Reconnecting bike…`, and up to 3 rounds 1.5 s apart: `for (const dev of await conn.candidates()) { try { await useTrainer(dev); break; } catch (err) { report('bluetooth', err); drop(); } }`. Upstream `knownTrainers()` → our `conn.candidates()`; upstream `clearInterval(bike.timer); bike.dev = bike.point = null` → our `drop()`. `finally { bike.busyJoin = false; }`, then `bike.dev ? btLabel() : ask()`.
   - Upstream `st.rejoinKey` is a test hook; not needed (tests can read the key string).
4. Course change paths: `src/ui/menu.ts` `initPlaces` `go()` sets `location.search`, which fires `pagehide`. Nothing else to change. M7 "Ride again" and title-screen course choice also navigate, so they get it too.
5. Phone (later, when the relay is hosted on Hetzner): port the `remote-laptop.js` diff into `public/remote-laptop.js` L8 onward: `KEEP` → `'golden-hour-ride-remote'`, reuse `kept.code` if it matches `/^[a-z0-9]{8}$/`, keep `after` if under 10 min old, `keep()` after each tap and on `begin()`, split the old `btn.onclick` body into `begin()`/`drawCode()`, and auto-`begin()` if `kept.seen` is under 30 min. Our file is the same shape as upstream pre-commit (L8, L58–75, L79–86), so the diff applies almost line for line. Without a relay the phone part cannot be tested end to end; skip it now and log it in `docs/OPEN_ISSUES.md` under the relay item.

## Tests

- `src/devices/connection.test.ts`: `rejoinDue(null, n)` false; `rejoinDue('abc', n)` false; `rejoinDue(String(n - 1000), n)` true; `rejoinDue(String(n - 120_001), n)` false; future time false.
- `e2e/trainer.spec.ts` (FTMS describe): connect via `#bt`, then `page.reload()`; expect `#ds-trainer` `Power and gradient` without clicking, and `__bt.connects` 2. The fake in `e2e/fixtures/bluetooth.ts` L90 already provides `getDevices`; check the fake survives reload (it is an init script, so it does). A second case: set the flag to 3 minutes ago via `addInitScript` → no auto connect, `#bt` says `Reconnect`.

## DESIGN.md impact

None. New copy only: `Reconnecting bike…`, `Press Reconnect to carry on`.

## window.ride / DOM IDs

None added. Uses `#ds-trainer`, `#devlabel`, `#bt`.

## Roadmap conflicts

- **M6a** adds a heart-rate strap with its own `DeviceConnection` (key `KEYS.hr`). Write `autoRejoin` so it can take a connection + use function, then M6a calls it for the strap too. Store one flag per device kind (`rejoin` → `{ trainer: t, hr: t }`) or two keys.
- **M7 title screen**: `/` without params shows the title overlay. Rejoining behind the overlay is fine and wanted (the trainer is ready when the ride starts).
- **Phone relay**: unhosted (Spacefast gone, Hetzner planned). Phone part waits.

## Risks

- Chrome allows `gatt.connect()` without a gesture only for devices from `getDevices()` with the "new permissions backend" (`chrome://flags/#enable-web-bluetooth-new-permissions-backend`, default on in recent Chrome). Where not, `useTrainer` throws and we fall back to the Reconnect prompt. Same as upstream.
- The old page may still hold the GATT link; the 3 × 1.5 s retry covers that.
- `bike.busyJoin` must block the `#bt` click handler during the auto rejoin (it already checks `busyJoin` at L182).

## Acceptance

- `npm run verify` passes with the new unit and e2e cases.
- Manual in Chrome with a real trainer: connect, switch Alps → Leckhampton Hill in `#places`; the new page shows `Reconnecting bike…` then `Bike connected` with no click, within ~5 s. Wait 3 min on a closed tab and reopen: no auto connect.

## Update after b2345ec (M6a landed)

There is now a second device, the heart-rate strap: `src/devices/heart-rate.ts`, `#hrbt`, and `loadHr` in `storage/prefs.ts`. The trainer's `getDevices` filter skips the strap and any device already connected. Give the strap the same rejoin flag and auto rejoin, so a course change keeps both devices. Extend the e2e case to `e2e/sensors.spec.ts`.
