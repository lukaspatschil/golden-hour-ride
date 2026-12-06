/* The streaming view (?stream or ?stream=Name, or the menu): the numbers gather into one strip at the top left, the bottom
   corners stay clear (the right one for the rider's camera), and the buttons fade with the idle pointer while riding. */
import { $ } from './dom';
import { st } from '../state';
import { streamLines, streamFromQuery } from '../core/stream-text';
import { loadStream, saveStream } from '../storage/prefs';
import { pacer } from './pacer';
import { ghost } from './ghost';
import { lap } from './laps';

let sv = { on: false, name: '' }, keptOn = false;   // keptOn: what Settings chose; a ?stream in the address is for this visit only
const apply = (save = true) => {
  document.body.classList.toggle('stream', sv.on); $('streambar').hidden = !sv.on; $('snrow').hidden = !sv.on;
  for (const b of $('stream').children) b.classList.toggle('on', (b as HTMLElement).dataset['on'] === String(sv.on));
  if (save) saveStream({ on: keptOn, name: sv.name });
};

export function initStream(params: URLSearchParams): void {
  const kept = loadStream(); keptOn = kept.on;
  sv = streamFromQuery(params.get('stream'), kept);
  for (const b of [...$('stream').children] as HTMLElement[]) b.addEventListener('click', () => { keptOn = sv.on = b.dataset['on'] === 'true'; apply(); });
  const input = $('sname') as HTMLInputElement;
  input.value = sv.name;
  input.addEventListener('input', () => { sv.name = input.value.trim().slice(0, 24); apply(); });
  input.addEventListener('keydown', e => e.stopPropagation());      // typing a name must not press the ride's keys (H hides everything)
  st.stream = sv;
  st.setStream = (on, name) => { keptOn = sv.on = on; if (name !== undefined) input.value = sv.name = name.slice(0, 24); apply(); };   // for testing
  apply(false);
}

/** With the HUD, four times a second. */
export function updateStream(): void {
  if (!sv.on) return;
  const lg = $('lapgap');
  const [a, b] = streamLines({
    name: sv.name, place: $('course').textContent?.replace(' ▾', '') ?? '', lap: lap.live ? lap.n : null,
    power: st.power, v: st.v, grade: st.grade,
    lapGap: lg.hidden ? null : { text: $('lg-n').textContent ?? '—', name: $('lg-l').textContent ?? '' },
    ghost: ghost.on && !ghost.done ? ghost.secs : null, pacer: pacer.on ? pacer.secs : null,
  });
  $('sb-a').textContent = a; $('sb-b').textContent = b;
}
