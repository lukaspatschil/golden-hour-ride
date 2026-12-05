# 10 Settings as one tidy panel

Recommendation: **maybe**. Effort: **M**.

## Goal

Settings become one calm panel. Each setting is one line: name left, control right. Only lines the rider can use show (gear and hills with a trainer taking the gradient; a power slider on touch with no trainer; a Power − / + stepper with mouse and keys). The rest fold into rows that show their value when closed (Pacer, More). Voice control gets a switch. Help and Stop ride sit in a footer.

## Upstream commits

- `858b7f2` Settings are one tidy panel: a line per setting, only the ones you can use, and the rest folded away
- `f960a0b` Settings: a Power line with plus and minus in place of the arrow-keys hint, and Voice control gets a switch in the panel

Later upstream added `#restart`, lap target, sound and streaming rows; those are not in our fork and are left out (streaming: plan 09).

## Upstream code (verbatim, 4ca39d8)

`upstream 4ca39d8:index.html L114–158`

```css
  /* Settings. Every setting is one line: its name on the left, its control on the right. What you change while riding stays
     open at the top, and only the lines you can use are there (gear and hills with a trainer, a power slider on a touch screen).
     The rest fold away, each showing its setting on the closed line. Help and Stop ride stay at the bottom. */
  #menu { position: fixed; top: 62px; right: 18px; width: 304px; max-width: calc(100vw - 36px); max-height: calc(100vh - 90px); box-sizing: border-box;
    display: flex; flex-direction: column; overflow: hidden; border-radius: 16px; background: rgba(22,17,13,.86); border: 1px solid rgba(255,255,255,.22);
    backdrop-filter: blur(14px); box-shadow: 0 18px 50px rgba(0,0,0,.45); color: #fff; font-size: 13px; letter-spacing: .01em; font-weight: 400; }
  #menu[hidden], #menu [hidden] { display: none !important; }
  #menu .scroll { overflow: auto; padding: 8px; }
  #menu button, #menu input { font: inherit; color: inherit; letter-spacing: inherit; }
  #menu .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; padding: 0 8px; border-radius: 10px; box-sizing: border-box; }
  #menu .k { white-space: nowrap; }
  #menu .v { opacity: .6; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #menu .right { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
  #menu .stack { padding: 8px 8px 10px; } #menu .stack > .k { display: block; margin-bottom: 8px; }
  #menu .stack:has(> .seg[hidden]), #menu .stack:has(> .seg:empty) { display: none; }
  #menu .sep { height: 1px; background: rgba(255,255,255,.12); margin: 8px; }
  #menu .stepper { display: inline-flex; align-items: center; gap: 2px; }
  #menu .stepper button { width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(255,255,255,.28); background: rgba(255,255,255,.06); cursor: pointer; font-size: 16px; line-height: 1; padding: 0 0 2px; }
  #menu .stepper button:hover { background: rgba(255,255,255,.16); }
  #menu .stepper output { min-width: 62px; text-align: center; font-variant-numeric: tabular-nums; }
  #menu .slide { display: inline-flex; align-items: center; gap: 10px; flex: 1; justify-content: flex-end; min-width: 0; }
  #menu .slide input { width: 124px; min-width: 0; margin: 0; accent-color: #ffcf8f; }
  #menu .slide output { width: 44px; text-align: right; font-variant-numeric: tabular-nums; opacity: .8; }
  #menu .seg { display: flex; flex-wrap: nowrap; gap: 2px; padding: 3px; border-radius: 10px; background: rgba(255,255,255,.08); }
  #menu .seg button { flex: 1; border: 0; background: none; border-radius: 7px; padding: 7px 0; cursor: pointer; font-size: 12px; opacity: .78; white-space: nowrap; }
  #menu .seg button:hover { opacity: 1; background: rgba(255,255,255,.08); }
  #menu .seg button.on { background: rgba(255,255,255,.24); opacity: 1; font-weight: 600; }
  #menu .seg small { display: block; margin-top: 1px; font-size: 10px; font-weight: 400; opacity: .75; font-variant-numeric: tabular-nums; }
  #menu .switch { position: relative; flex: none; width: 40px; height: 24px; padding: 0; border: 0; border-radius: 999px; background: rgba(255,255,255,.2); cursor: pointer; transition: background .15s; }
  #menu .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .15s; }
  #menu .switch[aria-checked=true] { background: #ffcf8f; } #menu .switch[aria-checked=true]::after { transform: translateX(16px); background: #2a1b0a; }
  #menu button.row { width: 100%; border: 0; background: none; cursor: pointer; text-align: left; }
  #menu button.row:hover, #menu button.row.on { background: rgba(255,255,255,.08); }
  #menu .chev { flex: none; width: 7px; height: 7px; margin-left: 4px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(-45deg); opacity: .5; transition: transform .18s; }
  #menu .fold.open > button.row .chev { transform: rotate(45deg); } #menu .fold.open > button.row .v { visibility: hidden; }
  #menu .inner { display: none; margin: 2px 0 6px; padding: 4px 0 8px; border-radius: 10px; background: rgba(255,255,255,.05); }
  #menu .fold.open > .inner { display: block; }
  #menu .hint { padding: 4px 8px 0; font-size: 12px; line-height: 1.4; opacity: .6; font-variant-numeric: tabular-nums; }
  #menu kbd { font: inherit; display: inline-block; min-width: 20px; box-sizing: border-box; text-align: center; padding: 1px 5px; border: 1px solid rgba(255,255,255,.35); border-radius: 5px; }
  #menu input[type=text] { flex: 1; min-width: 0; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.3); border-radius: 999px; padding: 6px 12px; }
  #menu .pfoot { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 14px; border-top: 1px solid rgba(255,255,255,.12); background: rgba(0,0,0,.22); }
  #menu #helpbtn { border: 0; background: none; cursor: pointer; opacity: .75; padding: 8px 4px; } #menu #helpbtn:hover { opacity: 1; }
  #menu #restart { border: 1px solid rgba(255,255,255,.3); border-radius: 999px; background: none; padding: 8px 14px; cursor: pointer; white-space: nowrap; } #menu #restart:hover, #menu #restart.sure { background: rgba(255,255,255,.14); border-color: #fff; }
  #menu #stop { border: 0; border-radius: 999px; background: #ffcf8f; color: #2a1b0a; font-weight: 600; padding: 9px 20px; cursor: pointer; } #menu #stop:hover { background: #ffdcae; }
  @media (prefers-reduced-motion: reduce) { #menu .chev, #menu .switch, #menu .switch::after { transition: none; } }
```

