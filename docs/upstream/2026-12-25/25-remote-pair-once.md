# 25 Phone remote: pair once, and it remembers

**Effort: S** · **Recommendation: adopt.** Today every new tab means scanning the QR again. Upstream keeps the code on both sides so the phone reconnects by itself. Ours must keep the duplicated-tab guard it has and upstream lacks.

## Goal

- The laptop remembers the pairing code on this computer (localStorage), the phone remembers it too. Next ride: open the remote on the phone (bookmark / home screen, no `#code` in the address) and it connects; the laptop listens for a remembered phone slowly (every 1.5 s) until it hears from it, then fast as today.
- Devices panel row says "Paired · open the remote on your phone" while waiting for a remembered phone.
- "Pair a different phone" in the pairing panel makes a fresh code (and forgets the old one).
- The phone says `hello` again when it comes back to the foreground (`visibilitychange`).
- **Ours, kept:** two tabs never poll the same code. A duplicated tab or a second window makes its own fresh code for this tab only (and does not overwrite the remembered one).

## Upstream

`4fb35d9` "Phone remote: pair once, and it remembers": `remote/remote-laptop.js`, `remote/remote.html`, `remote/README.md`.

### Upstream code (verbatim, complete diff)

```diff
diff --git a/remote/remote-laptop.js b/remote/remote-laptop.js
index 2a58e95..000e120 100644
--- a/remote/remote-laptop.js
+++ b/remote/remote-laptop.js
@@ -3,16 +3,18 @@
 (() => {
   // How often to ask the relay for taps. Up to two asks overlap, so a tap waits roughly half a round trip, not a whole one.
   // Quick while the phone is in use, slower once it has been quiet for two minutes.
-  const FAST_MS = 110, IDLE_MS = 600;
+  const FAST_MS = 110, IDLE_MS = 600, ASLEEP_MS = 1500;     // ASLEEP: a phone paired before, not heard from yet in this ride
   let inflight = 0;
-  // The pairing code lasts as long as the tab, not the page: choosing another course reloads the page, and the phone should carry on working.
-  const KEEP = 'golden-hour-ride-remote';
-  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEEP)); } catch (e) {}
+  // The pairing code is remembered on this computer, so a phone paired once works again next time without scanning:
+  // open the remote on the phone (it remembers the code too) and it simply connects. "New code" pairs a different phone instead.
+  const KEEP = 'golden-hour-ride-remote', store = (() => { try { localStorage.setItem(KEEP + '-t', '1'); return localStorage; } catch (e) { return sessionStorage; } })();
+  let kept = null; try { kept = JSON.parse(store.getItem(KEEP) || sessionStorage.getItem(KEEP)); } catch (e) {}
   if (!kept || !/^[a-z0-9]{8}$/.test(kept.code)) kept = null;
-  const code = kept ? kept.code : Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
-  const url = location.origin + '/remote#' + code;
+  const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
+  let code = kept ? kept.code : fresh(), paired = !!(kept && (kept.paired || kept.seen));
+  let url = location.origin + '/remote#' + code;
   const box = document.createElement('div');
-  box.innerHTML = `<div id="rm-panel" hidden><button id="rm-close" aria-label="Close">✕</button><div id="rm-title">Change gear from your phone</div><div id="rm-sub">Scan this with your phone's camera, then tap − and + to shift.</div><div id="rm-qr"></div><div id="rm-url"></div><div id="rm-status">Waiting for your phone</div></div>`;
+  box.innerHTML = `<div id="rm-panel" hidden><button id="rm-close" aria-label="Close">✕</button><div id="rm-title">Change gear from your phone</div><div id="rm-sub">Scan this with your phone's camera, then tap − and + to shift. You only do this once: next time, open the remote on your phone (add it to your home screen) and it connects by itself.</div><div id="rm-qr"></div><div id="rm-url"></div><div id="rm-status">Waiting for your phone</div><button id="rm-new">Pair a different phone</button></div>`;
   box.style.cssText = 'position:fixed;right:18px;bottom:44px;z-index:5;display:flex;flex-direction:column;align-items:flex-end;gap:8px;font:11px/1.4 -apple-system,Segoe UI,sans-serif;letter-spacing:.06em;color:#fff';
   document.body.appendChild(box);
   // Phone remote is a row in the ride's Devices panel, with its own dot on the Devices chip; the pairing code shows at the bottom right
