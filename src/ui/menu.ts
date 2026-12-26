import { $ } from './dom';
import { courseById } from '../course/registry';
import { SEASON_KEYS, type SeasonKey } from '../core/seasons';
import { st } from '../state';
import { wrap } from '../core/loop';
import { setDevices } from './devices-panel';
import { setGear, gear } from '../devices/trainer';
import { toast } from './toast';

/** Place is where you ride, season is what the land looks like. Both are built when the page loads, so choosing either
 *  reloads; weather changes at once. Only courses with chalets in their scenery have a Christmas. On the Four Seasons
 *  (began: the season the ride began in) the season buttons pick where in the year to begin, and the year brings the weather. */
let worldNow: string | null = null;
export function initPlaces(courseId: string, xmas: boolean, began: SeasonKey | null = null, world: string | null = null, trip: 'journey' | 'downhill' | null = null): void {
  worldNow = world;
  const PLACE = trip ?? (world ? 'worlds' : courseId), SEASON = began ?? (xmas ? 'christmas' : 'summer'), list = $('places');
  const go = (place: string | undefined, season: string | undefined) => {      // never bare /, which is the title screen
    location.search = place === 'journey' ? '?journey=highlands' : place === 'downhill' ? '?challenge=downhill' : season === 'christmas' ? '?theme=christmas' : '?course=' + place + (began && place === PLACE ? '&season=' + season : '');
  };
  if (courseById(PLACE).scenery.includes('coast')) { $('wx').replaceChildren(); $('wx').parentElement!.hidden = true; }   // the coast has only its storm
  if (began) {
    $('season').replaceChildren(...SEASON_KEYS.map(k => { const b = document.createElement('button'); b.dataset['s'] = k; b.textContent = k[0]!.toUpperCase() + k.slice(1); return b; }));
    $('wx').replaceChildren(); $('wx').parentElement!.hidden = true;
    $('seasonrow').firstElementChild!.textContent = 'Begin in'; $('seasonrow').title = 'Where in the year the ride begins. Each lap moves on one season. Changing it reloads the ride.';
  }
  for (const b of [...list.children] as HTMLElement[]) {
    if (b.dataset['p'] === PLACE) { b.classList.add('on'); $('course').textContent = b.textContent + ' ▾'; }
    b.addEventListener('click', () => {
      if (b.dataset['p'] === 'worlds') { list.hidden = true; void import('./my-worlds').then(m => m.showWorlds(true, worldNow)); }      // a panel, not a place
      else if (b.dataset['p'] === PLACE) list.hidden = true; else go(b.dataset['p'], SEASON);
    });
  }
  $('course').addEventListener('click', () => { list.hidden = !list.hidden; $('course').setAttribute('aria-expanded', String(!list.hidden)); });
  for (const b of [...$('season').children] as HTMLElement[]) {
    if (b.dataset['s'] === 'christmas' && !courseById(PLACE).scenery.includes('chalets')) { b.remove(); continue; }
    b.classList.toggle('on', b.dataset['s'] === SEASON);
    b.addEventListener('click', () => { if (b.dataset['s'] !== SEASON) go(PLACE, b.dataset['s']); });
  }
  $('seasonrow').hidden = $('season').children.length < 2 || !!world || !!trip;     // one season only, or a world (which brings its own look): nothing to choose
}

/** A key pressed in a form field belongs to the field. */
export const typing = (e: KeyboardEvent): boolean => e.target instanceof HTMLElement && (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable);

/** Weather buttons and the number keys, which follow the buttons left to right. Each season has its own weathers: snow
 *  only falls at Christmas, and rain on deep snow looks wrong, so Christmas has none. */
export function initWeather(setWeather: (name: string, instant?: boolean) => void, xmas: boolean): void {
  const buttons = () => document.querySelectorAll<HTMLElement>('#wx button');
  buttons().forEach(b => b.addEventListener('click', () => setWeather(b.dataset['w'] ?? '')));
  document.querySelector(`#wx [data-w="${xmas ? 'rain' : 'snow'}"]`)?.remove();
  if (xmas) setWeather('snow', true);
  addEventListener('keydown', e => { if (typing(e)) return; const b = buttons()[+e.key - 1]; if (b) setWeather(b.dataset['w'] ?? ''); });
}

let LEN = 1, END: number | null = null;
/** Jump m metres along the road (on a journey's open road, never past its ends). */
export const skip = (m: number): void => { if (st.downhill) { toast('No skipping on the challenge'); return; } st.s = END === null ? wrap(st.s + m, LEN) : Math.max(0, Math.min(END, st.s + m)); };
/** A journey: skips stop short of end instead of wrapping round. */
export const openRoad = (end: number): void => { END = end; };
/** The power asked for, 0 to 900 W, shown on the slider and the stepper. */
export const setTarget = (w: number): void => {
  st.target = Math.min(900, Math.max(0, w)); $<HTMLInputElement>('pwr').value = String(st.target);
  $('pwrval').textContent = $('pwrval2').textContent = Math.round(st.target) + ' W';
};
/** A phone or tablet: no arrow keys, so a power slider instead of − and +. Wrong on touch laptops; the keys still work there. */
export const TOUCH = matchMedia('(pointer: coarse)').matches;