`upstream 4ca39d8:index.html L255–304`

```html
<div id="menu" hidden>
  <div class="scroll">
    <div class="row" id="gearrow" hidden title="Virtual gear for a smart trainer. Also the . and , keys, or say “gear up”, “gear down” or “gear four”."><span class="k">Gear</span><span class="stepper"><button id="gless" aria-label="Gear down">−</button><output id="gval">6</output><button id="gmore" aria-label="Gear up">+</button></span></div>
    <div class="row" id="hills" hidden title="How much of each hill a smart trainer makes you feel. Turn it down if the climbs are too hard; 0 % is flat."><span class="k">Hills</span><span class="stepper"><button id="hless" aria-label="Make hills easier">−</button><output id="hval">50 %</output><button id="hmore" aria-label="Make hills harder">+</button></span></div>
    <div class="row" id="pwrkeys" hidden title="How hard you are pedalling, while no trainer is connected. Also the ↑ and ↓ keys."><span class="k">Power</span><span class="stepper"><button id="pwless" aria-label="Less power">−</button><output id="pwrval2">220 W</output><button id="pwmore" aria-label="More power">+</button></span></div>
    <div class="row" id="pwrrow" hidden title="Your power when no trainer is connected."><span class="k">Power</span><span class="slide"><input id="pwr" type="range" min="0" max="600" step="5" value="220" aria-label="Power in watts"><output id="pwrval">220 W</output></span></div>
    <div class="stack"><span class="k">Weather</span><div class="seg" id="wx"><button data-w="snow">Snow</button><button data-w="golden" class="on">Golden</button><button data-w="overcast">Overcast</button><button data-w="rain">Rain</button><button data-w="mist">Mist</button></div></div>
    <div class="stack"><span class="k">Begin in</span><div class="seg" id="season" hidden title="Where in the year the ride begins. Each lap moves on one season. Changing it reloads the ride."></div></div>
    <button class="row" id="connrow" hidden><span class="k">Connect your bike</span><span class="right"><span class="v">For gears and hills</span><span class="chev"></span></span></button>
    <div class="row" id="voicerow" title="Say: rain, mist, overcast, sunny, skip, back, stop, carry on, hide or show. For a smart trainer: gear up, gear down, a gear number such as “four”, easier, harder, flat, full"><span class="k">Voice control</span><span class="right"><span class="v" id="voicev"></span><button class="switch" id="voicesw" role="switch" aria-checked="false" aria-label="Voice control"></button></span></div>
    <div class="sep"></div>
    <div class="fold">
      <button class="row" aria-expanded="false"><span class="k" id="pacerk">Pacer</span><span class="right"><span class="v" id="pacerv">Off</span><span class="chev"></span></span></button>
      <div class="inner">
        <div class="row" title="A computer rider who holds a set power on your road, obeying the same hills you do. The number at the bottom is the gap: minus when they are ahead of you, plus when you are ahead."><span class="k">Ride with a pacer</span><button class="switch" id="pacer" role="switch" aria-checked="false" aria-label="Pacer"></button></div>
        <div id="pacermore" hidden>
          <div class="row"><span class="k">Their power</span><span class="stepper"><button id="pless" aria-label="Pacer easier">−</button><output id="pwatts">180 W</output><button id="pmore" aria-label="Pacer harder">+</button></span></div>
          <div class="stack" title="They wait: the pacer eases off when you fall more than 20 seconds behind. They ride on: they leave you."><span class="k">If you drop behind</span><div class="seg" id="pwait"><button data-wait="1" class="on">They wait</button><button data-wait="0">They ride on</button></div></div>
        </div>
        <div class="row" id="ghostrow" hidden><span class="k" id="ghostk">Race your best ride</span><button class="switch" id="ghost" role="switch" aria-checked="false" aria-label="Ghost"></button></div>
        <div class="hint" id="ghostnote"></div>
      </div>
    </div>
    <div class="fold">
      <button class="row" aria-expanded="false"><span class="k">Lap target</span><span class="right"><span class="v" id="lapv">Off</span><span class="chev"></span></span></button>
      <div class="inner">
        <div class="stack" style="padding-bottom:4px" title="A lap time to ride against. Four times a lap, a line of text says how you are doing, then goes. Your best lap on each course is kept in this browser."><div class="seg" id="laptarget"><button data-l="off" class="on">Off</button><button data-l="easy">Easy</button><button data-l="steady">Steady</button><button data-l="strong">Strong</button><button data-l="best" hidden>My best</button></div></div>
        <div class="hint" id="lapnote"></div>
      </div>
    </div>
    <div class="fold">
      <button class="row" aria-expanded="false"><span class="k">Sound</span><span class="right"><span class="v" id="sndv"></span><span class="chev"></span></span></button>
      <div class="inner">
        <div class="row" title="Birds, a stream, cowbells and a far church bell, each in its own place on the road. Slide to nothing to turn them off."><span class="k">World</span><span class="slide"><input id="wv" type="range" min="0" max="100" step="5" value="60" aria-label="World sounds volume"><output id="wvo">60</output></span></div>
        <div class="row" title="A slow piece that plays on a loop. Slide to nothing to turn it off. Also by voice: “music on”, “music off”."><span class="k">Music</span><span class="slide"><input id="mv" type="range" min="0" max="100" step="5" value="0" aria-label="Music volume"><output id="mvo">Off</output></span></div>
      </div>
    </div>
    <div class="fold">
      <button class="row" aria-expanded="false"><span class="k">More</span><span class="right"><span class="chev"></span></span></button>
      <div class="inner">
        <button class="row" id="logbtn" title="Distance you have ridden, kept in this browser"><span class="k">Ride log</span></button>
        <button class="row" id="obc" title="Connect Zwift Ride handlebars directly, or another controller through the BikeControl app. Shift: gears on a trainer, power without. Left and right: skip. Select and back: change the weather."><span class="k" id="obck">Connect controller</span></button>
        <button class="row" id="clean" title="Hide everything on screen (or say “hide”). Press H, click, or say “show” to bring it back"><span class="k">Hide everything</span><span class="v"><kbd>H</kbd></span></button>
        <div class="row" title="For putting your ride on YouTube or Twitch with streaming software such as OBS. Gathers the numbers into one strip, leaves the bottom right clear for your camera, and hides the buttons while you ride."><span class="k">Streaming view</span><button class="switch" id="stream" role="switch" aria-checked="false" aria-label="Streaming view"></button></div>
        <div class="row" id="snrow" hidden><span class="k">Name</span><input id="sname" type="text" maxlength="24" placeholder="Shown to viewers" aria-label="Your name, shown to viewers"></div>
      </div>
    </div>
  </div>
  <div class="pfoot"><button id="helpbtn" title="How to ride, voice commands and keys">Help</button><span class="right"><button id="restart" title="Back to the start with the numbers at nothing. The ride so far is kept in your ride log, and your trainer stays connected. Also by voice: “restart”.">Restart</button><button id="stop" title="Stop and see your ride. You can carry on afterwards. Also by voice: “stop”.">Stop ride</button></span></div>
</div>
```

