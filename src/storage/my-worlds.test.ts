import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { save, list, get, drop, fromList, nameOf } from './my-worlds';

const file = (path: string, text: string) => Object.assign(new File([text], path.split('/').pop()!), { webkitRelativePath: path });
const enc = (t: string) => new TextEncoder().encode(t).buffer;

describe('your worlds store', () => {
  it('reads a picked folder without its own name, skipping what is not a world file', async () => {
    const r = await fromList([file('Loch/world.js', "export const name = 'Loch'"), file('Loch/textures/a.png', 'x'), file('Loch/.git/x.js', ''), file('Loch/notes.md', '')]);
    expect(Object.keys(r.files).sort()).toEqual(['textures/a.png', 'world.js']);
    expect(r.files['textures/a.png']!.type).toBe('image/png');
    expect(nameOf(r.files)).toBe('Loch');
  });
  it('saves, replaces the same folder, lists, gets and drops', async () => {
    const id = await save('Loch', { files: { 'world.js': { type: 'text/javascript', buf: enc("export const name = 'Loch'") } }, stamp: '' });
    expect(id).toMatch(/^[a-z0-9]{8}$/);
    const again = await save('Loch', { files: { 'world.js': { type: 'text/javascript', buf: enc('export default () => {}') } }, stamp: 's' });
    expect(again).toBe(id);
    expect((await list()).map(w => [w.id, w.name])).toEqual([[id, 'Loch']]);      // no name in world.js: the folder's
    expect((await get(id))!.stamp).toBe('s');
    await drop(id);
    expect(await list()).toEqual([]);
  });
  it('refuses a folder without world.js', async () => {
    await expect(save('Empty', { files: {}, stamp: '' })).rejects.toThrow('There is no world.js in “Empty”');
  });
});
