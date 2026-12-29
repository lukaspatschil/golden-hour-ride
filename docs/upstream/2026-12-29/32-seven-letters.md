# 32 · Seven letters: a story along a 14 km Highland road (captions only)

**Effort: M** · **Recommendation: adopt, captions only.** Builds on plans 26 (world sandbox) and 27 (Highland journey), both on main.

## Goal

A new place, **Seven letters**, at `/?journey=seven-letters`:

- The Highland journey's world built **short**: all seven stages in 14 km (about 40 minutes), from the sea loch over the pass and through the pinewood to the harbour. The sun sets with distance (52 minutes of evening spread over the road) instead of with ride time.
- A **story in 13 pieces**: 7 letters written in 1961 by Ishbel, a post carrier on that road, that were never delivered, and 6 pieces by Eilidh, who talks to the rider. Each piece begins once, at its place on the road and in order, as **captions** at the pace they would be spoken (2.4 words/s). It waits while the road is steeper than 7.4 % (for at most 350 m) and begins again from its first word if the ride stopped in the middle. (Upstream also lowers world sounds and music to 0.32 while a *recording* plays; `player.js` calls `duck` only after an mp3 decodes, so in captions-only mode nothing ducks. Not ported.) A piece skipped more than 1.5 km past its place is not told any more; it can still be read from the map.
- Three pieces ask the land for a **sight on cue** (`heron` at 0.7, `geese` at 0.4, `deer` at 0.53 of the piece): the world sandbox gains a `cue` message. The journey's random "moments" are off on the short road (the story says when). A **ferry** comes in at the harbour over the last kilometre.
- The **journey map** (J) gains a story section: "Seven letters · N of 7 found", the letters found so far as buttons (opening one shows its text on paper), and the switch **Story on/off**. (Upstream's **Captions on/off** switch only hides captions while a recording plays: `cap.style.opacity = … (save.captions || !now.src)`. Without recordings it does nothing, so hide it while `voiced` is false, like "Hear it again".) Arrival waits for a piece that is still running before the ride summary.
- Progress (pieces heard, switches) is kept in localStorage (`golden-hour-ride-story-seven-letters`), like plan 27's journey save. The journey save of the short road is separate from the Highland journey's (`golden-hour-ride-journey-seven-letters`).

**Not ported: the 13 voice recordings** (`assets/story/*.mp3`, made by upstream in ElevenLabs, no licence; standing decision in `docs/OPEN_ISSUES.md` "Upstream sound licence"). Our story module sets `voiced = false`, so the player never fetches an mp3 (no 404s, no console errors) and the captions carry the story; "Hear it again" and "Captions" are not shown and nothing ducks. If recordings are ever licensed or made, set `voiced = true`, use upstream's `times` (kept verbatim below), and port the `snd.duck` plumbing from the `index.html` diff (three gain sites: `src/audio/world.ts:69`, `:80`, `src/audio/wind.ts:42`).

## Upstream

| Commit | Files |
|---|---|
| `3068f6f` "Seven letters: a story told by two voices along a 14 km Highland road" | `story/player.js` (new, 66 lines), `story/seven-letters.js` (new, 99 lines), `journeys/highlands/short.js` (new), `journeys/highlands/files.json` (+ short.js), `journeys/highlands/world.js` (SHORT branches, ferry, `onCue`), `world-sandbox.js` (`cue` message, `kit.onCue`), `index.html` (place, help, `STORY`, duck, map panel, arrival wait), 13 mp3s, `deploy.sh` (not ported). |

### `story/player.js` (verbatim, complete, at `3068f6f`)

````js
// Tells a story along a journey (see seven-letters.js for the words). Each piece begins at its place on the road, once, in order.
// It waits while the road is steep, begins again from its first word if the ride stopped in the middle, and lowers the wind and the
// music while someone speaks. Without recordings the words are shown as captions, at the pace they would be spoken.
const WAIT = 7, SLACK = 1500, WPS = 2.4, STEEP = 7.4, HOLD = 350;       // quiet between pieces (s); how far past its place a piece may still begin (m); words a second; too steep to talk (%), for at most this far (m)

export async function start({ id, st, finish, toast, audio, duck, cue, grade }) {
  const S = await import('./' + id + '.js?v=2'), KEY = 'golden-hour-ride-story-' + id, pieces = S.pieces, by = Object.fromEntries(pieces.map(p => [p.id, p]));
  let save = null; try { save = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!save || !Array.isArray(save.heard)) save = { heard: [], on: true, captions: true };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
  // the words in caption-sized lines, each with its share of the time
  const lines = p => { const out = []; for (const para of p.text.split('\n')) { let cur = ''; for (const bit of para.match(/[^.?!]+[.?!]*\s*/g) || [para]) { if (cur && (cur + bit).length > 92) { out.push(cur.trim()); cur = ''; } cur += bit; } if (cur.trim()) out.push(cur.trim()); }
    const w = out.map(t => t.split(/\s+/).length + 1.6), sum = w.reduce((a, b) => a + b, 0); let at = 0; return { list: out.map((t, i) => { const o = { t, at: at / sum }; at += w[i]; return o; }), secs: sum / WPS }; };

  const cap = document.createElement('div'); cap.id = 'story-cap'; cap.setAttribute('aria-live', 'polite');
  cap.style.cssText = 'position:fixed;left:50%;bottom:27%;transform:translateX(-50%);z-index:4;width:min(720px,calc(100vw - 40px));text-align:center;pointer-events:none;opacity:0;transition:opacity .5s;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.75),0 2px 18px rgba(0,0,0,.6);font:500 21px/1.42 Georgia,"Times New Roman",serif';
  cap.innerHTML = '<div id="story-who" style="font:600 11px/1 -apple-system,Segoe UI,sans-serif;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin-bottom:8px"></div><div id="story-line"></div>';
  const css = document.createElement('style'); css.textContent = '#story-line{text-wrap:balance}@media(max-width:640px){#story-cap{bottom:auto!important;top:92px;font-size:18px!important}}'; document.head.appendChild(css);      // on a phone: above the road, clear of the numbers
  document.body.appendChild(cap);
  const who = cap.querySelector('#story-who'), line = cap.querySelector('#story-line');

  let now = null, quiet = 3, pausedAt = false;
  const stop = heard => { if (!now) return; if (now.src) { try { now.src.stop(); } catch (e) {} } if (heard && !now.again && !save.heard.includes(now.p.id)) { save.heard.push(now.p.id); keep(); } now = null; quiet = WAIT; cap.style.opacity = 0; duck(1); };
  const play = (p, again = false) => {
    stop(false); const L = lines(p); now = { p, L, t: 0, secs: L.secs, i: -1, again, cued: false, ready: !S.voiced, src: null };
    who.textContent = p.letter ? 'Letter ' + p.letter + ' · ' + S.voices[p.who] : S.voices[p.who];
    const me = now, a = audio(); if (!S.voiced || !a) { me.ready = true; return; }
    fetch(`assets/story/${p.id}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => a.ac.decodeAudioData(b)).then(buf => {
      if (now !== me) return; const src = a.ac.createBufferSource(); src.buffer = buf; src.connect(a.ac.destination); duck(0.32); src.start(a.ac.currentTime + 0.6); me.t = -0.6; me.secs = buf.duration; me.src = src; me.from = a.ac.currentTime + 0.6; me.ac = a.ac; me.ready = true;
      const at = S.times && S.times[p.id]; if (at && at.length === L.list.length) L.list.forEach((l, i) => { l.at = at[i] / buf.duration; });      // each line shows as it is spoken
    }).catch(() => { if (now === me) me.ready = true; }); };      // no recording: the captions carry it

  // the next piece that is due here. One the rider skipped well past is left for the map, not told in the wrong place.
  const due = s => pieces.find(p => !save.heard.includes(p.id) && s >= p.at && s < p.at + SLACK);
  const step = dt => {
    if (now) {
      if (st.stopped && !me.arrived() && !now.again) { stop(false); return; }      // the ride has stopped: it will begin again from its first word
      if (!now.ready) return; now.t = now.src ? now.ac.currentTime - now.from : now.t + dt; const u = now.t / now.secs;
      if (now.p.cue && !now.cued && u >= now.p.cue[1] && !now.again) { now.cued = true; cue(now.p.cue[0]); }
      let i = -1; for (let k = 0; k < now.L.list.length; k++) if (u >= now.L.list[k].at) i = k;
      if (i !== now.i && i >= 0) { now.i = i; line.textContent = now.L.list[i].t; }
      cap.style.opacity = i >= 0 && (save.captions || !now.src) ? 1 : 0;
      if (u >= 1 + 0.8 / now.secs) stop(true);
      return; }
    quiet -= dt; if (!save.on || st.stopped || quiet > 0) return;
    const p = due(st.s); if (!p) return;
    if (grade() > STEEP && st.s < p.at + HOLD) return;
    play(p); };

  // the part of the journey map that belongs to the story: the letters found so far, to read or hear again, and the switches
  const panel = document.createElement('div'); panel.id = 'story-panel'; panel.style.cssText = 'margin-top:16px;border-top:1px solid rgba(255,255,255,.16);padding-top:12px';
  let open = null;
  const btn = 'font:inherit;color:#fff;background:none;border:1px solid rgba(255,255,255,.4);border-radius:999px;padding:4px 12px;cursor:pointer';
  const draw = () => {
    const found = pieces.filter(p => p.letter && (save.heard.includes(p.id) || st.s > p.at + SLACK)), n = pieces.filter(p => p.letter).length, L = open && by[open];
    panel.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b style="margin-right:auto">${S.title} · ${found.length} of ${n} found</b>
      <button data-k="on" role="switch" aria-checked="${save.on}" style="${btn}">Story ${save.on ? 'on' : 'off'}</button><button data-k="captions" role="switch" aria-checked="${save.captions}" style="${btn}">Captions ${save.captions ? 'on' : 'off'}</button></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${found.map(p => `<button data-l="${p.id}" aria-expanded="${open === p.id}" style="${btn};${open === p.id ? 'background:#ffcf8f;color:#2a1b0a' : ''}">${p.letter} · ${p.place}</button>`).join('') || '<span style="opacity:.7">The letters you come to are kept here, to read again.</span>'}</div>
      ${L ? `<div style="margin-top:12px;padding:16px 18px;border-radius:10px;background:#f3ead6;color:#33291c;font:16px/1.55 Georgia,serif;white-space:pre-line">${L.text}</div>${S.voiced ? `<button data-again="${L.id}" style="${btn};margin-top:8px">Hear it again</button>` : ''}` : ''}`; };
  panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.k) { save[b.dataset.k] = !save[b.dataset.k]; keep(); if (b.dataset.k === 'on' && !save.on) stop(false); } else if (b.dataset.l) open = open === b.dataset.l ? null : b.dataset.l; else if (b.dataset.again) play(by[b.dataset.again], true);
    draw(); });
  const me = { panel, draw, step, arrived: () => st.journey && st.journey.arrived, get speaking() { return !!now && !now.again; }, get now() { return now && now.p.id; }, get left() { return pieces.filter(p => !save.heard.includes(p.id) && st.s >= p.at && st.s < p.at + SLACK).length; },
    reset() { stop(false); save.heard = []; keep(); open = null; quiet = 3; draw(); }, get save() { return save; } };
  draw(); return me;
}
````

