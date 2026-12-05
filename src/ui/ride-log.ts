import { $ } from './dom';
import { courseById } from '../course/registry';
import { st } from '../state';
import { loadLog, saveLogRide, clearLog, LOG_MIN, type LogRide } from '../storage/log';

/** The ride log: distance ridden, kept in this browser. Rides under 100 m are not kept. */
export function initRideLog(course: string): void {
  const ride: LogRide = { t: new Date().toISOString(), c: course, m: 0, s: 0 };
  let last = performance.now(), ok = true;
  const save = () => {
    const now = performance.now();
    if (!document.hidden && !st.stopped) ride.s += Math.min(10, (now - last) / 1000);
    last = now; ride.m = Math.round(st.dist);
    if (ride.m < LOG_MIN) return;
    ok = saveLogRide(ride);
  };
  st.saveRide = save;
  st.newRide = () => { save(); ride.t = new Date().toISOString(); ride.s = 0; ride.m = 0; last = performance.now(); };   // the ride so far stays in the log; a new entry begins
  const km = (m: number) => (m / 1000).toFixed(m < 99950 ? 1 : 0), box = $('log'), btn = $('logbtn');
  const day = (t: string) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const mins = (s: number) => s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.round(s % 3600 / 60) + ' min';
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) => {
    const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e;
  };
  const total = (n: string, what: string) => { const d = el('div'); d.append(el('b', n), el('span', what)); return d; };
  const draw = () => {
    const all = loadLog().filter(r => r.t !== ride.t); if (st.dist >= LOG_MIN) all.push({ ...ride, m: Math.round(st.dist) });
    const today = new Date().toDateString(), sum = (f: (r: LogRide) => boolean) => all.filter(f).reduce((a, r) => a + r.m, 0);
    const tot = el('div', undefined, 'tot');
    tot.append(total(km(sum(r => new Date(r.t).toDateString() === today)), 'km today'), total(km(sum(() => true)), 'km in total'), total(String(all.length), 'rides'));
    const parts: HTMLElement[] = [el('h3', 'Ride log'), tot];
    const rows = all.slice(-10).reverse().map(r => {
      const tr = el('tr');
      tr.append(el('td', day(r.t)), el('td', courseById(r.c).region, 'muted'), el('td', mins(r.s), 'muted'), el('td', km(r.m) + ' km'));
      return tr;
    });
    if (rows.length) { const table = el('table'); table.append(...rows); parts.push(table); }
    else parts.push(el('div', 'Rides appear here after the first 100 m.', 'muted'));
    if (!ok) { const warn = el('div', 'This browser is not letting the page save, so the log will not be kept.', 'muted'); warn.style.marginTop = '8px'; parts.push(warn); }
    if (all.length) {
      const clear = el('button', 'Clear log'); clear.id = 'logclear';
      clear.onclick = () => { if (confirm('Delete the whole ride log from this browser?')) { clearLog(); st.dist = 0; ride.s = 0; draw(); } };
      parts.push(clear);
    }
    box.replaceChildren(...parts);
  };
  btn.onclick = () => { box.hidden = !box.hidden; btn.classList.toggle('on', !box.hidden); if (!box.hidden) draw(); };
  setInterval(() => { save(); if (!box.hidden) draw(); }, 5000);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', save);
}
