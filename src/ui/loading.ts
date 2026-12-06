// The loading screen: a quote held long enough to read (or until a click or key), a hairline, then the ride fades in.
import { $ } from './dom';
import { KEYS } from '../storage/keys';
import { read, write } from '../storage/local';
import { QUOTES, pickQuote, holdMs } from './quotes';

let until = 0;
const SEEN = 'golden-hour-ride-quoted';     // sessionStorage: the quote was held in this tab already

export function initLoading(params: URLSearchParams): void {
  const i = pickQuote(params.get('quote'), Number(read(KEYS.quote)));
  write(KEYS.quote, String(i));
  const [text, by] = QUOTES[i - 1]!, q = $('quote');
  q.textContent = text; $('quoteby').textContent = by; q.classList.toggle('long', text.length > 80);
  // automated browsers ride at once (first-frame timing, screenshots); ?quote=0 does the same by hand;
  // and the quote is held once per browser session, not again on each course or season change (a page load)
  let again = false;
  try { again = sessionStorage.getItem(SEEN) === '1'; sessionStorage.setItem(SEEN, '1'); } catch { /* no session storage: hold each time */ }
  if (navigator.webdriver || params.get('quote') === '0' || again) return;
  until = performance.now() + holdMs(text);
  $('loadbar').querySelector('b')!.style.animationDuration = Math.round(until - performance.now()) + 'ms';
  addEventListener('pointerdown', () => { until = 0; }, { once: true });
  // the key that skips the quote is not also a shortcut (h, m, 1–4)
  const key = (e: KeyboardEvent) => { if (document.getElementById('loading')) e.stopImmediatePropagation();   // still up, held or fading: the key only dismisses it
    until = 0; removeEventListener('keydown', key, true); };
  addEventListener('keydown', key, true);
}

export const setLoadMsg = (text: string): void => { $('loadmsg').textContent = text; };
/** The title screen has its own buttons: no reason to keep it waiting. */
export const skipQuote = (): void => { until = 0; };
/** An error stays up: no hold, no pulse. */
export function loadingFailed(message: string): void { setLoadMsg(message); $('loading').classList.add('failed'); }

/** Called each frame until it returns true: shows the ride behind the quote, then fades once the quote has been read. */
export function loadingDone(now: number, title: boolean): boolean {
  const l = $('loading');
  if (!title && !l.classList.contains('hint')) { l.classList.add('hint'); setLoadMsg('Ready · click to ride'); }
  if (now < until) return false;
  l.style.opacity = '0'; setTimeout(() => l.remove(), 900);
  return true;
}
