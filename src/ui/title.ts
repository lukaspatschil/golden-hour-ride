// The title screen on / (and the sign-in before a ride from a link): an overlay over the standing scene with your last
// rides, the course choice, "Ride again" and your profile. Riding never waits for it: without a server there is none,
// and "Ride without signing in" or "Ride offline" always leads on to the ride behind it.
import { $, el } from './dom';
import { st } from '../state';
import { COURSES } from '../course/registry';
import { client } from '../net/client';
import { online, signedIn, storedUserId, signOut, onSignedOut, loadProfile, saveProfile } from '../net/auth';
import { recent } from '../net/rides';
import { allPending } from '../storage/pending';
import { migrateLegacy } from '../storage/prefs';
import { formatRides, lastCourse } from './title-logic';
import { loginPanel } from './login';
import { setStatus, hideStatus } from './status-dot';
import { reloadGhost } from './ghost';
import { sync, currentLogRide } from './ride-log';
import { toast } from './toast';

let box: HTMLElement;
const ride = () => { box.hidden = true; st.stopped = false; };
const go = (course: string) => { location.search = '?course=' + course; };
const button = (text: string, id: string, fn: () => void, cls?: string) => { const b = el('button', text, cls); b.id = id; b.type = 'button'; b.onclick = fn; return b; };
const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

/** Signed in (now or earlier): old local rides into the buffer, the ghost from the server, then upload what waits. */
async function afterSignIn(): Promise<void> {
  const uid = storedUserId();
  if (uid) await migrateLegacy(uid, currentLogRide());
  await reloadGhost();
  await sync();
}

function login(after: () => void, skip: () => void): void {
  box.replaceChildren(loginPanel(() => { void afterSignIn(); after(); }, skip));
  box.hidden = false;
  $('login-email').focus();
}

async function render(): Promise<void> {
  if (!client || !signedIn()) { login(() => void render(), ride); return; }
  box.replaceChildren(el('h3', 'Golden Hour Ride'), el('div', 'Loading…', 'muted'));
  box.hidden = false;
  const waiting = (await allPending()).length;
  let rows;
  try { rows = await recent(client, 10); } catch {
    setStatus(false, waiting);
    const acts = el('div', undefined, 'acts');
    acts.append(button('Retry', 't-retry', () => void render(), 'primary'), button('Ride offline', 't-offline', ride));
    box.replaceChildren(el('h3', 'Golden Hour Ride'), el('div', 'Server not reachable', 'msg'), acts);
    return;
  }
  setStatus(true, waiting);
  const parts: HTMLElement[] = [el('h3', 'Golden Hour Ride')];

  const lines = formatRides(rows);
  if (lines.length) {
    const table = el('table'); table.id = 't-rides';
    for (const r of lines) { const tr = el('tr'); tr.append(el('td', r.day), el('td', r.course, 'muted'), el('td', r.time, 'muted'), el('td', r.km), el('td', r.kmh, 'muted')); table.append(tr); }
    parts.push(table);
  } else parts.push(el('div', 'Your rides appear here.', 'muted'));
  if (waiting) parts.push(el('div', plural(waiting, 'ride') + ' waiting to upload', 'msg'));

  const last = lastCourse(rows), acts = el('div', undefined, 'acts');
  if (last) acts.append(button('Ride again', 't-again', () => go(last), 'primary'));
  for (const c of COURSES) acts.append(button(c.region, 't-course-' + c.id, () => go(c.id)));
  parts.push(el('div', 'Ride', 'lab'), acts);

  const riders = el('div'); riders.id = 'online'; riders.hidden = true;   // riders online, from M8
  parts.push(riders);

  const name = el('input'), jersey = el('select'), me = el('div', undefined, 'acts');
  Object.assign(name, { id: 't-name', maxLength: 24, placeholder: 'Name', ariaLabel: 'Your name' });
  jersey.id = 't-jersey'; jersey.ariaLabel = 'Jersey';
  for (let j = 1; j <= 6; j++) { const o = el('option', 'Jersey ' + j); o.value = String(j); jersey.append(o); }
  me.append(name, jersey, button('Save', 't-save', () => {
    const n = name.value.trim();
    if (!n) { toast('Your name cannot be empty'); return; }
    void saveProfile({ display_name: n, jersey: +jersey.value }).then(ok => toast(ok ? 'Saved' : "Couldn't save"));
  }), button('Sign out', 't-out', () => void signOut().then(render)));
  parts.push(el('div', 'You', 'lab'), me);
  box.replaceChildren(...parts);
  const p = await loadProfile();
  if (p) { name.value = p.display_name; jersey.value = String(p.jersey); }
}

/** title: show the title screen (a bare / with a server). Otherwise, signed out, offer to sign in before riding on. */
export function initAccount(title: boolean): void {
  if (!online()) return;
  box = $('title');
  box.addEventListener('keydown', e => e.stopPropagation());   // typing a name is not a shortcut (H, M, 1–4)
  onSignedOut(hideStatus);
  if (signedIn()) void afterSignIn();
  if (title) { st.stopped = true; void render(); }
  else if (!signedIn()) login(() => { box.hidden = true; }, () => { box.hidden = true; });
}