/** Hide everything on screen, leaving only the ride: the button, the H key, or by voice. H, a click, or "show" brings it back. */
export const setClean = (hide: boolean): void => { document.body.classList.toggle('clean', hide); };
export const isClean = (): boolean => document.body.classList.contains('clean');

/** Power and skip keys, the slider, hiding the screen. */
export function initInput(roadLength: number): void {
  LEN = roadLength;
  addEventListener('keydown', e => {
    if (typing(e)) return;                                          // arrows on a slider move the slider, not the ride
    if (st.downhill && /^Arrow(Left|Right|Down)$/.test(e.key)) return;   // the downhill: they steer and brake
    if (e.key === 'ArrowUp') setTarget(st.target + 10);
    if (e.key === 'ArrowDown') setTarget(st.target - 10);
    if (e.key === 'ArrowRight') skip(250);
    if (e.key === 'ArrowLeft') skip(-250);
    if (e.key === '.' || e.key === '>') setGear(gear() + 1);
    if (e.key === ',' || e.key === '<') setGear(gear() - 1);
  });
  $<HTMLInputElement>('pwr').addEventListener('input', e => setTarget(+(e.target as HTMLInputElement).value));
  $('pwless').addEventListener('click', () => setTarget(st.target - 10)); $('pwmore').addEventListener('click', () => setTarget(st.target + 10));
  $('clean').addEventListener('click', e => { e.stopPropagation(); setClean(true); });
  addEventListener('click', () => { if (isClean()) setClean(false); });
  addEventListener('keydown', e => { if (!typing(e) && (e.key === 'h' || e.key === 'H') && !e.metaKey && !e.ctrlKey && !e.altKey) setClean(!isClean()); });
  $('skip').addEventListener('click', () => skip(250));
}

let cog: Node[] = [];                  // the settings cog, kept to put back when the menu closes
/** The menu: one button, the M key, and a click on the scenery closes it. The ride log shares its corner, so only one is open. */
export function setMenu(open: boolean): void {
  const btn = $('menubtn');
  if (!cog.length) cog = [...btn.childNodes];
  $('menu').hidden = !open; btn.classList.toggle('on', open); btn.setAttribute('aria-expanded', String(open));
  if (open) btn.textContent = '✕'; else btn.replaceChildren(...cog);
  if (open && !$('log').hidden) $('logbtn').click();
  if (open) { $('help').hidden = true; setDevices(false); }
}

/** Once you are riding and the mouse has been still for three seconds the pointer and buttons hide; any movement, tap or non-riding key brings them back. */
function initIdlePointer(): void {
  let still: ReturnType<typeof setTimeout> | undefined;
  const PANELS = ['menu', 'devices', 'help', 'places', 'log', 'title', 'done'];
  const open = () => PANELS.some(id => !$(id).hidden);
  const idle = () => {
    if (st.v > 1 && !st.stopped && !open()) document.body.classList.add('nocursor');
    else still = setTimeout(idle, 3000);
  };
  // a panel opened by key, voice or the phone shows the pointer without a mouse move
  const watch = new MutationObserver(() => { if (open()) { document.body.classList.remove('nocursor'); clearTimeout(still); still = setTimeout(idle, 3000); } });
  for (const id of PANELS) watch.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  const moved = (e: Event) => {
    if (e instanceof MouseEvent && e.type === 'mousemove' && !e.movementX && !e.movementY) return;   // Chrome fires still moves on layout changes
    if (e instanceof KeyboardEvent && /^(Arrow(Up|Down|Left|Right)|[.,<>])$/.test(e.key)) return;   // riding keys change the ride, not the screen
    document.body.classList.remove('nocursor'); clearTimeout(still); still = setTimeout(idle, 3000);
  };
  addEventListener('mousemove', moved); addEventListener('pointerdown', moved); addEventListener('keydown', moved); still = setTimeout(idle, 3000);
}

export function initMenu(): void {
  initIdlePointer();
  const folds = [...document.querySelectorAll<HTMLElement>('#menu .fold')];
  for (const f of folds) f.firstElementChild!.addEventListener('click', () => {     // one folded row open at a time
    const open = !f.classList.contains('open');
    for (const o of folds) { o.classList.toggle('open', open && o === f); o.firstElementChild!.setAttribute('aria-expanded', String(open && o === f)); }
  });
  $('connrow').addEventListener('click', () => setDevices(true));
  $('menubtn').addEventListener('click', () => setMenu(!!$('menu').hidden));
  $('c').addEventListener('click', () => { setMenu(false); setDevices(false); $('help').hidden = true; $('places').hidden = true; if (!$('log').hidden) $('logbtn').click(); });
  addEventListener('keydown', e => { if (!typing(e) && (e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !e.altKey) setMenu(!!$('menu').hidden); });
  $('logbtn').addEventListener('click', () => setTimeout(() => { if (!$('log').hidden) { setMenu(false); setDevices(false); $('help').hidden = true; } }, 0));   // after the log has opened
}
