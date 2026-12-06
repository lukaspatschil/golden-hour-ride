import { $ } from './dom';
import { snd, setVol, hasMusic, initWorldSound } from '../audio/world';

/** The World and Music sliders. Music shows only once this ride has a music file (docs/audio.md). */
export function initSound(): void {
  const show = () => {
    const w = snd.world ? Math.round(snd.wv * 100) : 0, m = snd.music ? Math.round(snd.mv * 100) : 0;
    $<HTMLInputElement>('wv').value = String(w); $<HTMLInputElement>('mv').value = String(m);
    $('wvo').textContent = w ? String(w) : 'Off'; $('mvo').textContent = m ? String(m) : 'Off';
    $('sndv').textContent = hasMusic() ? `World ${w ? 'on' : 'off'} · Music ${m ? 'on' : 'off'}` : w ? 'On' : 'Off';
  };
  $('mvrow').hidden = !hasMusic();
  $('wv').addEventListener('input', e => setVol('world', +(e.target as HTMLInputElement).value / 100));
  $('mv').addEventListener('input', e => setVol('music', +(e.target as HTMLInputElement).value / 100));
  initWorldSound(show); show();
}
