import { $ } from './dom';
import { setMenu } from './menu';

/** The Devices panel: trainer, heart rate and voice. Opening it closes the menu, help and log. */
export function setDevices(open: boolean): void {
  $('devices').hidden = !open; $('devbtn').classList.toggle('on', open); $('devbtn').setAttribute('aria-expanded', String(open));
  if (open) { setMenu(false); $('help').hidden = true; if (!$('log').hidden) $('logbtn').click(); }
}
export function initDevicesPanel(): void {
  $('devbtn').addEventListener('click', () => setDevices(!!$('devices').hidden));
}