### `story/seven-letters.js` (verbatim, complete, at `3068f6f`)

This is the story's text. Port it unchanged except `voiced` (see steps).

````js
// Seven letters: the story told along the short Highland road (?journey=seven-letters).
// at: metres along the road where it may begin. who: whose voice. letter: which of the seven it is (the rest are Eilidh, talking to the rider).
// cue: a sight the land shows while it is told, and how far through (0 to 1). Each piece is told once; the letters can then be read again.
export const voiced = true;       // there is a recording of every piece in assets/story/<id>.mp3 (made in ElevenLabs)
// when each caption line is spoken in its recording (seconds). A recording made again needs its line here made again too.
export const times = {
  e1: [0, 4.2, 11.2, 20.3, 27, 29.9, 32.7],
  l1: [0, 2.5, 7.1, 12.1, 16.9, 22.5, 31.1, 37.6, 41.9, 45.7, 53.5, 57.6, 61.1],
  e2: [0, 5.8],
  l2: [0, 2.4, 6.5, 12.9, 20.4, 29.2, 33, 36.5, 42, 45.3, 47.9],
  l3: [0, 3, 12.2, 18.2, 21.1, 28.6, 30.7, 38, 44, 49.6, 55.7, 60.3],
  e3: [0, 4.5],
  l4: [0, 3.3, 6.4, 13.6, 16.4, 25.8, 32.6, 36.6, 43.1, 51.2, 56.9, 59.4, 61.7, 65.8, 68.3],
  l5: [0, 3.4, 6.1, 13.4, 19.4, 22.1, 25.1],
  e4: [0, 3.4],
  l6: [0, 2.7, 7.9, 17.1, 19.8, 25.9, 37.8, 43, 48.1, 50.7, 57.6, 64.3],
  e5: [0, 6.4],
  e6: [0, 5],
  l7: [0, 2.2, 5.8, 13.3, 18.6, 26.4, 31.6, 39.4, 45.3, 48.6, 54],
};
export const title = 'Seven letters';
export const voices = { eilidh: 'Eilidh', ishbel: 'Ishbel' };
export const pieces = [
  { id: 'e1', at: 60, who: 'eilidh', text: `Hello. It's Eilidh. Thank you for doing this.
There's an old post bag on the back of your bike. It was my gran's. Ishbel Ross.
In nineteen sixty-one she carried the post along this road, from the loch to the harbour, on a bicycle that was older than she was.
When she died, we found seven letters at the bottom of that bag. All in her handwriting. The first six are to the same man.
Not one of them was ever delivered.
I can't ride it myself. So would you finish her round?` },
  { id: 'l1', cue: ['heron', 0.7], at: 620, who: 'ishbel', letter: 1, place: 'Loch Ruadh', text: `Dear Calum,
You won't know my name. I'm the new post. I'm the one who dropped your parcel in the harbour on Tuesday.
I would like to explain. It was the bicycle. It has one good brake, and that isn't the one I was using.
You went in after it with your boots on, and came up holding it over your head like a man who had won something.
Then you opened it, there on the slip, with the water running out of your sleeves. It was a pair of dry socks from your mother.
I have never laughed like that in front of a stranger. I laughed the whole way home along this loch. A heron gave me a look.
So this is to say I am sorry about the parcel.
Also, I am not very sorry.
Yours faithfully, Ishbel Ross. The post.` },
  { id: 'e2', at: 1350, who: 'eilidh', text: `She put a stamp on it. She wrote out his address. And she passed his door every single day.
So why did she keep it?` },
  { id: 'l2', at: 2060, who: 'ishbel', letter: 2, place: 'Bealach na Gaoithe', text: `Dear Calum,
Do you talk to yourself on hills? I do.
I say, just to the next pole. Then, just to the one after. There are snow poles all the way up this pass, so you never need to be brave for longer than a minute.
I told you that today, and you didn't laugh. You said it's how you cross in a bad sea. One wave, and then one wave.
You gave me half your sandwich. And then you asked me something, and I said I would need to think.
I do all my thinking on the way up.
You'll have your answer at the top.
Ishbel.` },
  { id: 'l3', cue: ['geese', 0.4], at: 5080, who: 'ishbel', letter: 3, place: 'An Monadh', text: `Dear Calum,
I'm at the top. I'm writing this on my knee, with my back against the bag, out of the wind.
I can see my whole life from here. That's the loch, where I was born. That's the smoke from my mother's chimney.
And if I turn round there's a bit of silver, no wider than a thread. That's the sea. That's you.
You asked would I come with you. Glasgow first, you said, and then anywhere with a harbour. The last boat of the year goes on Friday, at dusk, and you have signed on.
I have had a whole hill to find a good reason to say no. I couldn't find one.
The geese have just gone over, going south, every one of them shouting about it.
So it's yes, Calum. I'll come down the hill on Friday and tell you.
Ishbel.` },
  { id: 'e3', at: 5960, who: 'eilidh', text: `On the Friday she put on her good coat, and she set off with the mail.
And the weather came in from the west.` },
  { id: 'l4', cue: ['deer', 0.53], at: 6760, who: 'ishbel', letter: 4, place: 'Coille Mhòr', text: `Dear Calum,
It is four in the morning. I'm in the big wood, and I am writing to you so as not to be frightened.
The storm came at dusk. I heard the first tree go, and then they went one after another, like someone walking towards me.
There are eleven across the road. I got the bicycle over three of them. Then I couldn't see my own hands.
I'm in under the roots of one, and it's dry, and there is a deer in here with me. I'm not making that up. She is as scared as I am, and neither of us is mentioning it.
Your boat was to go at dusk. But you couldn't have sailed in this. Nobody could sail in this.
Could they?
As soon as it's light, I'll climb over the rest.
Wait for me.
Ishbel.` },
  { id: 'l5', at: 9750, who: 'ishbel', letter: 5, place: 'Gleann Dubh', text: `Dear Calum,
You sailed.
The harbour master says there was one gap in the weather, and the skipper took it. He says you stood at the rail until he couldn't see you any more.
I had the mail with me.
So I delivered it.
Ishbel.` },
  { id: 'e4', at: 10480, who: 'eilidh', text: `That's all there is of that one.
She didn't write the next letter for forty years.` },
  { id: 'l6', at: 11180, who: 'ishbel', letter: 6, place: 'Rubha nan Ròn', text: `Dear Calum,
I saw you in the paper today. It's nothing bad. You have given a boat to a museum in Nova Scotia, and there's a photograph, and you've no hair at all. I was so pleased.
For a long while I thought I had missed my life by one day.
Then one morning I was coming along here, with the sea on my left hand and the bag half empty, and I noticed I was singing.
I had a husband who couldn't sing, and three children who wouldn't stop. I had this road every day, in all the weather it's got.
I won't post this one either. I kept them because I carried everybody's letters, and these were the only ones that were mine.
I wasn't waiting, Calum. I would like you to know that. I was only keeping them.
Ishbel.` },
  { id: 'e5', at: 12180, who: 'eilidh', text: `I rang the museum. He died a few years after that. They still had a box of his things.
A cap. A tide table. And a pair of socks. Stiff with salt, she said. Never worn.` },
  { id: 'e6', at: 12860, who: 'eilidh', text: `That's the harbour ahead of you. There's one letter left, and I haven't opened it.
It doesn't have his name on it. It says, to whoever finishes the round.` },
  { id: 'l7', at: 13120, who: 'ishbel', letter: 7, place: 'Port Ròn', text: `Dear friend,
I don't know your name, so I hope that will do.
If you have this, you've come the whole way. The loch, and the hill, and the wood. So you know what I know, and there aren't many of us.
I used to think the post was about arriving. It isn't. It's about coming. Every day, somebody looks up, and there you are.
You were tired on the hill, and you went to the next pole. That's all it ever was.
There's a boat comes in about now. I always stopped to watch the lights.
Stop a minute. You've earned it.
And if there's something you have been meaning to say to somebody, post it.
With love, Ishbel. The post.` },
];
````

### `journeys/highlands/short.js` and `files.json` (verbatim diff)

````diff
diff --git a/journeys/highlands/files.json b/journeys/highlands/files.json
index 96f4611..700d027 100644
--- a/journeys/highlands/files.json
+++ b/journeys/highlands/files.json
@@ -4,6 +4,10 @@
 "text/javascript"
 ],
 [
+"short.js",
+"text/javascript"
+],
+[
 "textures/CREDITS.txt",
 "text/plain"
 ],
diff --git a/journeys/highlands/short.js b/journeys/highlands/short.js
new file mode 100644
index 0000000..23862a6
--- /dev/null
+++ b/journeys/highlands/short.js
@@ -0,0 +1 @@
+export const SHORT = false;      // the ride hands over a true here for the 14 km road (?journey=seven-letters)
````

### `journeys/highlands/world.js` (verbatim diff, applies to our `public/journeys/highlands/world.js`)

Checked: `git diff 3068f6f^ 3068f6f -- journeys/highlands/world.js | git apply --directory=public` applies cleanly to `origin/main` (`77854ab`), whose copy is upstream's at `3d009f1` plus one credit line.

