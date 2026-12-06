import { $ } from './dom';

/** The server dot in the top bar, shown while signed in: ok when the server answers and nothing waits to upload, warn
 *  when it does not answer or rides wait. */
export function setStatus(ok: boolean, waiting: number): void {
  const d = $('netdot'), good = ok && !waiting;
  d.hidden = false;
  d.classList.toggle('ok', good); d.classList.toggle('warn', !good);
  d.title = !ok ? 'Server not reachable' + (waiting ? `, ${waiting} ride${waiting > 1 ? 's' : ''} waiting` : '')
    : waiting ? `${waiting} ride${waiting > 1 ? 's' : ''} waiting to upload` : 'Server connected';
}
export const hideStatus = (): void => { $('netdot').hidden = true; };
