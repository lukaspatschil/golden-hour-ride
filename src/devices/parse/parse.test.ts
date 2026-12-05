import { describe, it, expect } from 'vitest';
import { parseIndoorBikeData } from './ftms';
import { createCyclingPowerParser } from './cycling-power';
import { parseHeartRate } from './heart-rate';

const view = (...bytes: number[]) => new DataView(Uint8Array.from(bytes).buffer);
const le16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];

describe('FTMS Indoor Bike Data', () => {
  it('reads speed, cadence and power, as the e2e trainer sends them', () => {
    expect(parseIndoorBikeData(view(...le16(0x0044), ...le16(3000), ...le16(180), ...le16(312)))).toEqual({ cadence: 90, watts: 312 });
  });
  it('skips every field before power in order', () => {
    // no speed (bit 0 set), average speed, average cadence, distance (3 bytes), resistance, power
    const bytes = view(...le16(0x007f), ...le16(1), ...le16(170), ...le16(2), 1, 2, 3, ...le16(5), ...le16(250));
    expect(parseIndoorBikeData(bytes)).toEqual({ cadence: 85, watts: 250 });
  });
  it('reads negative power', () => expect(parseIndoorBikeData(view(...le16(0x0041), ...le16(-5 & 0xffff))).watts).toBe(-5));
  it('has no power without its flag, or in a short packet', () => {
    expect(parseIndoorBikeData(view(...le16(0x0000), ...le16(3000)))).toEqual({});
    expect(parseIndoorBikeData(view(...le16(0x0040), ...le16(3000)))).toEqual({});
    expect(parseIndoorBikeData(view(0x40))).toEqual({});
    expect(parseIndoorBikeData(view(...le16(0x0045), ...le16(3000)))).toEqual({ cadence: 1500 });
  });
});

describe('Cycling Power Measurement', () => {
  const packet = (flags: number, watts: number, extra: number[]) => view(...le16(flags), ...le16(watts), ...extra);
  it('reads power with no other fields', () => expect(createCyclingPowerParser()(packet(0, 230, []))).toEqual({ watts: 230 }));
  it('works out cadence from two crank readings', () => {
    const p = createCyclingPowerParser();
    expect(p(packet(0x20, 200, [...le16(10), ...le16(1000)]))).toEqual({ watts: 200 });
    expect(p(packet(0x20, 200, [...le16(11), ...le16(1683)]))).toEqual({ watts: 200, cadence: expect.closeTo(90, 0) });
  });
  it('handles both counters wrapping', () => {
    const p = createCyclingPowerParser();
    p(packet(0x20, 200, [...le16(0xffff), ...le16(0xff00)]));
    expect(p(packet(0x20, 200, [...le16(1), ...le16(0x0200)])).cadence).toBeCloseTo(2 * 60 * 1024 / 0x300);
  });
  it('skips balance, torque and wheel data before the crank data', () => {
    const p = createCyclingPowerParser(), pre = [50, ...le16(9), 1, 2, 3, 4, 5, 6];
    p(packet(0x35, 180, [...pre, ...le16(0), ...le16(0)]));
    expect(p(packet(0x35, 180, [...pre, ...le16(1), ...le16(1024)]))).toEqual({ watts: 180, cadence: 60 });
  });
  it('keeps the last cadence while the crank has not turned, and drops it when time stands still', () => {
    const p = createCyclingPowerParser();
    p(packet(0x20, 1, [...le16(1), ...le16(1024)])); p(packet(0x20, 1, [...le16(2), ...le16(2048)]));
    expect(p(packet(0x20, 1, [...le16(2), ...le16(2048)])).cadence).toBe(60);
    expect(p(packet(0x20, 1, [...le16(3), ...le16(2048)])).cadence).toBeUndefined();
  });
  it('drops cadence to 0 after 3 s without a crank event', () => {
    let t = 0;
    const p = createCyclingPowerParser(() => t), same = packet(0x20, 0, [...le16(2), ...le16(2048)]);
    p(packet(0x20, 0, [...le16(1), ...le16(1024)])); p(same);
    t = 2900; expect(p(same).cadence).toBe(60);
    t = 3100; expect(p(same).cadence).toBe(0);
  });
  it('ignores a short packet', () => expect(createCyclingPowerParser()(view(0, 0, 1))).toEqual({}));
});

describe('Heart Rate Measurement', () => {
  it('reads 8 bits', () => expect(parseHeartRate(view(0x00, 72))).toEqual({ hr: 72 }));
  it('reads 16 bits', () => expect(parseHeartRate(view(0x01, ...le16(301)))).toEqual({ hr: 301 }));
  it('is null without skin contact, a number with it or without the feature', () => {
    expect(parseHeartRate(view(0x04, 0))).toEqual({ hr: null });
    expect(parseHeartRate(view(0x06, 70))).toEqual({ hr: 70 });
    expect(parseHeartRate(view(0x02, 71))).toEqual({ hr: 71 });
  });
  it('ignores a short packet', () => { expect(parseHeartRate(view(0x00))).toEqual({}); expect(parseHeartRate(view(0x01, 1))).toEqual({}); });
});