````diff
diff --git a/journeys/highlands/world.js b/journeys/highlands/world.js
index 7f08fc8..ffd538e 100644
--- a/journeys/highlands/world.js
+++ b/journeys/highlands/world.js
@@ -4,6 +4,7 @@
 // The game picks up each ride where the last one stopped. The road is far too long to build at once, so the land, the plants,
 // the walls and the houses are built in pieces just ahead of the rider and cleared away behind.
 // Photo-scanned textures of stone, bark, tarmac and grass are in the textures folder (CC0, Poly Haven).
+import { SHORT } from './short.js';
 import * as THREE from 'three';
 import { Sky } from 'three/addons/objects/Sky.js';
 import { Water } from 'three/addons/objects/Water.js';
@@ -54,7 +55,17 @@ const GLSL_NOISE = /* glsl */`
 
 /* ---------- the road: seven stages, about 100 km, from a sea loch to a harbour ---------- */
 // heading in radians on the map (0 east, π/2 south); water on the left (-1) or right (1); zone picks the look of the land
-const STAGES = [
+// The same road can be built short (SHORT, from short.js): 14 km with all seven stages, for the story "Seven letters" (story/).
+// Everything measured in metres along the road, such as how gently one stage turns into the next, shrinks with it.
+const near4 = (full, short) => SHORT ? short : full;
+const STAGES = SHORT ? [
+  { name: 'Loch Ruadh', note: 'Along the sea loch', len: 2000, zone: 0, y: [8, 14], h: [0.05, -0.1], wet: -1 },
+  { name: 'Bealach na Gaoithe', note: 'The climb to the pass of the wind', len: 3000, zone: 1, y: [14, 180], h: [-0.5, -0.65], pins: 1250 },
+  { name: 'An Monadh', note: 'Over the high moor', len: 1500, zone: 2, y: [180, 168], h: [0.05, 0.15] },
+  { name: 'Coille Mhòr', note: 'Down through the great pinewood', len: 2500, zone: 3, y: [168, 46], h: [0.55, 0.85] },
+  { name: 'Gleann Dubh', note: 'Along the dark glen and its river', len: 2000, zone: 4, y: [46, 20], h: [1.45, 1.75], river: 1 },
+  { name: 'Rubha nan Ròn', note: 'The coast road', len: 2000, zone: 5, y: [20, 15], h: [2.95, 3.1], wet: -1 },
+  { name: 'Port Ròn', note: 'Down to the harbour', len: 1000, zone: 6, y: [15, 2.6], h: [3.1, 3.15], wet: -1 }] : [
   { name: 'Loch Ruadh', note: 'Along the sea loch', len: 16000, zone: 0, y: [8, 18], h: [0.05, -0.15], wet: -1 },
   { name: 'Bealach na Gaoithe', note: 'The climb to the pass of the wind', len: 14000, zone: 1, y: [18, 455], h: [-0.55, -0.75], pins: 3600 },
   { name: 'An Monadh', note: 'Over the high moor', len: 10000, zone: 2, y: [455, 410], h: [0.05, 0.15] },
@@ -70,25 +81,26 @@ const ROUTE = (() => {
   const meander = s => wav.reduce((a, [l, p], i) => a + Math.sin(s / l * 6.283 + p) / (i + 1.5), 0);
   const pts = []; let x = -21000, z = 3000, th = STAGES[0].h[0], legSign = 1, legLeft = 0, turning = 0;
   const hy = s => { const i = stageOf(s), st = STAGES[i], t = (s - STARTS[i]) / st.len;
-    const e = st.zone === 1 ? Math.pow(t, 2.1) : st.zone === 3 ? 0.5 - 0.5 * Math.cos(t * Math.PI) : st.zone === 6 ? Math.min(1, t / 0.9) ** 1.4 : t;
+    const e = st.zone === 1 ? Math.pow(t, near4(2.1, 1.3)) : st.zone === 3 ? 0.5 - 0.5 * Math.cos(t * Math.PI) : st.zone === 6 ? Math.min(1, t / 0.9) ** 1.4 : t;
     let y = st.y[0] + (st.y[1] - st.y[0]) * e;
     const roll = st.zone === 2 ? 14 : st.zone === 5 ? 12 : st.zone === 1 ? 4 : st.zone === 6 ? 2 : 6;
+    if (SHORT) return y + roll * 0.3 * (Math.sin(s / 420 + 1.3) * 0.6 + Math.sin(s / 170 + 0.4) * 0.4) * Math.max(0, Math.min(1, (s - STARTS[i]) / 330, (STARTS[i] + st.len - s) / 330, st.zone === 6 ? (TOTAL - 560 - s) / 200 : 1));
     return y + roll * (Math.sin(s / 1900 + 1.3) * 0.6 + Math.sin(s / 730 + 0.4) * 0.4) * Math.min(1, (s - STARTS[i]) / 1500, (STARTS[i] + st.len - s) / 1500, st.zone === 6 ? (TOTAL - 700 - s) / 600 : 1); };
   for (let s = 0; s <= TOTAL; s += STEP) {
-    const i = stageOf(s), st = STAGES[i], t = (s - STARTS[i]) / st.len, nx = STAGES[i + 1], blend = nx ? THREE.MathUtils.smoothstep(s, STARTS[i] + st.len - 1500, STARTS[i] + st.len + 1500) : 0;
+    const i = stageOf(s), st = STAGES[i], t = (s - STARTS[i]) / st.len, nx = STAGES[i + 1], blend = nx ? THREE.MathUtils.smoothstep(s, STARTS[i] + st.len - near4(1500, 330), STARTS[i] + st.len + near4(1500, 330)) : 0;
     let base = st.h[0] + (st.h[1] - st.h[0]) * t; if (nx) base += (nx.h[0] - base) * blend;
     const inPins = st.pins && s > STARTS[i] + st.len - st.pins - 200 && s < STARTS[i] + st.len - 150;
     let want = base + meander(s) * (st.zone === 0 || st.zone === 5 ? 0.42 : st.zone === 4 ? 0.3 : 0.24);
     if (inPins) {                                     // switchbacks near the top of the pass: legs across the slope, joined by tight bends
-      if (turning > 0) { th += legSign * -2.5 * STEP / 46; turning -= STEP; if (turning <= 0) { legSign = -legSign; legLeft = 200 + rnd() * 60; } }
+      if (turning > 0) { th += SHORT ? (base - legSign * 1.2 - th) * Math.min(1, STEP / turning) : legSign * -2.5 * STEP / 46; turning -= STEP; if (turning <= 0) { legSign = -legSign; legLeft = 200 + rnd() * 60; } }
       else { want = base + legSign * 1.25; th += Math.max(-0.02, Math.min(0.02, want - th)); legLeft -= STEP; if (legLeft <= 0) turning = 46; }
-    } else { legLeft = legLeft || 120; th += Math.max(-0.006, Math.min(0.006, (want - th) * 0.08)); }
+    } else { legLeft = legLeft || 120; th += Math.max(-near4(0.006, 0.014), Math.min(near4(0.006, 0.014), (want - th) * 0.08)); }
     if (Math.abs(x) > 26500) th += Math.sign(x) * (Math.cos(th) > 0 ? 0.004 : -0.004);         // stay on the map
     pts.push([x, hy(s), z]); x += Math.cos(th) * STEP; z += Math.sin(th) * STEP; }
   for (let k = 0; k < 3; k++) for (let i = 1; i < pts.length - 1; i++) pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4;      // no kinks in the climbs
   return pts; })();
 export const route = ROUTE;
-export const journey = { name: 'Highland journey', stages: STAGES.map((s, i) => ({ at: Math.round(STARTS[i] * (ROUTE.length - 1) * STEP / TOTAL), name: s.name, note: s.note, water: s.wet ? (s.wet < 0 ? 'left' : 'right') : s.river ? (s.river > 0 ? 'river-right' : 'river-left') : '' })) };   // water: for the map
+export const journey = { name: SHORT ? 'Seven letters' : 'Highland journey', stages: STAGES.map((s, i) => ({ at: Math.round(STARTS[i] * (ROUTE.length - 1) * STEP / TOTAL), name: s.name, note: s.note, water: s.wet ? (s.wet < 0 ? 'left' : 'right') : s.river ? (s.river > 0 ? 'river-right' : 'river-left') : '' })) };   // water: for the map
 
 export default async function build(kit) {
   const { scene, camera, renderer, road } = kit, rand = kit.random(1979);
@@ -112,8 +124,9 @@ export default async function build(kit) {
     { amp: 520, rl: 170, rr: 120, wetL: 0, wetR: 0, shore: 0, lochW: 0, D2: 60, heath: 0.3, lush: 0.6, sand: 0, forest: 0.3 },      // the glen
     { amp: 170, rl: 0, rr: 45, wetL: 1, wetR: 0, shore: 30, lochW: 1e6, D2: 70, heath: 0.1, lush: 1, sand: 1, forest: 0 },          // the coast
     { amp: 150, rl: 0, rr: 30, wetL: 1, wetR: 0, shore: 6, lochW: 1e6, D2: 40, heath: 0, lush: 0.6, sand: 0.3, forest: 0 }];       // the harbour
+  const ZB = near4(1200, 280);
   const zp = sMine => { const t = sMine * TOTAL / MYLEN, i = stageOf(t), a = ZP[STAGES[i].zone], end = STARTS[i] + STAGES[i].len, st = STARTS[i];
-    let j = -1, w = 0; if (i < STAGES.length - 1 && t > end - 1200) { j = i + 1; w = ss(t, end - 1200, end + 1200); } else if (i > 0 && t < st + 1200) { j = i - 1; w = 1 - ss(t, st - 1200, st + 1200); }
+    let j = -1, w = 0; if (i < STAGES.length - 1 && t > end - ZB) { j = i + 1; w = ss(t, end - ZB, end + ZB); } else if (i > 0 && t < st + ZB) { j = i - 1; w = 1 - ss(t, st - ZB, st + ZB); }
     if (j < 0 || w <= 0) return a; const b = ZP[STAGES[j].zone], o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * w; return o; };
   // switchbacks: for each point, the points of the other legs within 220 m (by a grid of the route), so a search along the road finds them too
   const LEG = new Map(); { const C = 110, grid = new Map(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
@@ -154,7 +167,7 @@ export default async function build(kit) {
   const blur = (a, n, stride = 1, passes = 2) => { const t = new Float32Array(a.length); for (let p = 0; p < passes; p++) {
     for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) for (let c = 0; c < stride; c++) { let s = 0, w = 0; for (let k = -n; k <= n; k++) { const ii = clamp(i + k, 0, GW - 1); s += a[gi(ii, j) * stride + c]; w++; } t[gi(i, j) * stride + c] = s / w; }
     for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) for (let c = 0; c < stride; c++) { let s = 0, w = 0; for (let k = -n; k <= n; k++) { const jj = clamp(j + k, 0, GH - 1); s += t[gi(i, jj) * stride + c]; w++; } a[gi(i, j) * stride + c] = s / w; } } };
-  blur(gH, 1, 1, 2); blur(gZ, 2, 4, 1); blur(gA, 2, 1, 1);
+  blur(gH, near4(1, 2), 1, 2); blur(gZ, 2, 4, 1); blur(gA, 2, 1, 1);
   const bil = (a, x, z, stride = 1, c = 0) => { const fx = clamp((x - GX0) / G - 0.5, 0, GW - 1.001), fz = clamp((z - GZ0) / G - 0.5, 0, GH - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
     const A = a[gi(i, j) * stride + c], B = a[gi(i + 1, j) * stride + c], C = a[gi(i, j + 1) * stride + c], D = a[gi(i + 1, j + 1) * stride + c]; return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; };
   const guessAt = (x, z) => { const i = clamp(Math.floor((x - GX0) / G), 0, GW - 1), j = clamp(Math.floor((z - GZ0) / G), 0, GH - 1); return { k: gIdx[gi(i, j)], d: gD[gi(i, j)] }; };
@@ -170,7 +183,7 @@ export default async function build(kit) {
     let near = sh.water ? n.y + sh.h + bump * (1 - ss(d, 12, q.shore + 40)) * ss(d, 12, 30) : lerp(idw(x, z, n.i) - 0.6, n.y - 0.6, sh.wet) + sh.h + bump * ss(d, 12, 40);
     if (STAGES[zoneAt(n.s)].river && n.side > 0) near = Math.min(near, lerp(near, n.y - 4.6, ss(d, 16, 23) * (1 - ss(d, 38, 48))));      // the river's channel in the glen
     const h = sh.water ? lerp(bed, near, ss(d, 12, 13)) : lerp(bed, near, ss(d, 12, q.D2));
-    return lerp(h, hFar(x, z), ss(d, 380, 820)); };
+    return SHORT ? lerp(h, hFar(x, z), sh.water ? ss(d, 200, 460) : ss(d, 90, 330)) : lerp(h, hFar(x, z), ss(d, 380, 820)); };      // (the short road bends so tightly that the nearest bit of road can jump from the loch to the hill: the smoothed land takes over sooner)
   const TAR = 3.0, VERGE = 5.8, BANK = 8.5;
   const vergeY = (roadY, d) => roadY - 0.03 - 0.92 * ss(d, TAR, BANK);
   // height of the ground under a point: the verge near the road, the built tiles (fast) further off, or worked out afresh
@@ -604,7 +617,7 @@ export default async function build(kit) {
     if (wallParts.length) { const w = new THREE.Mesh(mergeGeometries(wallParts), stoneMat); w.castShadow = w.receiveShadow = true; w.layers.set(NEAR); scene.add(w); out.push(w); }
     out.push(inst(copeGeo, copeMat, copes, { near: true }));
     // telegraph poles on the land side; each piece wires its own poles to the next one along
-    if (z === 0 || z === 4 || z === 5 || (z === 6 && s0 < FIN - 1500) || (z === 1 && s0 < STARTS[1] / K + 6000)) {
+    if (z === 0 || z === 4 || z === 5 || (z === 6 && s0 < FIN - 1500) || (z === 1 && s0 < STARTS[1] / K + near4(6000, 700))) {
       const ps = []; for (let j = Math.ceil(s0 / 55); j * 55 < s1 + 55; j++) { const s = j * 55 + (H32(j, 8) - 0.5) * 10, side = landSide(s), o = side * (VERGE + 2.6), p = place(s, o), y = groundY(p.x, p.z);
         if (y < 1) { ps.push(null); continue; } ps.push({ s, m: M4(p.x, y - 0.8, p.z, yaw() + Math.PI / 2, 1, 1, 1, (H32(j, 9) - 0.5) * 0.06) }); }
       out.push(inst(poleGeo, poleMat, ps.filter(p => p && p.s >= s0 && p.s < s1)));
@@ -613,7 +626,7 @@ export default async function build(kit) {
           for (let k2 = 0; k2 < 12; k2++) for (const t of [k2 / 12, (k2 + 1) / 12]) { const p = p0.clone().lerp(p1, t); p.y -= sag * 4 * t * (1 - t); wire.push(p.x, p.y, p.z); } } }
       if (wire.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const l = new THREE.LineSegments(wg, wireMat); scene.add(l); out.push(l); } }
     // snow poles over the pass and the moor
-    if (z === 1 || z === 2) { const sp = []; for (let j = Math.ceil(s0 / 36); j * 36 < s1; j++) { if (z === 1 && j * 36 < (STARTS[1] + 5000) / K) continue;
+    if (z === 1 || z === 2) { const sp = []; for (let j = Math.ceil(s0 / 36); j * 36 < s1; j++) { if (z === 1 && j * 36 < (STARTS[1] + near4(5000, 250)) / K) continue;
         for (const side of [-1, 1]) { const p = place(j * 36, side * 4.7); sp.push({ m: M4(p.x, groundY(p.x, p.z) - 0.25, p.z, 0, 1, 1, 1, (H32(j, side + 20) - 0.5) * 0.08) }); } }
       out.push(inst(snowPole, snowPoleMat, sp, { near: true })); }
     // passing places, and a sign at the start of each stage
@@ -757,7 +770,7 @@ export default async function build(kit) {
   const villageLights = { material: { uniforms: { uOn: harbourGlow } } };      // (here: the lamps along the quay at Port Ròn)
   let lastLook = -1e9, eveMin = -1;
   const evening = st => {
-    const min = st.time / 60; if (Math.abs(min - eveMin) < 0.02) return; eveMin = min;
+    const min = SHORT ? clamp(st.s / FIN, 0, 1) * 52 : st.time / 60; if (Math.abs(min - eveMin) < 0.02) return; eveMin = min;
     const e = eveAt(min), el = e.elev * DEG, lel = Math.max(e.elev, 2.5) * DEG;
     SUN.set(AZ.x * Math.cos(el), Math.sin(el), AZ.y * Math.cos(el));
     lightDir.set(AZ.x * Math.cos(lel), Math.sin(lel), AZ.y * Math.cos(lel));      // (the light itself never comes from below the land)
@@ -846,7 +859,7 @@ export default async function build(kit) {
       if (river || (y > WATER + 0.5 && height(q.p.x + q.r.x * (o + 60) * sd, q.p.z + q.r.z * (o + 60) * sd) < y)) return { x, z, y, out: V(q.r.x * sd, 0, q.r.z * sd) }; } return null; };
   const moments = {
     deer: { can: () => true, start(st) {                                     // a stag and two hinds cross the road ahead, from the hill down to the shore
-      const q = ahead(st, Math.max(55, st.speed * 9.5) + rand() * 12), herd = [deerMesh(true), deerMesh(false), deerMesh(false)];
+      const q = ahead(st, SHORT ? Math.max(42, st.speed * 5.6) : Math.max(55, st.speed * 9.5) + rand() * 12), herd = [deerMesh(true), deerMesh(false), deerMesh(false)];
       herd.forEach((d, i) => { d.userData.lag = i * (0.35 + rand() * 0.3); d.userData.off = (i - 1) * 2.5 + (rand() - 0.5) * 2; d.scale.setScalar(0.95 + rand() * 0.1); scene.add(d); });
       return { t: 0, q: { p: q.p.clone(), r: q.r.clone(), t: q.t.clone() }, herd, step(dt) { this.t += dt; let alive = false;
         for (const d of this.herd) { const t = this.t - d.userData.lag, run = t < 2.2 ? t / 2.2 * 0.4 : t < 3.2 ? 0.4 + (t - 2.2) * 0.03 : 0.43 + (t - 3.2) / 2.8 * 0.57;       // trot in, stop on the road for a look, then bound away
@@ -886,9 +899,21 @@ export default async function build(kit) {
   const momentsStep = (st, dt) => {
     if (st.time < M.last - 5) { M.active.forEach(a => a.step(1e4)); M.active = []; M.done.clear(); M.next = st.time + (3 + rand() * 3) * 60; }      // a new ride
     M.last = st.time;
-    if (st.time > M.next) { const names = Object.keys(moments).filter(n => !M.done.has(n) && moments[n].can(st)); if (!names.length && M.done.size) M.done.clear();
+    if (!SHORT && st.time > M.next) {      // (with a story, the story says when)
+      const names = Object.keys(moments).filter(n => !M.done.has(n) && moments[n].can(st)); if (!names.length && M.done.size) M.done.clear();
       M.next = st.time + (names.length ? 4 + rand() * 5 : 1.5) * 60; if (names.length) startMoment(names[(rand() * names.length) | 0], st); }
-    M.active = M.active.filter(a => a.step(dt)); };
+    M.active = M.active.filter(a => a.step(dt)); ferryStep(st, dt); };
+  // the ferry comes in as you ride down to the harbour, lights on, and ties up near the end of the quay (short road only)
+  let ferryIn = null;
+  const ferryStep = (st, dt) => {
+    if (!SHORT) return; const left = FIN - st.s;
+    if (!ferryIn && left < 1000 && left > 0) { const q = { p: V(0, 0, 0), t: V(0, 0, 0), r: V(0, 0, 0) }; road.at(FIN - 45, q);
+      const end = q.p.clone().addScaledVector(q.r, -48), mid = end.clone().addScaledVector(q.r, -190).addScaledVector(q.t, 130), from = end.clone().addScaledVector(q.r, -560).addScaledVector(q.t, 620);
+      const b = boatMesh(); scene.add(b); ferryIn = { b, t: 0, path: new THREE.CatmullRomCurve3([from, mid, end]) }; }
+    if (!ferryIn) return; if (left > 1400) { scene.remove(ferryIn.b); ferryIn = null; return; }
+    ferryIn.t += dt; const u = clamp(Math.max(ferryIn.t / 130, 1 - left / 1000), 0, 1), k = ferryIn.k = Math.max(ferryIn.k || 0, 1 - (1 - u) ** 1.6), p = ferryIn.path.getPointAt(k), d = ferryIn.path.getTangentAt(Math.min(k, 0.97));
+    ferryIn.b.position.set(p.x, WATER + 0.15 + Math.sin(ferryIn.t * 0.7) * 0.1, p.z); ferryIn.b.rotation.y = Math.atan2(d.x, d.z); ferryIn.b.userData.lights(1); };
+  if (kit.onCue) kit.onCue(name => { const m = moments[name]; if (m && (name === 'geese' || m.can(kit.state))) { M.active.push(m.start(kit.state)); return true; } });      // (geese may come over before sunset if the story wants them)
   const aimAt = v => { const f = camera.getWorldDirection(V(0, 0, 0)), yaw = Math.atan2(f.x * v.z - f.z * v.x, f.x * v.x + f.z * v.z); return [-yaw / DEG, Math.atan2(v.y, Math.hypot(v.x, v.z)) / DEG]; };
   window.__loch = { moment: name => startMoment(name, kit.state), M,          // (for testing)
     aim: what => { if (what === 'antisun') return aimAt(V(-SUN.x, 0.25, -SUN.z)); const a = M.active.find(m => m[what]); const o = a && (a[what].position || a[what][0].position); return o ? aimAt(o.clone().sub(camera.position)) : null; } };
````

### `world-sandbox.js` (verbatim diff)

````diff
diff --git a/world-sandbox.js b/world-sandbox.js
index 2fffc5e..888f3dc 100644
--- a/world-sandbox.js
+++ b/world-sandbox.js
@@ -26,7 +26,7 @@ addEventListener('error', e => say({ t: 'error', message: String(e.message || e.
 addEventListener('unhandledrejection', e => { const r = e.reason; say({ t: 'error', message: String(r && r.message || r) + where(r && r.stack) }); });
 const three = import('three');                     // started now, waited for when needed: the files may arrive first
 let THREE = null, files = {}, urls = {}, world = null, frame = null, renderFn = null, built = false;
-const each = [];
+const each = [], cues = [];
 const blob = (name, text) => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
 // world.js may import its own other files with ./name.js: each is given its own blob address, written in before it loads
 const js = (name, seen = []) => {
@@ -52,6 +52,7 @@ addEventListener('message', async e => {
   }
   if (m.t === 'init') build(m);
   if (m.t === 'frame') frame = m;
+  if (m.t === 'cue') for (const fn of cues) { try { fn(m.name); } catch (e) {} }      // a story asks for a sight, by name
 });
 const pose = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() });
 async function build(m) {
@@ -75,7 +76,7 @@ async function build(m) {
     file: fileUrl,
     texture: (name, o = {}) => { const u = fileUrl(name); if (!u) throw new Error('No file called ' + name + ' in the world folder'); const t = new THREE.TextureLoader().load(u);
       if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.repeat) t.repeat.set(...[].concat(o.repeat, o.repeat).slice(0, 2)); t.anisotropy = 8; return t; },
-    onFrame: fn => each.push(fn), setRender: fn => { renderFn = fn; },
+    onFrame: fn => each.push(fn), onCue: fn => cues.push(fn), setRender: fn => { renderFn = fn; },
     random: seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
     light: look => say({ t: 'look', look }) };
   if (typeof world.default !== 'function') throw new Error('world.js needs an "export default function" that builds the world');
@@ -159,6 +160,7 @@ export async function build({ THREE, scene, camera, renderer, files, onError, on
     init = { t: 'init', road: a, length: LEN, lane, fov: camera.fov, s: +start || 0 }; if (hello && !me.error) send({ ...init, road: a.slice(0) }); else me.busy = false; };
   me.step = (dt, lap, v, s, time, grade) => { camera.updateMatrixWorld(); camera.getWorldPosition(p); camera.getWorldQuaternion(q);
     send({ t: 'frame', p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], fov: camera.fov, s, lap, v, time, grade }); };
+  me.cue = name => send({ t: 'cue', name: String(name) });
   me.render = () => { renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); };
   me.resize = () => {};
   me.remove = () => box.remove();
````

### `index.html` (verbatim diff)

````diff
diff --git a/index.html b/index.html
index d6984c1..a5cead7 100644
--- a/index.html
+++ b/index.html
@@ -284,7 +284,7 @@
   <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
 </div>
 <div id="place"><button id="course" title="Choose where to ride. Changing place reloads the ride." aria-expanded="false">Course</button>
-  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button><button data-p="journey" title="One long road from a sea loch to a harbour, about 100 km, ridden over several days. Each ride picks up where the last one stopped.">Highland journey</button><button data-p="downhill" title="Climb to a high pass, then race 6.5 km down: hairpins, fast bends through a pinewood, and you steer. Too fast into a bend and you come off.">Downhill challenge</button><button data-p="worlds" title="Worlds you or your AI made with the world kit. They stay on this computer.">Your worlds…</button></div>
+  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button><button data-p="journey" title="One long road from a sea loch to a harbour, about 100 km, ridden over several days. Each ride picks up where the last one stopped.">Highland journey</button><button data-p="letters" title="A story told as you ride: seven letters that were never delivered, and 14 km of Highland road to carry them along. About 40 minutes.">Seven letters, a story</button><button data-p="downhill" title="Climb to a high pass, then race 6.5 km down: hairpins, fast bends through a pinewood, and you steer. Too fast into a bend and you come off.">Downhill challenge</button><button data-p="worlds" title="Worlds you or your AI made with the world kit. They stay on this computer.">Your worlds…</button></div>
 </div>
 <div id="newcourse" hidden role="status"><small>New course</small><b id="nc-name"></b><span id="nc-text"></span><div><button id="nc-go">Ride it</button><button id="nc-later">Later</button></div></div>
 <div id="ctl">
@@ -373,6 +373,8 @@
   <p>Press <b>Workouts</b>, set your FTP and choose one, or open your own .zwo, .erg or .mrc file. A smart trainer holds each target for you, so you only keep the pedals turning. If your legs stall it eases off until you spin up again. The gear keys make the whole workout 2 % easier or harder.</p>
   <h3>Highland journey</h3>
   <p>One long road, about 100 km, from a sea loch over a pass, through a pinewood and down a glen to a harbour village. Choose it from <b>Course</b>. Ride as far as you like: next time you open it, it picks up where you stopped. The top of the screen says which day it is, how far you have come and which stage you are on: tap it, or press <b>J</b>, for the map of the whole road, where each day ended and the climbs ahead.</p>
+  <h3>Seven letters</h3>
+  <p>A story told as you ride, on a 14 km version of the Highland road, about 40 minutes. In 1961 Ishbel carried the post along it by bicycle, and seven of her own letters were never delivered. Each one is told where it was written. Nothing to choose and no way to fail: just ride. Open the map (<b>J</b>) to read the letters you have found again, or to turn the story or its captions off.</p>
   <h3>Downhill challenge</h3>
   <p>A climb with hairpins to a high pass, then about 6.5 km down: more hairpins on the open mountainside, fast bends through a pinewood, and a run along a glen to the line. Here you steer: <b>← →</b> (or <b>A D</b>), or move the mouse left and right; on a phone or tablet, hold either side of the screen. Brake with <b>↓</b>, <b>Space</b>, the mouse button or the Brake button. The tyres only grip so much, and braking uses some of it, so slow down before the bend, not in it. Too fast and you run wide, and off the road you come off. A warning shows each sharp bend and how fast you can take it. Your best times are kept on this computer. <b>Skip to the top</b> starts you at the summit.</p>
   <h3>Your worlds</h3>
@@ -579,7 +581,7 @@ const EVENING = GRAVEL && new URLSearchParams(location.search).get('theme') ===
 // ?world=<id>: one of your own worlds (world-sandbox.js, my-worlds.js), made with the world kit and kept in this browser. Like the two
 // Passes it brings its own ground, sky and light, but it is drawn in a walled-off frame underneath the ride, which draws the handlebars on top.
 const USERW = /^[a-z0-9]{4,12}$/.test(new URLSearchParams(location.search).get('world') || '') ? new URLSearchParams(location.search).get('world') : null;
-const JOURNEY = !USERW && new URLSearchParams(location.search).get('journey') === 'highlands' ? 'highlands' : null, CHALLENGE = !USERW && !JOURNEY && new URLSearchParams(location.search).get('challenge') === 'downhill' ? 'downhill' : null, INWORLD = USERW || JOURNEY || CHALLENGE;      // a journey: one long road, ridden over several days, built like a world and run in the same sandbox
+const JOURNEY = !USERW && ['highlands', 'seven-letters'].includes(new URLSearchParams(location.search).get('journey')) ? new URLSearchParams(location.search).get('journey') : null, STORY = JOURNEY === 'seven-letters' ? JOURNEY : null, CHALLENGE = !USERW && !JOURNEY && new URLSearchParams(location.search).get('challenge') === 'downhill' ? 'downhill' : null, INWORLD = USERW || JOURNEY || CHALLENGE;      // a journey: one long road, ridden over several days, built like a world and run in the same sandbox
 const LAKESIDE = !INWORLD && new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
 const PASS = GRAVEL || LAKESIDE || !!INWORLD;
 const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
@@ -640,7 +642,7 @@ const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'por
 if (COAST) $('loadmsg').textContent = 'Building the headland…';
 if (PORT) $('loadmsg').textContent = 'Opening the gate…';
 if (USERW) $('loadmsg').textContent = 'Opening your world…';
-else if (JOURNEY) $('loadmsg').textContent = 'Packing the panniers…';
+else if (JOURNEY) $('loadmsg').textContent = STORY ? 'Finding the post bag…' : 'Packing the panniers…';
 else if (CHALLENGE) $('loadmsg').textContent = 'Pumping up the tyres…';
 else if (PASS) $('loadmsg').textContent = EVENING ? 'Lighting the lanterns…' : GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
 if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
@@ -669,8 +671,8 @@ if (COURSE !== 'valley') {
 // Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
 // when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
 {
-  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'worlds' : JOURNEY ? 'journey' : CHALLENGE ? 'downhill' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
-  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'alpine-winter' ? '?theme=alpine-winter' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'journey' ? '?journey=highlands' : place === 'downhill' ? '?challenge=downhill' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
+  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'worlds' : STORY ? 'letters' : JOURNEY ? 'journey' : CHALLENGE ? 'downhill' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
+  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'alpine-winter' ? '?theme=alpine-winter' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'journey' ? '?journey=highlands' : place === 'letters' ? '?journey=seven-letters' : place === 'downhill' ? '?challenge=downhill' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
   const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
   if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
   for (const b of list.children) {
@@ -795,13 +797,15 @@ const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) *
 // your own world: its files come from this browser's store, and it runs in the sandbox. If it has gone, back to the Alps.
 const myWorlds = USERW ? await import('./my-worlds.js?v=1') : null, myWorld = USERW ? await myWorlds.get(USERW).catch(() => null) : null;
 if (USERW && !myWorld) { location.replace(location.pathname); await new Promise(() => {}); }
-const journeyFiles = JOURNEY || CHALLENGE ? await (async () => { const base = JOURNEY ? './journeys/' + JOURNEY + '/' : './challenges/' + CHALLENGE + '/', list = await (await fetch(base + 'files.json')).json(), files = {};
+const journeyFiles = JOURNEY || CHALLENGE ? await (async () => { const base = JOURNEY ? './journeys/highlands/' : './challenges/' + CHALLENGE + '/', list = await (await fetch(base + 'files.json')).json(), files = {};
   // six at a time, and a file the server turns away (too many at once, or a hiccup) is asked for again a little later
   const get = async name => { for (let k = 0; ; k++) { try { const r = await fetch(base + name); if (r.ok) return r.arrayBuffer(); if (k >= 5 || (r.status < 500 && r.status !== 429)) throw new Error(name + ': ' + r.status); } catch (err) { if (k >= 5) throw err; }
     await new Promise(ok => setTimeout(ok, 400 * 2 ** k)); } };
-  const todo = list.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const [name, type] = todo.shift(); files[name] = { type, buf: await get(name) }; } })); return files; })() : null;
+  const todo = list.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const [name, type] = todo.shift(); files[name] = { type, buf: await get(name) }; } }));
+  if (STORY) files['short.js'] = { type: 'text/javascript', buf: new TextEncoder().encode('export const SHORT = true;').buffer };      // the same land, on a 14 km road
+  return files; })() : null;
 const worldErr = [], worldErrSay = t => { worldErr.push(t); if (window.worldErr) window.worldErr(t); };
-const passW = INWORLD ? await (await import('./world-sandbox.js?v=3')).build({ THREE, scene, camera, renderer, files: USERW ? myWorld.files : journeyFiles, onError: worldErrSay, onLook: l => { if (window.worldLook) window.worldLook(l); } })
+const passW = INWORLD ? await (await import('./world-sandbox.js?v=4')).build({ THREE, scene, camera, renderer, files: USERW ? myWorld.files : journeyFiles, onError: worldErrSay, onLook: l => { if (window.worldLook) window.worldLook(l); } })
   : PASS ? await (await import(GRAVEL ? './alpine-world.js?v=6' : './lakeside-world.js?v=1')).build({ scene, camera, renderer, winter: EVENING }) : null;
 if (PASS) addEventListener('resize', () => passW.resize());
 
@@ -3728,14 +3732,14 @@ const JM = JOURNEY && passW.route ? (() => {
     card.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:8;width:min(360px,calc(100vw - 36px));box-sizing:border-box;padding:22px;border-radius:18px;background:rgba(20,16,12,.9);border:1px solid rgba(255,255,255,.3);color:#fff;text-align:center;font:14px/1.45 -apple-system,Segoe UI,sans-serif;backdrop-filter:blur(8px)';
     card.innerHTML = `<div style="font-size:19px;font-weight:600;margin-bottom:6px">You made it</div><div style="opacity:.8;margin-bottom:16px">You rode all ${Math.round(finish / 1000)} km of the ${name} in ${save.rides} ride${save.rides === 1 ? '' : 's'}.</div><button id="jd-again" style="font:inherit;border:0;border-radius:999px;padding:10px 18px;background:#ffcf8f;color:#2a1b0a;font-weight:600;cursor:pointer;margin:0 4px 8px">Start again from the loch</button><button id="jd-end" style="font:inherit;border:1px solid rgba(255,255,255,.4);border-radius:999px;padding:9px 16px;background:none;color:#fff;cursor:pointer;margin:0 4px">Ride the last few km again</button>`;
     document.body.appendChild(card);
-    card.querySelector('#jd-again').onclick = () => { save = { s: 0, rides: 0, done: 0, began: Date.now() }; persist(); begin(0); card.remove(); toast('A new journey begins'); };
+    card.querySelector('#jd-again').onclick = () => { save = { s: 0, rides: 0, done: 0, began: Date.now() }; persist(); if (st.story) st.story.reset(); begin(0); card.remove(); toast('A new journey begins'); };
     card.querySelector('#jd-end').onclick = () => { begin(finish - 4000); card.remove(); };
     begin(finish - 4000);
   } else begin(save.s);
   const arrive = () => {
     arrived = true; st.s = finish - 0.1; st.v = 0; save.s = finish; save.done = Date.now(); if (!counted) { counted = true; save.rides++; } (save.ends ||= [])[save.rides - 1] = finish; persist(); show();
     lapSay(`Day ${save.rides} · ${Math.round(finish / 1000)} km`, 'You have arrived', true, 14); toast(stages.length ? stages[stages.length - 1].name : 'The end of the road');
-    setTimeout(() => { if (!st.stopped) stopRide(); }, 7000); };
+    const end = () => { if (st.stopped) return; if (st.story && st.story.speaking) setTimeout(end, 1500); else stopRide(); }; setTimeout(end, 7000); };      // (a story is let finish)
   return { finish, stages, name, get counted() { return counted; }, get arrived() { return arrived; }, get stage() { return stageI; }, save: () => save, step() {
     if (arrived) { st.s = finish - 0.1; st.v = 0; return; }
     if (st.s >= finish || (prev > finish - 500 && st.s < 500)) { arrive(); return; }      // (past the end, the road would wrap back to the start)
@@ -3746,6 +3750,8 @@ const JM = JOURNEY && passW.route ? (() => {
 })() : null;
 if (JM) addEventListener('pagehide', () => { const sv = JM.save(); if (!sv.done) { sv.s = st.s; if (JM.counted) (sv.ends ||= [])[sv.rides - 1] = st.s; try { localStorage.setItem('golden-hour-ride-journey-' + JOURNEY, JSON.stringify(sv)); } catch (e) {} } });
 st.journey = JM;                                            // for testing
+// a story told along the way (story/player.js); if it cannot be loaded, the road is simply quiet
+if (STORY && JM) import('./story/player.js?v=2').then(m => m.start({ id: STORY, st, finish: JM.finish, toast, audio: () => audio, duck: v => { snd.duck = v; }, cue: n => passW.cue && passW.cue(n), grade: () => grade })).then(s => { st.story = s; const g = document.getElementById('jm-st'); if (g) g.after(s.panel); }).catch(err => console.warn('story', err));
 
 // the journey map: the whole road from above with the part you have ridden, where each day ended, the stages, and the climb profile. Tap the bar at the top or press J.
 const JMAP = JM ? (() => {
@@ -3803,10 +3809,10 @@ const JMAP = JM ? (() => {
     box.querySelector('#jm-sub').textContent = sv.done && left < 0.1 ? `All ${Math.round(JM.finish / 1000)} km ridden in ${sv.rides} ride${sv.rides === 1 ? '' : 's'}` :
       `Day ${sv.rides + (JM.counted ? 0 : 1)} · ${(at / 1000).toFixed(1)} km ridden · ${left.toFixed(1)} km to go`;
     box.querySelector('#jm-st').innerHTML = JM.stages.map((sg, i) => { const b = i + 1 < JM.stages.length ? JM.stages[i + 1].at : JM.finish, f = Math.max(0, Math.min(1, (at - sg.at) / (b - sg.at)));
-      return `<div style="opacity:${f > 0 ? 1 : .6}"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${PAL[i % PAL.length]};margin-right:6px"></span>${sg.name}<div style="height:3px;border-radius:2px;background:rgba(255,255,255,.15);margin-top:4px"><div style="height:100%;width:${f * 100}%;border-radius:2px;background:#ffcf8f"></div></div><div style="opacity:.6;font-size:11px;margin-top:2px">${((b - sg.at) / 1000).toFixed(0)} km${f >= 1 ? ' · done' : f > 0 ? ' · ' + ((b - Math.max(at, sg.at)) / 1000).toFixed(1) + ' km left' : ''}</div></div>`; }).join('');
+      return `<div style="opacity:${f > 0 ? 1 : .6}"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${PAL[i % PAL.length]};margin-right:6px"></span>${sg.name}<div style="height:3px;border-radius:2px;background:rgba(255,255,255,.15);margin-top:4px"><div style="height:100%;width:${f * 100}%;border-radius:2px;background:#ffcf8f"></div></div><div style="opacity:.6;font-size:11px;margin-top:2px">${+((b - sg.at) / 1000).toFixed(JM.finish < 3e4 ? 1 : 0)} km${f >= 1 ? ' · done' : f > 0 ? ' · ' + ((b - Math.max(at, sg.at)) / 1000).toFixed(1) + ' km left' : ''}</div></div>`; }).join('');
   };
   let tick = 0; const loop = () => { if (box.hidden) return; draw(); tick = setTimeout(() => requestAnimationFrame(loop), 120); };