`upstream 4ca39d8:index.html L3402–3413`

```js
const TOUCH = matchMedia('(pointer: coarse)').matches;      // a phone or tablet: no arrow keys for the power
const setTarget = w => { st.target = Math.min(900, Math.max(0, w)); $('pwr').value = st.target; $('pwrval').textContent = $('pwrval2').textContent = Math.round(st.target) + ' W'; };
addEventListener('keydown', e => {
  if (e.key === 'ArrowUp') setTarget(st.target + 10);
  if (e.key === 'ArrowDown') setTarget(st.target - 10);
  if (e.key === 'ArrowRight') skip(250);
  if (e.key === 'ArrowLeft') skip(-250);
  if (e.key === '.' || e.key === '>') setGear(GEAR + 1);
  if (e.key === ',' || e.key === '<') setGear(GEAR - 1);
});
$('pwr').addEventListener('input', e => setTarget(+e.target.value));
$('pwless').addEventListener('click', () => setTarget(st.target - 10)); $('pwmore').addEventListener('click', () => setTarget(st.target + 10));
```

`upstream 4ca39d8:index.html L3602–3606`

```js
for (const f of document.querySelectorAll('#menu .fold')) f.firstElementChild.addEventListener('click', () => {     // one folded row open at a time
  const open = !f.classList.contains('open');
  for (const o of document.querySelectorAll('#menu .fold')) { o.classList.toggle('open', open && o === f); o.firstElementChild.setAttribute('aria-expanded', open && o === f); }
});
$('connrow').addEventListener('click', () => setDevices(true));
```

