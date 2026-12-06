import { report } from '../diag/ring';

/** localStorage that never throws: a browser that blocks or fills it is noted in diagnostics, and the ride goes on. */
export function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch (err) { report('storage', err); return null; }
}
export function readJson(key: string): unknown {
  const raw = read(key);
  try { return raw === null ? null : JSON.parse(raw); } catch (err) { report('storage', err); return null; }
}
/** false when the browser would not keep it */
export function write(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch (err) { report('storage', err); return false; }
}
export function remove(key: string): void {
  try { localStorage.removeItem(key); } catch (err) { report('storage', err); }
}
/** Every key that starts with prefix. */
export function keysFrom(prefix: string): string[] {
  try { return Object.keys(localStorage).filter(k => k.startsWith(prefix)); } catch (err) { report('storage', err); return []; }
}

/** The tab's sessionStorage: as the page goes, note a value; the next page in this tab takes it (read once, then gone). */
export function noteForNextPage(key: string, value: string): void {
  try { sessionStorage.setItem(key, value); } catch (err) { report('storage', err); }
}
export function takeFromLastPage(key: string): string | null {
  try { const v = sessionStorage.getItem(key); sessionStorage.removeItem(key); return v; } catch (err) { report('storage', err); return null; }
}
