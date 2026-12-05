import { $ } from './dom';

let timer = 0;
/** A short message at the bottom of the screen for 1.6 s. */
export function toast(text: string): void {
  const el = $('toast');
  el.textContent = text; el.style.opacity = '1'; clearTimeout(timer);
  timer = window.setTimeout(() => { el.style.opacity = '0'; }, 1600);
}
