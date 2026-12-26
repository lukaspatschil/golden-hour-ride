import { expect, test } from 'vitest';
import { encodePos, decodePos, decodeMeta, ingest, predict, sAt, status, MAX_BYTES, type Pos } from './peers';

const A = '00000000-0000-4000-8000-0000000000a1', B = '00000000-0000-4000-8000-0000000000b2', L = 1000;
const pos = (o: Partial<Pos> = {}): Pos => ({ v: 1, uid: A, c: 'valley', cv: 1, s: 100, spd: 8, w: 200, src: 'trainer', seq: 1, ...o });

test('encode rounds, and decode reads it back', () => {
  const m = encodePos({ uid: A, c: 'valley', cv: 1, s: 12.345, spd: 8.3333, w: 201.6, src: 'slider', seq: 7 });
  expect(m).toEqual({ v: 1, uid: A, c: 'valley', cv: 1, s: 12.3, spd: 8.33, w: 202, src: 'slider', seq: 7 });
  expect(decodePos(JSON.parse(JSON.stringify(m)), A)).toEqual(m);
  const y = encodePos({ uid: A, c: 'seasons', cv: 1, s: 1, spd: 1, w: 1, src: 'slider', seq: 1, y: 2.12345 });
  expect(decodePos(JSON.parse(JSON.stringify(y)), A)?.y).toBe(2.123);
  expect(decodePos({ ...y, y: 'x' }, A)).not.toHaveProperty('y');                 // a bad year goes, the position stays
  expect(JSON.stringify(m).length).toBeLessThan(160);
});

test('decode refuses what does not fit and clamps what is out of range', () => {
  expect(decodePos(pos(), B)).toBeNull();                                         // sent as someone else
  expect(decodePos(pos({ uid: 'nope' }), 'nope')).toBeNull();
  for (const bad of [null, 'x', 3, [], { ...pos(), v: 2 }, { ...pos(), c: '../x' }, { ...pos(), c: 7 }, { ...pos(), src: 'bot' },
    { ...pos(), s: 'far' }, { ...pos(), s: NaN }, { ...pos(), spd: null }, { ...pos(), w: Infinity }, { ...pos(), cv: 1.5 }, { ...pos(), seq: -1.5 },
    { ...pos(), pad: 'x'.repeat(MAX_BYTES) }]) expect(decodePos(bad, A)).toBeNull();
  const loop: Record<string, unknown> = { ...pos() }; loop['self'] = loop;
  expect(decodePos(loop, A)).toBeNull();                                          // cannot even be measured
  expect(decodePos(pos({ s: -5, spd: 99, w: 1e6 }), A)).toMatchObject({ s: 0, spd: 30, w: 3000 });
});

test('presence entries are checked the same way', () => {
  const meta = { uid: A, name: '  Anna  ', jersey: 2, course: 'valley', cv: 1, build: 'abc' };
  expect(decodeMeta(A, meta)).toEqual({ uid: A, name: 'Anna', jersey: 2, course: 'valley', cv: 1, build: 'abc' });
  expect(decodeMeta(A, { ...meta, course: null, cv: null })).toMatchObject({ course: null, cv: null });
  expect(decodeMeta(A, { ...meta, name: 'x'.repeat(40) })!.name).toHaveLength(24);
  expect(decodeMeta(A, { ...meta, jersey: 9 })!.jersey).toBe(6);
  for (const bad of [null, { ...meta, uid: B }, { ...meta, name: ' ' }, { ...meta, name: 5 }, { ...meta, jersey: 'red' }, { ...meta, course: 'A B' },
    { ...meta, cv: 'one' }, { ...meta, build: 1 }]) expect(decodeMeta(A, bad)).toBeNull();
  expect(decodeMeta('nope', { ...meta, uid: 'nope' })).toBeNull();
});

test('prediction runs on at their speed for at most 2 s, across the start line', () => {
  const p = ingest(undefined, pos({ s: 990 }), 10_000, L);
  expect(predict(p, 10_000, L)).toBe(990);
  expect(predict(p, 11_000, L)).toBe(998);
  expect(predict(p, 12_000, L)).toBeCloseTo(6);                 // over the line
  expect(predict(p, 20_000, L)).toBeCloseTo(6);                 // and no further
  expect(predict(p, 9_000, L)).toBe(990);                       // a clock that steps back does not run them backwards
});

test('older and repeated messages are dropped, unless the rider had gone quiet', () => {
  const p = ingest(undefined, pos({ seq: 5 }), 0, L);
  expect(ingest(p, pos({ seq: 5, s: 300 }), 1000, L)).toBe(p);
  expect(ingest(p, pos({ seq: 4, s: 300 }), 1000, L)).toBe(p);
  expect(ingest(p, pos({ seq: 1, s: 300 }), 6000, L).s).toBe(300);   // reloaded: counts from the start again
});

test('keeps their power; a dropped message keeps the last', () => {
  const p = ingest(undefined, pos({ w: 250, seq: 5 }), 0, L);
  expect(p.w).toBe(250);
  expect(ingest(p, pos({ w: 900, seq: 4 }), 1000, L).w).toBe(250);
  expect(ingest(p, pos({ w: 180, seq: 6 }), 1000, L).w).toBe(180);
});

test('a new message blends in over 0.5 s; more than 50 m apart, it jumps', () => {
  const p = ingest(undefined, pos({ s: 100, spd: 10 }), 0, L);            // at 1 s predicted at 110
  const q = ingest(p, pos({ s: 104, spd: 10, seq: 2 }), 1000, L);         // but says 104
  expect(sAt(q, 1000, L)).toBeCloseTo(110);
  expect(sAt(q, 1250, L)).toBeCloseTo(104 + 2.5 + 3);
  expect(sAt(q, 1500, L)).toBeCloseTo(109);
  const far = ingest(p, pos({ s: 400, seq: 2 }), 1000, L);
  expect(sAt(far, 1000, L)).toBe(400);
  const seam = ingest(ingest(undefined, pos({ s: 995, spd: 10 }), 0, L), pos({ s: 2, seq: 2, spd: 10 }), 1000, L);   // 1005 → 5 predicted, 2 said
  expect(sAt(seam, 1000, L)).toBeCloseTo(5);
});

test('live, stale after 5 s, gone after 30 s', () => {
  const p = ingest(undefined, pos(), 0, L);
  expect([status(p, 4_999), status(p, 5_000), status(p, 29_999), status(p, 30_000)]).toEqual(['live', 'stale', 'stale', 'gone']);
});