@@ -25,7 +27,7 @@
   const dot = document.createElement('span'); dot.className = 'dd'; dot.id = 'dd-phone';
   if ($('devbtn')) $('devbtn').insertBefore(dot, $('dd-voice'));
   let seen = 0;                                             // when the phone last sent anything
-  const phoneState = () => { const live = Date.now() - seen < 5 * 60000 && seen; dot.className = 'dd' + (live ? ' ok' : ''); $('ds-phone').textContent = live ? 'Your phone is connected' : started ? 'Waiting for your phone' : 'Change gear from your phone'; btn.textContent = panel.hidden ? (started ? 'Show code' : 'Pair phone') : 'Hide code'; };
+  const phoneState = () => { const live = Date.now() - seen < 5 * 60000 && seen; dot.className = 'dd' + (live ? ' ok' : ''); $('ds-phone').textContent = live ? 'Your phone is connected' : paired ? 'Paired · open the remote on your phone' : started ? 'Waiting for your phone' : 'Change gear from your phone'; btn.textContent = panel.hidden ? (started ? 'Show code' : 'Pair phone') : 'Hide code'; };
   // the pairing code sits in the middle of the screen, large enough to scan from the saddle
   panel.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:7;box-sizing:border-box;width:min(340px,calc(100vw - 36px));background:rgba(20,16,12,.9);border:1px solid rgba(255,255,255,.3);border-radius:18px;padding:18px;text-align:center;backdrop-filter:blur(8px)';
   $('rm-url').style.cssText = 'margin-top:8px;opacity:.6;word-break:break-all;font-size:10px';
@@ -38,6 +40,8 @@
   // three ways to put the code away: the ✕, a click on the scenery, or it closes itself once the phone connects
   const closeCode = () => { if (!panel.hidden) { panel.hidden = true; phoneState(); } };
   $('rm-close').onclick = closeCode;
+  $('rm-new').style.cssText = 'margin-top:12px;background:none;border:0;color:#fff;opacity:.6;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer';
+  $('rm-new').onclick = () => { code = fresh(); url = location.origin + '/remote#' + code; paired = false; seen = 0; after = Date.now() - 1000; $('rm-url').textContent = url; keep(); drawCode(); status('Waiting for your phone'); phoneState(); };
   if ($('c')) $('c').addEventListener('click', closeCode);
   const show = t => { if (ride().toast) ride().toast(t); };   // each tap is confirmed with the ride's own toast
   const state = () => ({ gear: +(($('gval') || {}).textContent || '').replace(/\D/g, '') || null, trainer: !!(ride().bike && ride().bike.point),
@@ -66,7 +70,7 @@
   const report = () => { const st = JSON.stringify(state()); if (st === sentState) return; sentState = st;
     fetch('/api/remote/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, state: JSON.parse(st) }) }).catch(() => { sentState = ''; }); };
   let started = false, after = kept && kept.after > Date.now() - 600000 ? kept.after : Date.now() - 1000, skew = 0, taps = 0, sum = 0;
-  const keep = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ code, seen, after })); } catch (e) {} };
+  const keep = () => { try { store.setItem(KEEP, JSON.stringify({ code, seen, after, paired })); } catch (e) {} };
   const status = t => { $('rm-status').textContent = t; };
   const ride = () => window.ride;
   const act = {
@@ -104,14 +108,14 @@
         const did = named ? (named.click(), 'Weather: ' + named.textContent) : act[t.action] ? act[t.action]() : lk !== undefined ? lk : sound(t.action), took = Math.max(0, Date.now() + skew - t.at);
         if (t.action !== 'hello' && lk === undefined) { taps++; sum += took; }
         if (did) show(did);
-        seen = Date.now(); phoneState(); keep();
+        seen = Date.now(); paired = true; phoneState(); keep();
         if (lk === undefined || did) status((did || t.action) + ' · ' + took + ' ms' + (taps > 1 ? ' · average ' + Math.round(sum / taps) + ' ms' : ''));
       }
       if (j.taps.length) report();
     } catch (err) { status('Lost the relay, retrying…'); }
     inflight--;
   };
