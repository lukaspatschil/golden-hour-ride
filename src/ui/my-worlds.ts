/* Your worlds (upstream my-worlds.js panel and watch, plan 26): the panel under Course with the worlds you have, a way to open
   another folder and the kit for making one; the box that shows a world's problem, ready to copy to whoever made it; and, while
   riding a world in Chrome or Edge, the watch on its folder. Loaded only when needed. */
import { $ } from './dom';
import { setMenu } from './menu';
import { setDevices } from './devices-panel';
import { list, drop, put, save, fromHandle, fromList, canWatch, nameOf, type StoredWorld } from '../storage/my-worlds';
import type { WorldFiles } from '../scene/world-sandbox';

type Picker = (o: { id: string; mode: 'read' }) => Promise<FileSystemDirectoryHandle>;
const go = (id: string) => { location.search = '?world=' + id; };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };

let ready = false, riding: string | null = null;
/** Opens (or closes) the panel. current: the world being ridden now, if any. */
export function showWorlds(on: boolean, current: string | null = riding): void {
  riding = current;
  if (!ready) init();
  if (on) { setMenu(false); setDevices(false); $('help').hidden = true; $('places').hidden = true; bad(''); void draw(); }
  $('worlds').hidden = !on;
}

const bad = (t: string) => { $('wd-bad').hidden = !t; $('wd-bad').textContent = t; };
async function draw() {
  const all = (await list().catch(() => [] as StoredWorld[])).sort((a, b) => b.changed - a.changed);
  $('wd-none').hidden = all.length > 0;
  $('wd-list').replaceChildren(...all.map(w => {
    const li = el('li', '', w.id === riding ? 'on' : ''), d = el('div'), nf = Object.keys(w.files).length;
    d.append(el('b', w.name), el('small', `${nf} ${nf === 1 ? 'file' : 'files'} · from the folder “${w.folder}” · ${new Date(w.changed).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`));
    const ride = el('button', w.id === riding ? 'Riding' : 'Ride', 'pill'); ride.disabled = w.id === riding; ride.onclick = () => go(w.id);
    // two steps instead of a confirm() dialog, as Restart does
    const rm = el('button', 'Remove', 'pill quiet'); rm.setAttribute('aria-label', 'Remove ' + w.name);
    let t = 0;
    rm.onclick = async () => {
      if (!rm.classList.contains('sure')) { rm.classList.add('sure'); rm.textContent = 'Remove from this browser?'; t = window.setTimeout(() => { rm.classList.remove('sure'); rm.textContent = 'Remove'; }, 3500); return; }
      clearTimeout(t); await drop(w.id);
      if (w.id === riding) location.search = ''; else void draw();
    };
    li.append(d, ride, rm); return li;
  }));
}

function init() {
  ready = true;
  $('wd-x').onclick = () => showWorlds(false);
  $('c').addEventListener('click', () => showWorlds(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') showWorlds(false); });
  $('wd-open').onclick = async () => {
    bad('');
    try {
      if (canWatch()) { const dir = await (window as unknown as { showDirectoryPicker: Picker }).showDirectoryPicker({ id: 'ghr-world', mode: 'read' }); go(await save(dir.name, await fromHandle(dir), dir)); }
      else $<HTMLInputElement>('wd-files').click();
    } catch (e) { if ((e as Error)?.name !== 'AbortError') bad((e as Error)?.message || String(e)); }
  };
  $<HTMLInputElement>('wd-files').onchange = async () => {
    const fs = [...$<HTMLInputElement>('wd-files').files ?? []]; if (!fs.length) return;
    try { go(await save((fs[0]!.webkitRelativePath || 'world').split('/')[0]!, await fromList(fs))); } catch (e) { bad((e as Error)?.message || String(e)); }
  };
  $('we-x').onclick = () => { $('world-err').hidden = true; };
  $('we-copy').onclick = async () => {
    const b = $('we-copy'), t = `My Golden Hour Ride world (made with the world kit) stopped with this error:\n\n${$('we-text').textContent}\n\nPlease fix world.js.`;
    try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Select the text and copy it'; }
    setTimeout(() => { b.textContent = 'Copy for your AI'; }, 2500);
  };
}

/** A problem in the world: shown with its words, ready to hand to whoever made it. */
export function worldError(msg: string): void { if (!ready) init(); $('we-text').textContent = msg; $('world-err').hidden = false; }

/** While riding one of your worlds: watch its folder, if the browser lets us, and hand back new files whenever something in it changes. */
export function watchWorld(w: StoredWorld, changed: (files: WorldFiles) => void): void {
  const dir = w.dir as (FileSystemDirectoryHandle & { queryPermission?: (o: object) => Promise<string>; requestPermission?: (o: object) => Promise<string> }) | null;
  if (!dir || typeof dir.queryPermission !== 'function') return;
  const chip = $('world-watch');
  let stamp = w.stamp, busy = false;
  const look = async () => {
    if (busy || document.hidden) return; busy = true;
    try {
      if ((await fromHandle(dir, true)).stamp === stamp) return;          // nothing changed: no file read
      const read = await fromHandle(dir);
      if (read.stamp !== stamp) { stamp = read.stamp; await put({ ...w, files: read.files, stamp, name: nameOf(read.files) || w.name, changed: Date.now() }); changed(read.files); }
    } catch (e) { const m = (e as Error)?.message; if (m && /too big|world\.js/.test(m)) worldError(m); }
    finally { busy = false; }
  };
  const begin = () => { chip.textContent = 'Watching “' + w.folder + '” for changes'; chip.hidden = false; setInterval(look, 1200); };
  dir.queryPermission({ mode: 'read' }).then(p => {
    if (p === 'granted') return begin();
    // after a reload the browser asks again: one click on the page is enough to say yes
    chip.textContent = 'Click anywhere to watch “' + w.folder + '” for changes'; chip.hidden = false;
    const ask = async () => { removeEventListener('pointerdown', ask); try { if (await dir.requestPermission!({ mode: 'read' }) === 'granted') begin(); else chip.hidden = true; } catch { chip.hidden = true; } };
    addEventListener('pointerdown', ask);
  }).catch(() => {});
}
