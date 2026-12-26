import { describe, it, expect } from 'vitest';
import { fileList, finishOf, stageAt, readSave, startOf, newTrip, begin, stepJourney, leave, barText, dayOf, type JourneySave } from './journey';

const stages = [{ at: 20000, name: 'B', note: 'b', water: '' }, { at: 0, name: 'A', note: '', water: 'left' }, { at: 50000, name: 'C', note: 'c', water: '' }];
const fresh = (): JourneySave => ({ s: 0, rides: 0, done: 0, began: 1, ends: [] });

describe('fileList', () => {
  it('keeps the key the world asks for and fetches from the url, or from base + key', () => {
    expect(fileList([['world.js', 'text/javascript'], ['textures/a.jpg', 'image/jpeg', '/worlds/shared-textures/a.jpg']], '/journeys/x/'))
      .toEqual([['world.js', 'text/javascript', '/journeys/x/world.js'], ['textures/a.jpg', 'image/jpeg', '/worlds/shared-textures/a.jpg']]);
  });
  it('refuses urls off this site and odd keys', () => {
    for (const url of ['/\t/evil.com', '/\n/evil.com', '/ a.jpg', 'https://cdn.example/a.jpg', '//cdn.example/a.jpg', 'a.jpg', '/x/../../a', 'data:x', '/a\\b']) expect(() => fileList([['a.jpg', 'image/jpeg', url]], '/')).toThrow(/not on this site/);
    for (const e of [['/abs.js', 't'], ['../up.js', 't'], ['x', 1], 'world.js', ['', 't'], ['http://x/y', 't']]) expect(() => fileList([e], '/')).toThrow(/bad entry/);
    expect(() => fileList({}, '/')).toThrow(/not a list/);
  });
});

describe('finishOf and stageAt', () => {
  it('arrives 40 m before the point nearest the route end', () => {
    const P = Array.from({ length: 100 }, (_, i) => ({ x: i < 80 ? i : 160 - i, z: 0 }));      // out to x 80 at i 80, then back
    expect(finishOf([80, 0, 0], P, 1000)).toBe(80 * 10 - 40);
  });
  it('is -1 before the first stage and the stage on its boundary', () => {
    const s = [{ at: 100 }, { at: 200 }];
    expect(stageAt(s, 50)).toBe(-1); expect(stageAt(s, 100)).toBe(0); expect(stageAt(s, 199)).toBe(0); expect(stageAt(s, 200)).toBe(1);
  });
});

describe('saves', () => {
  it('reads a good save, and begins afresh on a missing or damaged one', () => {
    expect(readSave(JSON.stringify({ s: 41000, rides: 2, done: 0, began: 5, ends: [20000, 41000] }), 9)).toEqual({ s: 41000, rides: 2, done: 0, began: 5, ends: [20000, 41000] });
    expect(readSave(null, 9)).toEqual({ s: 0, rides: 0, done: 0, began: 9, ends: [] });
    expect(readSave('{', 9).s).toBe(0);
    expect(readSave('{"s":-1}', 9).began).toBe(9);
    expect(readSave('{"s":5,"rides":"x","ends":[1,"y"]}', 9)).toEqual({ s: 5, rides: 0, done: 0, began: 9, ends: [1, 0] });
  });
  it('starts where the last ride stopped, never at the finish; a done journey starts 4 km out', () => {
    expect(startOf({ ...fresh(), s: 41000 }, 99000)).toBe(41000);
    expect(startOf({ ...fresh(), s: 99000 }, 99000)).toBe(98970);
    expect(startOf({ ...fresh(), s: 99000, done: 7 }, 99000)).toBe(95000);
  });
});

describe('stepJourney', () => {
  it('counts the day after 1.5 km, announces each stage once, and saves at most every 4 s', () => {
    const t = newTrip(fresh(), 99000, stages, 19000);
    expect(t.stages.map(s => s.name)).toEqual(['A', 'B', 'C']); expect(t.stage).toBe(0);
    expect(stepJourney(t, 19500, 1000)).toEqual([]);                        // within 4 s of the start (last = 0, now 1000)
    expect(stepJourney(t, 20100, 2000)).toEqual([{ kind: 'stage', k: 1 }]);
    expect(stepJourney(t, 20200, 3000)).toEqual([]);
    expect(stepJourney(t, 20600, 5000)).toEqual([{ kind: 'counted' }, { kind: 'persist' }]);
    expect(t.save).toMatchObject({ s: 20600, rides: 1, ends: [20600] });
    expect(stepJourney(t, 21000, 6000)).toEqual([]);
    expect(dayOf(t)).toBe(1);
  });
  it('arrives at the finish, once, and records the day', () => {
    const t = newTrip({ ...fresh(), rides: 2, ends: [20000, 41000] }, 99000, stages, 98000);
    expect(stepJourney(t, 99000, 1e6, 10)).toEqual([{ kind: 'counted' }, { kind: 'arrive' }, { kind: 'persist' }]);
    expect(t.save).toMatchObject({ s: 99000, rides: 3, done: 10, ends: [20000, 41000, 99000] });
    expect(stepJourney(t, 99100, 20)).toEqual([]);
  });
  it('arrives when the road wraps from near the end to the start', () => {
    const t = newTrip(fresh(), 99000, stages, 98700);
    stepJourney(t, 98800, 1);
    expect(stepJourney(t, 100, 2).map(e => e.kind)).toContain('arrive');
    const u = newTrip(fresh(), 99000, stages, 1000);
    expect(stepJourney(u, 100, 2).map(e => e.kind)).not.toContain('arrive');       // a skip back near the start is not the end
  });
  it('begins again, keeps the place on leaving, and words the bar', () => {
    const t = newTrip({ ...fresh(), rides: 2 }, 99000, stages, 41200);
    expect(barText(t, 41200)).toEqual(['Day 3', ' · 41.2 of 99 km · B']);
    leave(t, 45000); expect(t.save.s).toBe(45000); expect(t.save.ends).toEqual([]);        // the day did not count: no end
    t.counted = true; leave(t, 46000); expect(t.save.ends[1]).toBe(46000);
    t.save.done = 1; leave(t, 50); expect(t.save.s).toBe(46000);
    begin(t, 120000); expect(t.s0).toBe(98970); expect(t.stage).toBe(2); expect(t.arrived).toBe(false);
    expect(barText(newTrip(fresh(), 99000, [{ at: 5000, name: 'X', note: '', water: '' }], 0), 0)).toEqual(['Day 1', ' · 0.0 of 99 km']);
  });  it('restarts without arriving: begin forgets where the rider was', () => {
    const t = newTrip(fresh(), 99000, stages, 98000);
    stepJourney(t, 98700, 1, 5);
    begin(t, 0); expect(stepJourney(t, 100, 2, 5).map(e => e.kind)).not.toContain('arrive');
    stepJourney(t, 99000, 3, 77); expect(t.save.done).toBe(77); expect(t.arrived).toBe(true);
    begin(t, 0); expect(t.arrived).toBe(false); expect(t.replay).toBe(true);
  });
  it('riding the last few km again counts no day and moves no save', () => {
    const save = { s: 99000, rides: 3, done: 50, began: 1, ends: [1, 2, 99000] }, t = newTrip(save, 99000, stages, 95000);
    expect(stepJourney(t, 97000, 10000, 60).map(e => e.kind)).toEqual([]);
    expect(stepJourney(t, 99000, 20000, 70)).toEqual([{ kind: 'arrive' }]);
    expect(save).toEqual({ s: 99000, rides: 3, done: 50, began: 1, ends: [1, 2, 99000] });
  });
});