`upstream 4ca39d8:index.html L4073–4079`

```js
  const label = t => {
    const said = t.replace('Voice: ', ''), plain = { off: 'Off', listening: 'Listening', blocked: 'Blocked: allow the microphone', 'needs Chrome': 'Needs Chrome or Edge' }[said];
    btn.textContent = on ? 'Turn off' : 'Turn on'; $('dd-voice').className = 'dd' + (on ? ' ok' : '');
    $('ds-voice').textContent = plain || 'Heard: ' + said; if (!plain) toast(said);
    $('voicesw').setAttribute('aria-checked', on); $('voicev').textContent = on ? 'Listening' : plain && plain !== 'Off' ? plain.replace(': allow the microphone', '') : '';
  };
  $('voicesw').addEventListener('click', () => btn.click());
```

`upstream 4ca39d8:index.html L5054–5059`

```js
    $('h-gear').hidden = $('gearrow').hidden = $('hills').hidden = !bike.point; // gears and hills only mean something while a trainer is taking the gradient
    $('h-pacer').hidden = !pacer.on; if (pacer.on) $('h-gap').textContent = gapText();
    $('h-ghost').hidden = !ghost.on; if (ghost.on) $('h-ggap').textContent = ghostGapText();
    $('pwrrow').hidden = !!bike.dev || !TOUCH;              // the power slider only with no trainer to read and no keys to press;
    $('pwrkeys').hidden = !!bike.dev || TOUCH;              // with a mouse and keys, plus and minus buttons instead;
    $('connrow').hidden = !!bike.dev;                       // and until a bike is connected, the way to connect one
```

## Target files

| Path | New/changed | What |
|---|---|---|
| `index.html` | changed | Rewrite `#menu` (our L28–49) in the `.scroll` / `.row` / `.fold` / `.pfoot` shape, our rows only. |
| `src/styles/app.css` | changed | Replace our `#menu` rules (L37–64) with the ported L114–158, tokens only. Split `#menu button` out of the shared `#place, #ctl, #menu` rules (L18–22), as upstream did. |
| `src/styles/tokens.css`, `DESIGN.md` | changed | New tokens (below). |
| `src/ui/menu.ts` | changed | `setTarget` also writes `#pwrval`/`#pwrval2`; `#pwless`/`#pwmore`; fold toggle; `#connrow`. `initPlaces` season code stays (we still have a Season row). Remove the `#skip` listener (L62) only if we drop the button. |
| `src/ui/hud.ts` | changed | L19/L22 → upstream L5054–5059 visibility rules. |
| `src/devices/trainer.ts` | changed | L44 `#hval` → `50 %` / `Off`; L56 `#gval` → bare number. |
| `src/voice/voice.ts` | changed | `hval` reply → `hillsSay()` (`Hills 50 %`); label also drives `#voicesw`/`#voicev`. |
| `src/ui/pacer.ts`, `src/ui/ghost.ts` | changed | Fold label `#pacerv`; ghost becomes a switch row (`aria-checked`) or stays a button — see step 5. |
| `e2e/remote-hooks.spec.ts`, `e2e/legacy-data.spec.ts` | changed | New label texts. |