-  const open = v => { box.hidden = !v; clearTimeout(tick); if (v) loop(); };
+  const open = v => { box.hidden = !v; clearTimeout(tick); if (v) { if (st.story) st.story.draw(); loop(); } };
   document.getElementById('jbar').onclick = e => { e.stopPropagation(); open(true); };
   box.onclick = e => { if (e.target === box) open(false); }; box.querySelector('#jm-x').onclick = () => open(false);
   addEventListener('keydown', e => { if ((e.key === 'j' || e.key === 'J') && !e.metaKey && !e.ctrlKey && !e.altKey) open(box.hidden); if (e.key === 'Escape') open(false); });
@@ -4836,7 +4842,7 @@ function stepXmas(dt) {
    Music is one slow piece per season. It never restarts with a jump: each time round, the last six seconds fade out
    while the first six fade in over them, and the next time round is always queued before the present one ends. */
 const SND_KEY = 'golden-hour-ride-sound', MUSIC_X = 6;
-const snd = { world: true, music: false, wv: 0.6, mv: 0.5, bufs: {}, emit: null, mus: { next: 0, last: -1, live: [] }, spose: mkPose() };
+const snd = { duck: 1, world: true, music: false, wv: 0.6, mv: 0.5, bufs: {}, emit: null, mus: { next: 0, last: -1, live: [] }, spose: mkPose() };
 try { const k = JSON.parse(localStorage.getItem(SND_KEY)); if (k) for (const f of ['world', 'music', 'wv', 'mv']) if (typeof k[f] === typeof snd[f]) snd[f] = k[f]; } catch {}
 const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.ac.decodeAudioData(b)).catch(() => null);
 // where each sound lives: [file, how far round the course (0 to 1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud]
