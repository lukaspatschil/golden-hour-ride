import { describe, expect, it } from 'vitest';
import { newRider, curvatureTable, kapAt, speedOn, inputBlend, steerStep, crash, crashStep, bendWarning, fmt, readBests, recordRun, phoneOn, MU, KS, CRASH_S } from './downhill';
import { speedFor } from './physics';

const flat = (k: number, len = 2000) => new Float32Array(Math.ceil(len / KS) + 80).fill(k);
const ride = (r: ReturnType<typeof newRider>, v: number, secs: number, kap: Float32Array, s0 = 100) => {
  let s = s0, out: 'crash' | null = null;
  for (let t = 0; t < secs && !out; t += 1 / 60) { s += v / 60; out = steerStep(r, v, 1 / 60, s, kap); }
  return out;
};

describe('downhill', () => {
  it('reads the curvature of a circle', () => {
    const R = 50, kap = curvatureTable(s => { const a = s / R; return [-Math.sin(a), Math.cos(a), -Math.cos(a), -Math.sin(a)]; }, 300);
    expect(kapAt(kap, 150)).toBeCloseTo(1 / R, 3);
    expect(kapAt(kap, -10)).toBe(kap[0]);
    expect(kapAt(kap, 1e6)).toBe(kap[kap.length - 1]);
  });

  it('runs straight on a straight road with no input, and holds a bend steered to match', () => {
    const r = newRider();
    expect(ride(r, 10, 5, flat(0))).toBeNull();
    expect(r.lat).toBe(0); expect(r.psi).toBe(0);
    const b = newRider(), k = 0.01, v = 8; b.u = k * v * v / Math.sqrt(MU * MU - 0.25) > 1 ? 1 : k / Math.min(0.11, MU / (v * v));
    expect(ride(b, v, 3, flat(k))).toBeNull();
    expect(Math.abs(b.lat)).toBeLessThan(0.01);
  });

  it('runs wide and crashes when the bend is too tight for the grip, but only stops at the edge when slow', () => {
    const fast = newRider(); fast.u = 1;
    expect(ride(fast, 20, 10, flat(0.05))).toBe('crash');
    expect(fast.lat).toBeLessThan(-5.6);
    const slow = newRider(); slow.u = -1;
    expect(ride(slow, 2, 20, flat(0))).toBeNull();
    expect(slow.lat).toBe(-5.6);
  });

  it('braking takes grip from the steering', () => {
    const a = newRider(), b = newRider(); a.u = b.u = 1; b.brake = 1;
    steerStep(a, 12, 1 / 60, 100, flat(0)); steerStep(b, 12, 1 / 60, 100, flat(0));
    expect(b.c).toBeLessThan(a.c);
    expect(a.grip).toBeCloseTo(1, 5);
  });

  it('lets the bike straighten with quiet hands', () => {
    const r = newRider(); r.psi = 0.5;
    steerStep(r, 0, 1, 0, flat(0));
    expect(r.psi).toBeCloseTo(0.3, 5);
  });

  it('counts all of the hill downhill, and grass slows', () => {
    expect(speedOn(10, 0, -0.1, 0, 0, 1)).toBeGreaterThan(speedFor(0, -0.1, 10, 1));
    expect(speedOn(10, 200, 0, 0, 4, 1)).toBeLessThan(speedOn(10, 200, 0, 0, 0, 1));
    expect(speedOn(10, 200, 0, 1, 0, 1)).toBeLessThan(5);
    expect(speedOn(26.9, 0, -0.5, 0, 0, 1)).toBe(27);
    expect(speedOn(0, 0, 0.2, 0, 0, 1)).toBe(0);
  });

  it('blends the controls: keys over the phone over the mouse, and a silent phone lets go', () => {
    const r = newRider(); r.mouse = 0.5;
    for (let i = 0; i < 60; i++) inputBlend(r, 1 / 60, 0);
    expect(r.u).toBeCloseTo(0.5, 2);
    r.phone = -0.5; r.brakePhone = 1; r.phoneAt = 1000;
    expect(phoneOn(r, 1000)).toBe(true);
    for (let i = 0; i < 60; i++) inputBlend(r, 1 / 60, 1000);
    expect(r.u).toBeCloseTo(-0.5, 2); expect(r.brake).toBeGreaterThan(0.99);
    r.keyR = 1;
    for (let i = 0; i < 120; i++) inputBlend(r, 1 / 60, 1000);
    expect(r.u).toBeGreaterThan(0.9);
    r.keyR = 0; r.touchL = 1;
    for (let i = 0; i < 120; i++) inputBlend(r, 1 / 60, 1000);
    expect(r.u).toBeLessThan(-0.9);
    r.touchL = 0;
    inputBlend(r, 1 / 60, 2600);
    expect(r.phone).toBe(0); expect(r.brakePhone).toBe(0);
  });

  it('comes off, lies there, and gets back on near the edge', () => {
    const r = newRider(); r.lat = -6; r.psi = 0.4; r.u = 1;
    expect(crashStep(r, 1)).toBe(false);
    crash(r, 14);
    expect(r).toMatchObject({ crash: CRASH_S, crashes: 1, v0: 14, lat0: -6, psi0: 0.4 });
    expect(crashStep(r, 3)).toBe(false);
    expect(crashStep(r, 0.5)).toBe(true);
    expect(r).toMatchObject({ lat: -1.2, psi: 0, u: 0, crash: 0 });
  });

  it('warns of sharp bends ahead, and says brake when there is no room to slow', () => {
    const kap = flat(0); for (let i = 50; i < 70; i++) kap[i] = -1 / 20;       // a left hairpin 100 m on
    expect(bendWarning(5, 0, kap)).toBeNull();
    expect(bendWarning(20, 50, kap)).toEqual({ right: false, hairpin: true, safeKmh: 42, brake: true });
    expect(bendWarning(9, 40, kap)).toMatchObject({ hairpin: true, brake: false });
    const wide = flat(0).fill(1 / 60, 45, 56);
    expect(bendWarning(20, 50, wide)).toMatchObject({ right: true, hairpin: false });
    expect(bendWarning(20, 50, flat(0))).toBeNull();
  });

  it('formats times', () => {
    expect(fmt(83.25)).toBe('1:23.3');
    expect(fmt(5)).toBe('0:05.0');
    expect(fmt(null)).toBe('–');
  });

  it('keeps the best times', () => {
    expect(readBests('nope')).toEqual({}); expect(readBests(null)).toEqual({}); expect(readBests('3')).toEqual({});
    expect(readBests('{"down":null,"climb":"9","total":-4,"clean":0,"rides":2,"x":1}')).toEqual({ rides: 2 });
    expect(readBests('{"down":1e999}')).toEqual({});
    const b = readBests('{"down":300}');
    expect(recordRun(b, { down: 320, climb: 600, total: 920, crashes: 1 })).toBe(false);
    expect(b).toEqual({ down: 300, climb: 600, total: 920, rides: 1 });
    expect(recordRun(b, { down: 290, climb: null, total: null, crashes: 0 })).toBe(true);
    expect(b).toEqual({ down: 290, climb: 600, total: 920, clean: 290, rides: 2 });
    expect(recordRun(b, { down: 295, climb: 700, total: 990, crashes: 0 })).toBe(false);
    expect(b).toMatchObject({ clean: 290, climb: 600, rides: 3 });
  });
});