## Steps

1. Inventory of our menu today (`index.html` L28–49): Season, Weather `#wx`, `#gearrow`, `#hills`, `#pwrrow` (`#pwr`), Pacer (`#pless` `#pacer` `#pmore`), `#pwait`, `#ghost`, `.acts` (`#skip`, `#logbtn`, `#clean`, `#obc`), `.foot` (`#helpbtn`, `#stop`). New layout, top to bottom:
   - open: `#gearrow`, `#hills`, `#pwrrow` (touch), `#pwrkeys` (keys), Season `.stack` with `.seg#season`, Weather `.stack` with `.seg#wx`, `#connrow`, `#voicerow`;
   - `.sep`;
   - fold "Pacer" (`#pacerv`): `Ride with a pacer` row with `#pacer`, `#pacermore` holding `#pless`/`#pwatts`/`#pmore` and `#pwait`, then `#ghostrow` with `#ghost`, `#ghostnote`;
   - fold "More": `#logbtn`, `#obc`, `#clean`, and `#skip` (keep it; upstream dropped it but arrow keys are not on touch);
   - `.pfoot`: `#helpbtn`, `#stop`.
2. IDs that must survive (checked in code): `public/remote-laptop.js` uses `#wx button` + `data-w`, `#pless`, `#pmore`, `#pwait [data-wait="0|1"]`, `#gval` (parsed with `replace(/\D/g,'')`, so a bare number works), `#devbtn`, `#dd-voice`, `#devices`. e2e uses `#menubtn`, `#pwr` (set via `input` event in `smoke.spec.ts` while the menu is closed), `#ghost`, `#hval`, `#gval`, `#logbtn`, `#log`, `#stop`, `#bt`. Keep every one. `#pwr` stays an `<input type=range>` even when its row is hidden.
3. Port CSS L114–158 to `app.css` with tokens. Drop `.slide output` width rules only if unused. Keep `#menu[hidden], #menu [hidden] { display: none !important; }`.
4. `menu.ts`: `setTarget` (L40) also sets `#pwrval` and `#pwrval2` to `Math.round(st.target) + ' W'`. The `#pwr` `input` listener (L57) calls `setTarget`. Add `#pwless`/`#pwmore` (±10). Add the fold toggle (L3602–3605) in `initMenu`. `#connrow` → `setDevices(true)` (import exists).
5. Pacer/ghost: upstream's pacer/ghost were also rebuilt as switches. To keep the change M, keep `#pacer` and `#ghost` as buttons inside the fold, restyled as rows; only add `#pacerv` text (`foldLabel`, L4368 upstream) updated from `pacer.ts` `label()` and `ghost.ts` `label()`. `legacy-data.spec.ts` L18–19 then stays valid (`#ghost` enabled, text `Ghost: 28.8 km/h`).
6. `hud.ts` L19–22: `$('h-gear').hidden = $('gearrow').hidden = $('hills').hidden = !bike.point`; `$('pwrrow').hidden = !!bike.dev || !TOUCH`; `$('pwrkeys').hidden = !!bike.dev || TOUCH`; `$('connrow').hidden = !!bike.dev`. `TOUCH = matchMedia('(pointer: coarse)').matches` in `menu.ts`, exported.
7. Labels: `trainer.ts` L56 `#gval` → `String(GEAR)`; L44 `#hval` → `HILLS ? Math.round(HILLS*100) + ' %' : 'Off'`. `voice.ts` L36 `hval` → `() => hills() ? 'Hills ' + Math.round(hills()*100) + ' %' : 'Hills off'`; gear replies already say `'Gear ' + gear()`.
8. Voice switch: in `voice.ts` `label()` set `#voicesw` `aria-checked` and `#voicev` (upstream L4077), and `$('voicesw').addEventListener('click', () => btn.click())` before the `if (!SR)` return. `#voice` in Devices stays.
9. Update `#menubtn` title: drop "season" only if Season is gone — it stays here, so leave it.