@@ -4871,7 +4877,7 @@ function stepSound() {
   if (snd.world && !snd.emit) startWorld();
   if (snd.emit) {
     const e = snd.emit, m = camera.matrixWorld.elements, cx = camera.position.x, cz = camera.position.z;
-    e.bus.gain.setTargetAtTime(snd.world ? snd.wv : 0, t, 0.4);
+    e.bus.gain.setTargetAtTime((snd.world ? snd.wv : 0) * snd.duck, t, 0.4);      // (duck: quieter while a story is being told)
     for (const s of e.list) {
       const dx = s.x - cx, dz = s.z - cz, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / s.range);
       s.g.gain.setTargetAtTime(near * near * s.gain, t, 0.3);
@@ -4883,7 +4889,7 @@ function stepSound() {
   const mu = snd.mus;
   if (snd.music && !mu.bus) startMusic();
   if (mu.bus) {
-    mu.bus.gain.setTargetAtTime(snd.music ? snd.mv * 0.8 : 0, t, 0.5);
+    mu.bus.gain.setTargetAtTime((snd.music ? snd.mv * 0.8 : 0) * snd.duck, t, 0.5);
     mu.lp.frequency.setTargetAtTime(18000 - 14500 * wx.rain, t, 1);                           // softer and duller in the rain
     if (snd.music && mu.buf && t >= mu.last) {              // the present time round has begun: queue the one after it
       const first = !mu.next || mu.next < t, when = first ? t + 0.1 : mu.next, dur = mu.buf.duration;
@@ -5812,6 +5818,7 @@ function tick() {
   }
   st.s = (st.s + st.v * dt) % LEN;
   if (JM) JM.step(dt);
+  if (st.story) st.story.step(dt);
   if (DH) DH.step(dt);
   if (stepSeason) stepSeason();
   grade += (pose.t.y * 100 - grade) * Math.min(1, dt * 2);
@@ -5868,7 +5875,7 @@ function tick() {
   lens.uniforms.uTime.value = uTime.value; lens.uniforms.uRain.value = wx.rain; lens.uniforms.uSnow.value = wx.snow; lens.uniforms.uPaint.value = wx.paint;
   if (audio) {
     const t = audio.ac.currentTime;
-    audio.amb.gain.setTargetAtTime(snd.world ? Math.min(1.67, snd.wv / 0.6) : 0, t, 0.15);      // the slider's usual place (60) leaves these as they always were
+    audio.amb.gain.setTargetAtTime((snd.world ? Math.min(1.67, snd.wv / 0.6) : 0) * snd.duck, t, snd.duck < 1 ? 0.4 : 0.15);      // the slider's usual place (60) leaves these as they always were
     audio.wind.g.gain.setTargetAtTime(Math.min(0.5, st.v * st.v / 400 * 0.35 + (GRAVEL ? 0.07 * smooth(170, 280, pose.p.y) : 0)), t, 0.2);      // (and a wind that never drops on top of the Alpine Pass)
     audio.wind.f.frequency.setTargetAtTime(300 + st.v * 40, t, 0.2);
     audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (XMAS || EVENING ? 0.8 : COAST ? 0.4 : 1), t, 0.2);   // kept under the wind at every speed; on snow the hiss is mostly crunch, and stays as quiet as it was
````

## Our code today (origin/main `77854ab`)

- `src/main.ts:87`: `const JOURNEY = !WORLD && params.get('journey') === 'highlands' ? 'highlands' : null;` `:89` `TRIP`, `:112` loads `ui/journey`, `:114` `trip.journeyFiles('/journeys/' + JOURNEY + '/')`, `:123` `initPlaces(..., JOURNEY ? 'journey' : …)`, `:125` `RIDE_ID = … 'journey-' + JOURNEY`, `:178` `trip.startJourney(JOURNEY!, …)`.
- `src/ui/journey.ts:15` `journeyFiles(base)` (plan 31 changes its insides); `:28` `startJourney(id, …)` uses `journeyKey(id)` and falls back to the name 'Highland journey'; `:63` arrival: `setTimeout(() => { if (!st.stopped) stopRide(); }, 7000)`; `:41` `jd-again` resets the save.
- `src/ui/journey-map.ts:88` fills `#jm-st` (the stages list); the story panel goes after it. `:93` writes each stage's length as `toFixed(0)` km; upstream now uses one decimal when the road is under 30 km (`toFixed(JM.finish < 3e4 ? 1 : 0)`), since the short road's stages are 1–3 km.
- Other places that assume the only journey is the Highland one (`git grep -n "journey-highlands\|journey=highlands\|Highland journey" src e2e public/remote-laptop.js`): `src/ui/ride-log.ts:29` `regionOf` names every `journey-*` ride "Highland journey"; `e2e/coast.spec.ts:9` lists the exact `#places` buttons; `src/main.ts:193` falls back to 'Highland journey' only when the world has no name (fine). `e2e/journey.spec.ts` and `src/course/world-check.test.ts:134` concern the Highland journey itself and stay.
- `src/ui/menu.ts:14` `initPlaces(…, trip: 'journey' | 'downhill' | null)`; `:18` builds `?journey=highlands`.
- `src/scene/world-sandbox.ts`: the frame code is a template string; its `message` listener at `:33`, the kit's `onFrame` at `:73`; the host object's `step()` at `:133–137`.
- `src/audio/world.ts:69` (world emitters bus), `:80` (music bus), `src/audio/wind.ts:42` (`amb`): the three gains upstream ducks (only needed once there are recordings).
- `src/storage/keys.ts:25` `journeyKey`.
- `index.html:28` the places list, `:105–106` Help "Highland journey", `:131` Help key J.
- `st.grade` is in % (`src/state.ts:24`), as upstream's `grade`; `st.stopped` exists (`:21`).

## Target files

| File | New / change | What |
|---|---|---|
| `src/core/story.ts` | new, pure | `captionLines(text)` (upstream `lines`: split into ≤ 92-char lines, each with its share of time, `secs = words / WPS`), `duePiece(pieces, heard, s)` (upstream `due`), `mayBegin(grade, s, at)` (steep hold), `readStorySave(raw)` (validates `{ heard: string[], on, captions }`, defaults `{ heard: [], on: true, captions: true }`), `foundLetters(pieces, heard, s)`. Constants `WAIT 7, SLACK 1500, WPS 2.4, STEEP 7.4, HOLD 350`. |
| `src/core/story.test.ts` | new | 90 % coverage. |
| `src/story/seven-letters.ts` | new | The text: `seven-letters.js` as typed data (`title`, `voices`, `pieces`), `voiced = false`, `times` kept for later. Loaded with a dynamic `import()` only on this journey. |
| `src/ui/story.ts` | new | Upstream `player.js` typed: caption element, step, map panel. DOM and timing only; the rules come from `core/story.ts`. |
| `src/storage/keys.ts` | change | `storyKey(id) = 'golden-hour-ride-story-' + id`. |
| `src/main.ts` | change | `JOURNEY` accepts `seven-letters`; `STORY`; files base stays `/journeys/highlands/`; `short.js` override; start the story; call its `step`. |
| `src/ui/journey.ts` | change | Arrival waits while `st.story?.speaking`; `jd-again` calls `st.story?.reset()`; loading text "Finding the post bag…". |
| `src/ui/journey-map.ts` | change | On open: `st.story?.draw()`; the panel sits after `#jm-st`. |
| `src/ui/menu.ts` | change | `trip` gains `'letters'`; `go('letters')` → `?journey=seven-letters`. |
| `src/scene/world-sandbox.ts` | change | Frame side: `cues` list, `kit.onCue`, `m.t === 'cue'`; host side: `cue(name)` sends `{ t: 'cue', name: String(name) }`. |
| `src/ui/journey-map.ts` (again) | change | `:93`: stage length with one decimal when the finish is under 30 km. |
| `src/ui/ride-log.ts` | change | `:29` `regionOf`: `journey-seven-letters` → "Seven letters", other `journey-*` → "Highland journey". |
| `e2e/coast.spec.ts` | change | `:9`: the expected `#places` list gains "Seven letters, a story" after "Highland journey". |
| `src/state.ts` | change | `story?: { step(dt: number): void; draw(): void; reset(): void; speaking: boolean; panel: HTMLElement }`. |
| `public/journeys/highlands/world.js` | change | Upstream diff above (SHORT, ferry, `onCue`). |
| `public/journeys/highlands/short.js` | new | `export const SHORT = false;` (as upstream). |
| `public/journeys/highlands/files.json` | change | Add `["short.js", "text/javascript"]` after `world.js` (our 2/3-column format). |
| `index.html` | change | Places button, Help paragraph, caption and panel markup (or created in `ui/story.ts`). |
| `src/styles/app.css`, `src/styles/tokens.css`, `DESIGN.md` | change | Caption and letter styles, two tokens (see DESIGN). |
| `e2e/story.spec.ts`, `e2e/fixtures/worlds/story/world.js` | new | See tests. |
| `README.md` | change | Credit: story text and short road from upstream (MIT). |

## Steps

1. **World file.** `git diff 3068f6f^ 3068f6f -- journeys/highlands/world.js > /tmp/a.patch` in a checkout with `upstream` fetched, then `git apply --directory=public /tmp/a.patch`. Add `public/journeys/highlands/short.js` and the `files.json` entry. The Highland journey is unchanged (`SHORT = false`).
2. **Sandbox cue.** In the frame template of `world-sandbox.ts`: `const each = [], cues = [];`, in the listener `if (m.t === 'cue') for (const fn of cues) { try { fn(m.name); } catch (e) {} }`, in the kit `onCue: fn => cues.push(fn)`. Host object: `cue(name: string) { send({ t: 'cue', name: String(name) }); }` and add it to the returned type. `public/world-kit/KIT.md`: one line documenting `kit.onCue(fn)` (optional, called with a name the page asks for).
3. **Route.** `main.ts:87`: `const JOURNEY = !WORLD && ['highlands', 'seven-letters'].includes(params.get('journey') ?? '') ? params.get('journey') : null, STORY = JOURNEY === 'seven-letters' ? JOURNEY : null;`. Files: `trip.journeyFiles('/journeys/highlands/')` for both, then `if (STORY) files['short.js'] = { type: 'text/javascript', buf: new TextEncoder().encode('export const SHORT = true;').buffer };`. `RIDE_ID` stays `'journey-' + JOURNEY` (so `journey-seven-letters`), and `startJourney(JOURNEY, …)` gives the short road its own save key for free.
4. **Menu.** `initPlaces(…, STORY ? 'letters' : JOURNEY ? 'journey' : …)`; `menu.ts:18`: `place === 'letters' ? '?journey=seven-letters' : …`. `index.html:28`: after the Highland journey button, upstream's button verbatim: `<button data-p="letters" title="A story told as you ride: seven letters that were never delivered, and 14 km of Highland road to carry them along. About 40 minutes.">Seven letters, a story</button>` (so `#course` reads "Seven letters, a story ▾").
5. **Pure rules (`core/story.ts`).** Port `lines`, `due`, the steep rule and the save shape from `player.js` as functions (signatures in the table). `captionLines` returns `{ list: { t: string; at: number }[]; secs: number }` exactly as upstream (weights `words + 1.6`, split at `[.?!]`, 92-char limit, paragraphs at `\n`).
6. **Story text (`src/story/seven-letters.ts`).** Copy `seven-letters.js` unchanged, typed as `export const title: string; voices: Record<string, string>; pieces: Piece[]` with `Piece = { id; at; who; letter?; place?; text; cue?: [string, number] }`. Set `export const voiced = false;` with a comment pointing to OPEN_ISSUES. Keep `times` (needed only with recordings).
7. **Player (`ui/story.ts`).** Port `player.js` with these changes:
   - No `fetch` of mp3s at all while `voiced` is false (the branch stays for later, behind `voiced`).
   - Colours and fonts from CSS classes in `app.css` (`#story-cap`, `#story-who`, `#story-line`, `#story-panel`, `.story-letter`), not `cssText` (DESIGN rule 1).
   - Panel built with `createElement`/`textContent`, not `innerHTML` with the text (the text is ours, but keep the house style; `white-space: pre-line` for the letter).
   - Save via `storage/local.ts` `read`/`write` and `storyKey`, through `readStorySave`.
   - `duck` is a no-op while `voiced` is false (keep the parameter for later); `cue(n)` calls `world.cue(n)`; `grade()` reads `st.grade`; `arrived()` reads the trip.
   - The Captions switch and "Hear it again" are rendered only when `voiced` is true.
   - Reduced motion: the caption's 0.5 s opacity transition is kept (a fade is fine under `prefers-reduced-motion`; DESIGN has no rule against it).
8. **Main loop.** After `stepTrip` is created: `if (STORY && stepTrip) void import('./ui/story').then(m => m.startStory({ … })).then(s => { st.story = s; $('jm-st').after(s.panel); }).catch(err => report('story', err));` (use the diag ring like other optional parts). In the frame: `st.story?.step(dt)`.
9. **Map and log.** `journey-map.ts:93`: `toFixed(t.finish < 3e4 ? 1 : 0)` for the stage length. `ride-log.ts:29`: name `journey-seven-letters` "Seven letters". `e2e/coast.spec.ts:9`: add "Seven letters, a story" to the expected list.
10. **Journey UI.** `journey.ts:63`: `const end = () => { if (st.stopped) return; if (st.story?.speaking) setTimeout(end, 1500); else stopRide(); }; setTimeout(end, 7000);`. `jd-again`: `st.story?.reset()`. Loading text: `main.ts:113` `setLoadMsg(CHALLENGE ? 'Pumping up the tyres…' : 'Packing the panniers…')` gains "Finding the post bag…" for `STORY`. The bar and map title come from the world (`journey.name` = "Seven letters").
11. **Help.** After "Highland journey" in `index.html`, upstream's paragraph verbatim: "A story told as you ride, on a 14 km version of the Highland road, about 40 minutes. In 1961 Ishbel carried the post along it by bicycle, and seven of her own letters were never delivered. Each one is told where it was written. Nothing to choose and no way to fail: just ride. Open the map (**J**) to read the letters you have found again, or to turn the story or its captions off." with heading "Seven letters".
12. **README credit** and an OPEN_ISSUES line: "Seven letters (upstream 3068f6f): captions only; the 13 ElevenLabs recordings are not copied (same reason as plan 12)."

## Tests

- **Unit (`core/story.test.ts`, ≥ 90 %):**
  - `captionLines`: a short sentence is one line with `at 0`; a 300-char paragraph splits at sentence ends into lines ≤ 92 chars (except a single longer sentence); `\n` starts a new line; `at` values rise from 0 and stay < 1; `secs` = Σ(words + 1.6) / 2.4.
  - `duePiece`: first unheard piece with `at ≤ s < at + 1500`; heard pieces skipped; none before the first `at`; none 1500 m past.
  - `mayBegin`: false at grade 8 when `s < at + 350`, true at grade 8 when `s ≥ at + 350`, true at grade 5.
  - `readStorySave`: null, damaged JSON, `heard` not an array, non-string ids → defaults / filtered; a good save round-trips.
  - `foundLetters`: only pieces with `letter`, heard or passed by more than SLACK.
- **E2E (`e2e/story.spec.ts`)**, with `permissions: ['local-network-access']` like `journey.spec.ts`:
  - Route `**/journeys/highlands/files.json` to `[['world.js','text/javascript'],['short.js','text/javascript']]` and `world.js` to a stand-in `e2e/fixtures/worlds/story/world.js`: a copy of `fixtures/worlds/journey/world.js` that does `import { SHORT } from './short.js'` and exports `journey = { name: SHORT ? 'Seven letters' : 'Not short', stages: [...] }`, and registers `kit.onCue(n => kit.light(<a look that `checkLook` in `src/scene/world-sandbox.ts` accepts, different from the start look>))`, a side effect the host can read back through `onLook`. The bar or map title then proves the `short.js` override reached the world, and `ride.story`/`world.cue('geese')` proves the cue round trip.
  - `/?journey=seven-letters`: `#course` reads "Seven letters, a story ▾"; Help lists "Seven letters".
  - The first piece is `e1` at 60 m (from the verbatim file). Start with `ride.s` at 0 and let it ride past 60 m (or set `ride.s = 70`): `#story-cap` becomes visible within 4 s (3 s initial quiet plus a frame) and `#story-who` reads "Eilidh".
  - Story off in the map: the caption hides; the switch is kept after reload (`golden-hour-ride-story-seven-letters`). The map shows no Captions switch and no "Hear it again".
  - No request matches `/assets/story/` or `.mp3`; no console errors.
  - `/?journey=highlands` is unchanged: no `#story-panel`, `SHORT` false (existing `journey.spec.ts` stays green).

## DESIGN.md

New entry **Story captions** (plan 32): `#story-cap` centred, 27 % from the bottom (on screens ≤ 640px: 92px from the top, 18px), max 720px, serif 21px/1.42 (`Georgia, "Times New Roman", serif`, the only serif in the UI), `--c-white` with a two-layer shadow `--shadow-70` / `--shadow-60`; the speaker line 11px 600 uppercase `.12em` at opacity .8. Upstream shows it always; keep it visible in `body.clean` (it is the story) but hidden while loading. **Story panel** in the journey map: rule `--white-16`; pill buttons with a `--white-40` border; the open letter's button `--c-accent` on `--c-on-accent`; the letter on paper: **new tokens** `--c-letter-paper: #f3ead6` and `--c-letter-ink: #33291c`, radius 10px, serif 16px/1.55, `white-space: pre-line`.

Upstream colour mapping: `#fff` → `--c-white`; `rgba(0,0,0,.75)` → `--shadow-70` (nearest step; or add `--shadow-75` if exactness matters); `rgba(0,0,0,.6)` → `--shadow-60`; `rgba(255,255,255,.16)` → `--white-16`; `rgba(255,255,255,.4)` → `--white-40`; `#ffcf8f` → `--c-accent`; `#2a1b0a` → `--c-on-accent`; `#f3ead6`, `#33291c` → the two new tokens.

## Risks

- **No voices:** captions only is a weaker experience than upstream's. The story reads well as text (that is upstream's own fallback), but say so in the release note.
- **World diff size:** the `world.js` change is ~150 lines in a 1 000-line file we do not otherwise maintain. Applying upstream's diff verbatim keeps us mergeable; do not hand-edit it.
- **Cue across the sandbox:** the cue is a fire-and-forget message; if the world ignores it nothing breaks.
- **Pixel/first-frame gates:** `e2e/smoke.spec.ts` does not load journeys; the short road builds faster than the long one.
- **Licence:** the story text is upstream's (MIT, © 2026 Jamie Marsland). Credit it in README like the world.

## Acceptance

`npm run verify` passes, with `src/core/story.ts` at ≥ 90 % coverage and the new `e2e/story.spec.ts` green.
