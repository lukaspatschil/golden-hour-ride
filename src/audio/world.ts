/* World sounds and music (upstream 722d006, ff80d91). Recordings belong to places: each is a loop that gets louder as you
   ride up to it and sits on its side of the road; one sound lies under everything and thins out in the rain. Music loops
   with a six-second crossfade. Only files listed in ./files.json are ever fetched (from public/audio/), so with none
   listed nothing is requested and only the World slider's wind, tyres and rain remain. See docs/audio.md. */
import files from './files.json';
import { st } from '../state';
import { loadSound, saveSound, type SoundPrefs } from '../storage/prefs';
import { report } from '../diag/ring';
import { seasonGains } from '../core/seasons';
import { musicFade, SOUNDS, SHEEP, SEASON_SOUNDS, placeSounds, biggestFlocks, falloff, panFor, parseFiles, musicFor, type Placed } from '../course/sounds';

type Kind = 'world' | 'music';
interface Emit extends Placed { g: GainNode; pan: StereoPannerNode }
type Cam = { position: { x: number; z: number }; matrixWorld: { elements: ArrayLike<number> } };
type Road = { at: (s: number, out: { p: { x: number; y: number; z: number }; t: { x: number; y: number; z: number }; r: { x: number; y: number; z: number } }) => unknown };

