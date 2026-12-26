/* Sound: wind and tyres from filtered noise, and rain. Starts on the first key or click, as browsers require. */
import { st } from '../state';
import { stepSound, snd } from './world';
import { startChristmas, stepChristmas, christmasState, sleighBy, churchBells, santaBells, strike } from './christmas';

export interface Voice { f: BiquadFilterNode; g: GainNode }
export interface Audio { ac: AudioContext; buf: AudioBuffer; amb: GainNode; wind: Voice; tyre: Voice; rain: Voice }
let audio: Audio | null = null, xmas = false, coast = false;

function startAudio() {
  if (audio) return;
  const ac = new AudioContext(), buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const amb = ac.createGain(); amb.connect(ac.destination);      // wind, tyres and rain pass through here, so the World slider turns them too
  const mk = (type: BiquadFilterType, freq: number, q: number): Voice => {
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(amb); src.start();
    return { f, g };
  };
  audio = { ac, buf, amb, wind: mk('bandpass', 500, 0.5), tyre: mk('lowpass', 240, 0.8), rain: mk('highpass', 2600, 0.5) };
  if (xmas) startChristmas(audio);
}

/** The sound graph once a key or click has started it (the downhill's tyres and crash). */
export const audioNow = (): Audio | null => audio;

export function initAudio(christmas: boolean, atlantic = false): void {
  xmas = christmas; coast = atlantic;
  const playing = () => !!audio && !!christmasState();
  st.sleigh = () => playing() ? sleighBy() : 'No sound yet'; st.church = () => playing() ? churchBells() : 'No sound yet';
  st.santaBells = d => playing() && snd.world ? santaBells(d) : null;
  st.audio = () => ({ audio, xmas: christmasState() });
  addEventListener('pointerdown', startAudio); addEventListener('keydown', startAudio);
}

/** Wind and tyre noise follow your speed, rain follows the weather, and all three the World slider. */
export function update(dt: number, rain: number): void {
  if (!audio) return;
  const t = audio.ac.currentTime;
  audio.amb.gain.setTargetAtTime(snd.world ? Math.min(1.67, snd.wv / 0.6) : 0, t, 0.15);   // the slider's usual place (60) leaves these as they were
  audio.wind.g.gain.setTargetAtTime(Math.min(0.5, st.v * st.v / 400 * 0.35), t, 0.2);
  audio.wind.f.frequency.setTargetAtTime(300 + st.v * 40, t, 0.2);
  audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (xmas ? 0.8 : coast ? 0.4 : 1), t, 0.2);   // on snow the hiss is mostly crunch; on the coast the sea comes through
  audio.rain.g.gain.setTargetAtTime(rain * (coast ? 0.012 : 0.1), t, 0.4);      // the coast's fine rain is nearly silent
  if (christmasState()) stepChristmas(Math.min(dt, 0.1));
  stepSound(audio.ac, rain);
}

/** Thunder after lightning on the coast (upstream 4ca39d8 L3358–3360): low noise that rolls away over eight seconds. */
export function thunder(delay: number, loud: number): void {
  if (!audio || audio.ac.state !== 'running') return;
  const ac = audio.ac, t = ac.currentTime + delay, s = ac.createBufferSource(); s.buffer = audio.buf; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(50, t + 6);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.1); g.gain.exponentialRampToValueAtTime(loud * 0.35, t + 1.5); g.gain.exponentialRampToValueAtTime(0.001, t + 8);
  s.connect(f).connect(g).connect(audio.amb); s.start(t, Math.random()); s.stop(t + 8.5);
}

/** A soft bell as you cross the lap line (silent until a click or key has started the sound). */
export function lapBell(): void {
  if (!audio) return;
  const ac = audio.ac, t = ac.currentTime + 0.03, g = ac.createGain(); g.gain.value = 0.54; g.connect(audio.amb);   // through the World slider
  strike(ac, t, 659.3, [[1, 1, 3.2], [2.01, 0.3, 1.8], [3.02, 0.1, 1.1], [4.2, 0.04, 0.6]], 0.085, g);
  strike(ac, t + 0.012, 987.8, [[1, 1, 2.4], [2.01, 0.2, 1.2]], 0.026, g);
  setTimeout(() => g.disconnect(), 4500);
}
