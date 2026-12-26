/* Your worlds (upstream my-worlds.js, plan 26): the worlds a rider has opened from their own computer, kept in this browser
   (IndexedDB) and nowhere else. Each is a folder with world.js and its files (see the world kit). In Chrome and Edge the folder's
   handle is kept too, so the ride can read it again while you ride. */
import { keepPath, nameIn, sizeGuard, skipDir, typeOf } from '../course/world-check';
import type { WorldFiles } from '../scene/world-sandbox';

export interface StoredWorld { id: string; folder: string; name: string; files: WorldFiles; stamp: string; dir: FileSystemDirectoryHandle | null; added: number; changed: number }
export interface Read { files: WorldFiles; stamp: string }

const DB = 'golden-hour-ride-worlds';
const open = () => new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('worlds', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | IDBRequest): Promise<T> => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('worlds', mode), out = fn(t.objectStore('worlds'));
    t.oncomplete = () => { db.close(); res(out.result as T); }; t.onerror = t.onabort = () => { db.close(); rej(t.error); };
  });
};
export const list = (): Promise<StoredWorld[]> => tx('readonly', s => s.getAll());
export const get = (id: string): Promise<StoredWorld | undefined> => tx('readonly', s => s.get(id));
export const put = (w: StoredWorld): Promise<unknown> => tx('readwrite', s => s.put(w));
export const drop = (id: string): Promise<unknown> => tx('readwrite', s => s.delete(id));

type Dir = FileSystemDirectoryHandle & { entries(): AsyncIterable<[string, FileSystemHandle]> };
/** Reads a folder by its handle (Chrome, Edge). Paths are kept from inside the folder; stamp changes whenever a file does.
 *  stampOnly: only the names, sizes and times (no file is read), for the watch to ask cheaply whether anything changed. */
export async function fromHandle(dir: FileSystemDirectoryHandle, stampOnly = false): Promise<Read> {
  const files: WorldFiles = {}, stamp: string[] = [], guard = sizeGuard();
  const walk = async (h: Dir, path: string) => {
    for await (const [name, e] of h.entries()) {
      const p = path + name;
      if (e.kind === 'directory') { if (!skipDir(p)) await walk(e as Dir, p + '/'); continue; }
      if (!keepPath(p)) continue;
      const f = await (e as FileSystemFileHandle).getFile(); guard(f.size);
      if (!stampOnly) files[p] = { type: typeOf(name), buf: await f.arrayBuffer() };
      stamp.push(p + ':' + f.lastModified + ':' + f.size);
    }
  };
  await walk(dir as Dir, '');
  return { files, stamp: stamp.sort().join('|') };
}
/** Reads the files a folder picker gave (the other browsers), dropping the folder's own name from each path. */
export async function fromList(list: readonly File[]): Promise<Read> {
  const files: WorldFiles = {}, guard = sizeGuard();
  for (const f of list) {
    const p = (f.webkitRelativePath || f.name).split('/').slice(f.webkitRelativePath ? 1 : 0).join('/');
    if (!keepPath(p)) continue;
    guard(f.size); files[p] = { type: typeOf(p), buf: await f.arrayBuffer() };
  }
  return { files, stamp: '' };
}
export const nameOf = (files: WorldFiles): string => files['world.js'] ? nameIn(new TextDecoder().decode(files['world.js'].buf)) : '';

/** Keeps a folder as a world (the same folder again replaces it) and gives back its id. */
export async function save(folder: string, read: Read, dir: FileSystemDirectoryHandle | null = null): Promise<string> {
  if (!read.files['world.js']) throw new Error(`There is no world.js in “${folder}”. Choose the folder that has world.js in it.`);
  const had = (await list()).find(w => w.folder === folder), id = had?.id ?? Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');
  await put({ id, folder, name: nameOf(read.files) || folder, files: read.files, stamp: read.stamp, dir: dir ?? had?.dir ?? null, added: had?.added ?? Date.now(), changed: Date.now() });
  return id;
}
export const canWatch = (): boolean => typeof (window as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