const FILES = parseFiles(files), MUSIC_X = 6;
export const snd: SoundPrefs = loadSound();
let dryBed = false;
let ac: AudioContext | null = null, cam: Cam | null = null, spots: Placed[] = [], bed: [string, number] | null = null, music = '';
let emit: { bus: GainNode; list: Emit[]; bed: Emit | null; year: Emit[] } | null = null;
let year: (() => number) | null = null, yearSpots: Placed[] = [];    // the Four Seasons: where in the year, and its listed loops (gain = season index)
const mus: { bus?: GainNode; lp?: BiquadFilterNode; buf?: AudioBuffer | null; next: number; last: number; off: number; live: AudioBufferSourceNode[] } = { next: 0, last: -1, off: 0, live: [] };
const bufs: Record<string, Promise<AudioBuffer | null>> = {};
const sndBuf = (name: string) => bufs[name] ??= fetch(`audio/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ac!.decodeAudioData(b)).catch(() => null);
let changed = () => {};

/** Is there music to play on this ride? */
export const hasMusic = (): boolean => FILES.has(music);

/** Where this course's sounds are, and which music is its own. Only listed files count. */
export function placeWorldSound(camera: Cam, road: Road, len: number, courseId: string, xmas: boolean, built: Record<string, unknown>, yearOf: (() => number) | null = null): void {
  cam = camera; music = musicFor(xmas); year = yearOf;
  yearSpots = yearOf ? SEASON_SOUNDS.map((name, k) => ({ name, x: 0, z: 0, range: 0, gain: k })).filter(s => FILES.has(s.name)) : [];
  const c = xmas ? undefined : SOUNDS[courseId], pose = { p: { x: 0, y: 0, z: 0 }, t: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 } };
  spots = placeSounds(c, len, s => road.at(s, pose) as typeof pose);
  if (c?.flocks) for (const [x, z] of biggestFlocks((built['spots'] ?? []) as [number, number, number][], Number(built['fields'] ?? 0))) spots.push({ ...SHEEP, x, z });
  spots = spots.filter(s => FILES.has(s.name));
  bed = c?.bed && FILES.has(c.bed[0]) ? c.bed : null; dryBed = !!c?.dry;
}

const BEDS: Record<string, [string, number] | null> = { birds: ['birds', 0.5], pines: ['pines', 0.35], sea: ['sea', 1], winter: ['season-winter', 0.3], none: null };
/** Your worlds: no placed sounds, only the bed the world's look asks for (birds if none); silent unless that file is listed. */
export function worldBed(sound: string | null): void { spots = []; const b = BEDS[sound ?? 'birds'] ?? null; bed = b && FILES.has(b[0]) ? b : null; }

function startWorld() {
  const a = ac!, bus = a.createGain(); bus.gain.value = 0; bus.connect(a.destination);
  const mk = (p: Placed): Emit => {
    const g = a.createGain(), pan = a.createStereoPanner(); g.gain.value = 0; g.connect(pan).connect(bus);
    void sndBuf(p.name).then(buf => { if (!buf) return; const src = a.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(g); src.start(); });
    return { ...p, g, pan };
  };
  emit = { bus, list: spots.map(mk), bed: bed && mk({ name: bed[0], x: 0, z: 0, range: 0, gain: bed[1] }), year: yearSpots.map(mk) };
}

function startMusic() {
  const a = ac!; mus.bus = a.createGain(); mus.bus.gain.value = 0;
  mus.lp = a.createBiquadFilter(); mus.lp.type = 'lowpass'; mus.lp.frequency.value = 18000; mus.bus.connect(mus.lp).connect(a.destination);
  void sndBuf(music).then(b => { mus.buf = b; });
}
const fadeIn = Float32Array.from({ length: 64 }, (_, i) => Math.sin(i / 63 * Math.PI / 2)), fadeOut = Float32Array.from(fadeIn).reverse();

/** Each frame once sound has started: the places by distance and side, and the music queued before it runs out. */
export function stepSound(a: AudioContext, rain: number): void {
  ac = a; const t = a.currentTime;
  if (snd.world && !emit && (spots.length || bed || yearSpots.length)) startWorld();
  if (emit && cam) {
    const m = cam.matrixWorld.elements, cx = cam.position.x, cz = cam.position.z;
    emit.bus.gain.setTargetAtTime(snd.world ? snd.wv : 0, t, 0.4);
    for (const s of emit.list) {
      const dx = s.x - cx, dz = s.z - cz, near = falloff(Math.hypot(dx, dz), s.range);
      s.g.gain.setTargetAtTime(near * s.gain, t, 0.3);
      if (near > 0) s.pan.pan.setTargetAtTime(panFor(dx, dz, m[0]!, m[2]!), t, 0.3);
    }
    emit.bed?.g.gain.setTargetAtTime(emit.bed.gain * (dryBed ? 1 : 1 - 0.85 * rain), t, 0.8);      // the birds go quiet in the rain
    if (year && emit.year.length) { const g = seasonGains(year(), rain); for (const e of emit.year) e.g.gain.setTargetAtTime(g[e.gain]!, t, 1.5); }   // each season crosses into the next
  }
  if (snd.music && !mus.bus && hasMusic()) startMusic();
  if (!mus.bus || !mus.lp) return;
  mus.bus.gain.setTargetAtTime(snd.music ? snd.mv * 0.8 : 0, t, 0.5);
  mus.lp.frequency.setTargetAtTime(18000 - 14500 * rain, t, 1);                         // softer and duller in the rain
  if (snd.music && mus.buf && t >= mus.last) {             // this time round has begun: queue the next, crossfading over it
    const first = !mus.next || mus.next < t, when = first ? t + 0.1 : mus.next, dur = mus.buf.duration, x = musicFade(dur, MUSIC_X);
    try {
      if (!x) throw new Error('music file too short');
      const src = a.createBufferSource(), g = a.createGain(); src.buffer = mus.buf; src.connect(g).connect(mus.bus);
      g.gain.setValueCurveAtTime(fadeIn, when, first ? Math.min(3, x) : x);
      g.gain.setValueCurveAtTime(fadeOut, when + dur - x, x);
      src.start(when); src.stop(when + dur + 0.1); mus.live.push(src); if (mus.live.length > 3) mus.live.shift();
      mus.last = when; mus.next = when + dur - x;
    } catch (err) { report('music', err); mus.buf = null; }     // once: a file that cannot be scheduled is dropped, not retried each frame
  }
  if (!snd.music && mus.next && t > mus.off) { for (const s of mus.live) try { s.stop(); } catch { /* already stopped */ } mus.live = []; mus.next = 0; mus.last = -1; }
}

/** Turn a layer on or off; turning on from 0 comes back at half. Returns what to say. */
export function setSound(k: Kind, on: boolean): string {
  if (k === 'music' && on && !hasMusic()) return 'No music yet';
  const lv = k === 'music' ? 'mv' : 'wv';
  if (on && !snd[lv]) snd[lv] = 0.5;
  snd[k] = on;
  if (k === 'music' && !on && ac) mus.off = ac.currentTime + 2.5;
  saveSound(snd); changed();
  return (k === 'music' ? 'Music ' : 'World sounds ') + (on ? 'on' : 'off');
}
/** A volume 0–1 in steps of 0.05; sliding to nothing turns the layer off and keeps the old level for next time. */
export function setVol(k: Kind, v: number): void {
  v = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
  if (!v) { if (snd[k]) setSound(k, false); else changed(); return; }
  snd[k === 'music' ? 'mv' : 'wv'] = v;
  if (!snd[k]) setSound(k, true); else { saveSound(snd); changed(); }
}

/** For the sliders, the phone remote and the tests. */
export function initWorldSound(onChange: () => void): void {
  changed = onChange;
  st.snd = snd; st.setSound = setSound; st.setVol = setVol;
}