## Tests

- No new pure module; no PURE change.
- `e2e/remote-hooks.spec.ts` L16/L18: `#gval` → `6` / `7`. Phone state parsing unaffected.
- `e2e/legacy-data.spec.ts` L21: `#hval` → `70 %`.
- New `e2e/settings.spec.ts`: open `#menubtn`; with no trainer and a mouse (desktop Chromium is `pointer: fine`): `#pwrkeys` visible, `#pwrrow` hidden, `#gearrow` hidden, `#connrow` visible; `#pwmore` raises `ride.target` by 10 and `#pwrval2` shows it; opening fold "Pacer" closes "More"; `#connrow` opens `#devices`. With `test.use({ bt: 'ftms' })` and connected: `#gearrow` and `#hills` visible, `#connrow` hidden. `#voicesw` has `role=switch`.
- `e2e/design.spec.ts` stays green (no raw colours).

## DESIGN.md impact

| Upstream | Use | Token |
|---|---|---|
| `rgba(22,17,13,.86)` | panel bg | new `--panel-bg-86: rgba(22,17,13,.86)` (or reuse `--panel-bg-90`; prefer reuse) |
| `rgba(255,255,255,.22)` | panel border | new `--white-22` (or `--white-25`) |
| `rgba(0,0,0,.45)` | panel shadow | new `--shadow-45` |
| `blur(14px)` | panel | new `--blur-14` |
| `rgba(255,255,255,.28)` | stepper border | `--white-30` |
| `rgba(255,255,255,.06)`, `.05`, `.08` | stepper/inner/seg bg | new `--white-6`, `--white-8` (use `--white-8` for `.05` too) |
| `rgba(255,255,255,.16)` | hover | `--white-16` |
| `rgba(255,255,255,.12)` | `.sep`, `.pfoot` border | `--white-12` |
| `rgba(255,255,255,.2)` | switch off | `--white-18` |
| `rgba(255,255,255,.24)` | seg `.on` | `--white-25` |
| `rgba(255,255,255,.1)`, `.3`, `.35` | text input, kbd | `--white-10`, `--white-30`, `--white-35` |
| `rgba(0,0,0,.22)` | `.pfoot` bg | new `--shadow-22` |
| `#fff` | switch knob | `--c-white` |
| `#ffcf8f`, `#2a1b0a`, `#ffdcae` | switch on, stop | `--c-accent`, `--c-on-accent`, `--c-accent-light` |

Type: menu text 13px/400 (was 11px with .08em tracking). Row height 40px, radius 10px, panel radius 16px, width 304px. Add a "Settings panel" section to DESIGN.md (row, stepper, switch, seg, fold) with these.

## window.ride / DOM IDs

New IDs: `pwrkeys`, `pwless`, `pwmore`, `pwrval`, `pwrval2`, `connrow`, `voicerow`, `voicesw`, `voicev`, `pacerv`, `pacermore`, `pwatts`, `ghostrow`, `ghostnote`. Changed text: `#gval`, `#hval`. Removed: none (`.lab`, `.step`, `.acts`, `.foot` classes go). No `window.ride` change.

## Roadmap conflicts

- **M7**: Settings will gain Profile/Login/Status rows (step 76 `login.ts`) and the M7 title screen takes over the first-visit Devices prompt. A `.row`/`.fold` structure makes those additions easy; do this before M7 or fold it into M7's menu work.
- **M8**: "Start with <Name>" list goes into the menu (step 88); a fold "Riders online" fits.
- **M6a**: HR strap row belongs in Devices, not Settings. No conflict.
- **Plan 09**: the stream switch uses `.switch`; do 10 first or ship 09 with segmented buttons.

## Risks

- Biggest UI change of the batch; screenshots and muscle memory change. `#pwr` now hidden on desktop; `smoke.spec.ts` sets it via `evaluate`, fine.
- Hidden rows under `#menu [hidden] !important`: a row toggled from JS must use `hidden`, not `style.display`.
- `matchMedia('(pointer: coarse)')` is wrong on touch laptops; both rows then may be the wrong one. Acceptable (keys still work).

## Acceptance

- `npm run verify` passes, including updated `remote-hooks.spec.ts`, `legacy-data.spec.ts`, new `settings.spec.ts`.
- Manual: desktop without trainer shows Power − / + line, Weather, Season, Connect your bike, Voice control, folds Pacer and More; with a trainer, Gear and Hills lines appear and Connect line goes. Phone remote still shifts gear and toggles pacer.