-  const tick = () => { if (inflight < 2) poll(); setTimeout(tick, !seen || Date.now() - seen < 120000 ? FAST_MS : IDLE_MS); };
+  const tick = () => { if (inflight < 2) poll(); setTimeout(tick, !seen ? (paired && panel.hidden ? ASLEEP_MS : FAST_MS) : Date.now() - seen < 120000 ? FAST_MS : IDLE_MS); };
   window.rideRemote = { code, url, stats: () => ({ taps, average: taps ? Math.round(sum / taps) : null }) };   // for testing
   btn.onclick = () => {
     panel.hidden = !panel.hidden;
@@ -127,6 +131,6 @@
     s.onerror = () => { $('rm-qr').textContent = 'Could not draw the code. Type the address below into your phone.'; };
     document.head.appendChild(s);
   };
-  // a phone that was in use within the last half hour, in this tab: carry straight on, without showing the code again
-  if (kept && kept.seen && Date.now() - kept.seen < 30 * 60000) { seen = kept.seen; begin(); }
+  // a phone paired before on this computer: listen for it straight away, without showing the code again
+  if (paired) { if (kept.seen && Date.now() - kept.seen < 30 * 60000) seen = kept.seen; begin(); }
 })();
diff --git a/remote/remote.html b/remote/remote.html
index 5f4a921..d02f32a 100644
--- a/remote/remote.html
+++ b/remote/remote.html
@@ -92,7 +92,9 @@
 <div id="sheet" hidden><div class="in"><h2 id="sh-title"></h2><div id="sh-body"></div><button class="done" id="sh-done">Done</button></div></div>
 <script>
   // The phone side of the remote. The pairing code comes from the QR code, after the # in the address.
-  const code = location.hash.slice(1).toLowerCase(), status = document.getElementById('status');
+  // The phone remembers it, so next time the remote can be opened from a bookmark or the home screen and it connects straight away.
+  const code = (() => { const h = location.hash.slice(1).toLowerCase(); try { if (/^[a-z0-9]{6,12}$/.test(h)) localStorage.setItem('golden-hour-ride-remote', h); return h || localStorage.getItem('golden-hour-ride-remote') || ''; } catch (e) { return h; } })(), status = document.getElementById('status');
+  if (code && !location.hash) history.replaceState(null, '', '#' + code);
   const say = t => { status.textContent = t; };
   const send = async action => {
     const t0 = performance.now();
@@ -221,7 +223,7 @@
   const soon = () => { for (const ms of [450, 900, 1600]) setTimeout(refresh, ms); };
   if (!/^[a-z0-9]{6,12}$/.test(code)) say('Open this page by scanning the code on the ride.');
   else {
-    send('hello');
+    send('hello'); document.addEventListener('visibilitychange', () => { if (!document.hidden) send('hello'); });      // back to the remote: tell the laptop we are here
     const fire = b => { if (navigator.vibrate) navigator.vibrate(15); if (b.dataset.a === 'gear+' || b.dataset.a === 'gear-') shiftNow(b.dataset.a === 'gear+'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 140); send(b.dataset.a); soon(); };
     // gears and Stop act the instant you touch them; a tap on Weather, Pacer or Sound opens its choices
     for (const b of document.querySelectorAll('main button')) b.addEventListener('pointerdown', e => {
```

## What we have (origin/main `1070d06`)

`public/remote-laptop.js` differs from upstream's base:

- L8–15: the code lives in **sessionStorage only** ("never the address, so a shared link never carries it"), and a kept code is only reused if the page that left it fired `pagehide` less than 15 s ago (`left`): a duplicated tab copies sessionStorage while its source still polls, so the copy must make its own code.
- L54–55: `keep(left)` writes `{ code, seen, after, left }`; `pagehide` stamps `left`.
- L113: a phone seen in the last 30 min carries straight on.
- Colours go through `var(--token, fallback)` (DESIGN rule 1 applies to this file).

`public/remote.html` L67 reads the code from `location.hash` only; L147 sends `hello` once.

`e2e/remote-hooks.spec.ts` L89 seeds sessionStorage for the duplicated-tab test.

## Design: how the two fit together

1. **Tab code (unchanged):** sessionStorage + `left` guard, exactly as today. Wins when present and valid.
2. **Remembered code (new):** `localStorage['golden-hour-ride-remote-paired'] = { code }`, written the first time a phone is heard (`paired = true`) and by "Pair a different phone".
3. **Which code a new tab uses:** tab code if valid; else the remembered code **only if no other tab holds it**: `navigator.locks.request('ghr-remote:' + code, { ifAvailable: true }, lock => lock ? new Promise(release => held = release) : null)`. Got the lock → use the remembered code, `paired = true`, `begin()` (slow poll). No lock (another tab polls it) → fresh code for this tab, not remembered. The lock is held for the page's life; `pagehide` releases it implicitly.
   - Browsers without `navigator.locks` (old Safari on the laptop is not a target: Web Bluetooth needs Chrome/Edge, which have locks) → fall back to the fresh code.
4. `rm-new` ("Pair a different phone"): fresh code, write both stores, `paired = false`, `seen = 0`, redraw the QR, take the new lock.
5. Poll cadence: `!seen ? (paired && panel.hidden ? ASLEEP_MS : FAST_MS) : …` as upstream; `ASLEEP_MS = 1500`.
6. Phone: upstream's `code` IIFE verbatim (hash wins, stored otherwise, `history.replaceState` to put it back in the address) and the `visibilitychange` hello.

Privacy note for README/remote README: the code now outlives the tab on both devices. Anyone who has the code can send taps while the ride listens (as before, but longer). "Pair a different phone" is the way to revoke it.

## Target files

| File | New / change | What |
|---|---|---|
| `public/remote-laptop.js` | change | Steps 1–5 above; new text in `rm-sub`; `rm-new` button styled with tokens: `color: var(--c-white, #fff)`; `phoneState` text. |
| `public/remote.html` | change | Upstream's `code` IIFE and `visibilitychange` hello (verbatim). |
| `remote/README.md` | change | Upstream's first bullet text, plus the duplicated-tab sentence. |
| `e2e/remote-hooks.spec.ts` | change | Tests below. |

## Steps

1. Laptop: introduce `PAIRED = KEEP + '-paired'`, `paired`, `ASLEEP_MS`, the lock helper (`const claim = async c => navigator.locks ? new Promise(res => navigator.locks.request('ghr-remote:' + c, { ifAvailable: true }, l => { res(!!l); return l ? new Promise(() => {}) : undefined; })) : false;`).
2. Code selection becomes async: wrap the start in `(async () => { … })()` — the IIFE already is one; make it `async` and `await claim(remembered)` before building the panel.
3. `rm-new` button and handler (upstream text verbatim, colours via tokens).
4. `poll`: on the first tap set `paired = true` and write `PAIRED`.
5. `tick` cadence; final line: `if (paired) { … begin(); }` alongside the existing `kept.seen` rule.
6. Phone page changes.
7. README.

## Tests (Playwright, `e2e/remote-hooks.spec.ts`)

- **Remembered phone:** `addInitScript` sets `localStorage['golden-hour-ride-remote-paired'] = {"code":"abcd2345"}`; load; `window.rideRemote.code === 'abcd2345'`; the poll URL contains `code=abcd2345` without opening the panel; `#ds-phone` reads `Paired · open the remote on your phone`.
- **Second tab:** two pages in one context with the same remembered code: the second one's `rideRemote.code` differs (lock held by the first). This replaces nothing: the existing duplicated-tab test at L89 must still pass.
- **Pair a different phone:** click `Pair phone`, then `#rm-new`: `rideRemote.code` changes (expose `code` as a getter, upstream exposes a constant) and localStorage holds the new one.
- **Phone page:** open `/remote.html` with no hash after seeding `localStorage['golden-hour-ride-remote'] = 'abcd2345'`: the first `POST /api/remote/tap` has `code: 'abcd2345'` and `location.hash === '#abcd2345'`.

No Vitest: no pure module changes. Coverage gate unaffected.

## DESIGN.md

No new token. `rm-new` is a text button: `background: none; border: 0; color: var(--c-white, #fff); opacity: .6; text-decoration: underline`.

## Risks

- The remembered code is a long-lived bearer secret; mitigated by "Pair a different phone" and the relay keeping taps only one minute.
- `navigator.locks` in Playwright Chromium: supported. If a page crashes the lock goes with it.
- `window.rideRemote.code` was a constant; make it a getter so tests read the current code.
- Code selection becomes async (the lock), so `window.rideRemote` and the Devices row appear a tick later: existing `e2e/remote-hooks.spec.ts` tests that read `rideRemote` right after `goto` need `await page.waitForFunction(() => window.rideRemote)` first.

## Acceptance

`npm run verify` green.
