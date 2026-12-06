/* Handlebar controller (Bluetooth). Two kinds connect here. Zwift Ride handlebars talk to the ride directly: after a
   "RideOn" greeting they send [0x23, protobuf], where field 1 is a bit per button (a 0 bit means pressed) and field 3
   lists the two paddles. Anything speaking the open OpenBikeControl protocol (the BikeControl app, some bikes) sends
   [0x01, button, state, button, state, ...]. Either way we act when a button goes down. */
import { $ } from '../ui/dom';
import { st } from '../state';
import { setTarget, skip, setClean, isClean } from '../ui/menu';
import { report } from '../diag/ring';
import { DeviceConnection } from './connection';
import { bike, setGear, gear } from './trainer';

const SVC = 'd273f680-d548-419d-b9d1-fa0472345229', BUTTONS = 'd273f681-d548-419d-b9d1-fa0472345229',
  HAPTIC = 'd273f682-d548-419d-b9d1-fa0472345229', APPINFO = 'd273f683-d548-419d-b9d1-fa0472345229';
const ZRIDE = 0xfc82, ZOLD = '00000001-19ca-4651-86e5-fa29dcdd09d1', Z_ASYNC = '00000002-19ca-4651-86e5-fa29dcdd09d1', Z_RX = '00000003-19ca-4651-86e5-fa29dcdd09d1',
  Z_TX = '00000004-19ca-4651-86e5-fa29dcdd09d1';
type Char = BluetoothRemoteGATTCharacteristic;
/** A failed connecting step: stuck names the step that got no answer; locked means handlebars Zwift has not unlocked. */
type StepError = Error & { stuck?: string; locked?: boolean; fw?: string; seen?: string };

/** The controller's connection: it is not retried on its own when it drops, as before; a click reconnects. */
const conn = new DeviceConnection<BluetoothDevice>({ use: async () => {}, memory: { get: () => null, set: () => {} }, onError: err => report('bluetooth', err) });

export function initController(setWeather: (name: string) => void): void {
  const btn = $('obc'), pad = { haptic: null as Char | null, down: new Set<number>(), rx: null as Char | null, held: 0, seen: [] as string[], name: '' };
  const label = (t: string) => { $('obck').textContent = t; btn.classList.toggle('on', !!conn.dev); };
  btn.hidden = !new URLSearchParams(location.search).has('controller');   // off the top bar unless the address ends ?controller
  const weather = (step: number) => {
    const all = [...document.querySelectorAll<HTMLElement>('#wx button')], i = all.findIndex(b => b.classList.contains('on'));
    if (!all.length) return 'The course sets the weather';                 // the Four Seasons and the coast have no weather buttons
    const next = all[(Math.max(0, i) + step + all.length) % all.length]!; setWeather(next.dataset['w'] ?? ''); return next.textContent ?? '';
  };
  const shift = (up: boolean) => {                                   // on a smart trainer a shift changes gear; without one, the power
    if (bike.dev) return setGear(gear() + (up ? 1 : -1));
    setTarget(st.target + (up ? 10 : -10)); return st.target + ' W';
  };
  const power = (d: number) => { setTarget(st.target + d); return st.target + ' W'; };
  const hide = () => { setClean(!isClean()); return isClean() ? 'Info hidden' : 'Info shown'; };
  const ACT: Record<number, () => string> = {
    0x01: () => shift(true), 0x02: () => shift(false),                                  // shift up, shift down
    0x10: () => power(10), 0x11: () => power(-10),                                      // up, down
    0x12: () => (skip(-250), 'Skip back'), 0x13: () => (skip(250), 'Skip ahead'),       // left, right
    0x18: () => (skip(-250), 'Skip back'), 0x19: () => (skip(250), 'Skip ahead'),       // steer left, steer right
    0x14: () => weather(1), 0x15: () => weather(-1),                                    // select, back
    0x16: hide };                                                                       // menu
  const onButtons = (d: DataView) => {
    if (d.byteLength < 3 || d.getUint8(0) !== 0x01) return;
    for (let i = 1; i + 1 < d.byteLength; i += 2) {
      const id = d.getUint8(i), state = d.getUint8(i + 1);
      if (state !== 0x01) { if (state === 0x00) pad.down.delete(id); continue; }      // released, or an analogue value we do not use
      if (pad.down.has(id)) continue; pad.down.add(id);
      const act = ACT[id];
      if (!act) continue;
      label('Controller: ' + act());
      if (pad.haptic) pad.haptic.writeValueWithoutResponse(new Uint8Array([0x03, 0x01, 0x00, 0x00])).catch((err: unknown) => report('bluetooth', err));   // one short buzz
    }
  };
  st.pad = bytes => onButtons(new DataView(new Uint8Array(bytes).buffer));               // for testing without a controller

  // Zwift Ride handlebars. Right-hand shifters and paddle change up, left-hand ones change down, as in Zwift.
  const ZBTN: [number, () => string][] = [
    [0x0001, () => (skip(-250), 'Skip back')], [0x0004, () => (skip(250), 'Skip ahead')],   // pad left, right
    [0x0002, () => power(10)], [0x0008, () => power(-10)],                                  // pad up, down
    [0x0010, () => weather(1)], [0x0020, () => weather(-1)],                                // A, B
    [0x0040, hide],                                                                         // Y
    [0x0100, () => shift(false)], [0x0200, () => shift(false)],                             // left shifters
    [0x1000, () => shift(true)], [0x2000, () => shift(true)]];                              // right shifters
  const PADDLE_L = 0x10000, PADDLE_R = 0x20000;                                             // our own bits for the two paddles
  const buzz = () => { if (pad.rx) pad.rx.writeValueWithoutResponse(new Uint8Array([0x12, 0x12, 0x08, 0x0A, 0x06, 0x08, 0x02, 0x10, 0x00, 0x18, 0x20])).catch((err: unknown) => report('bluetooth', err)); };
  const onRide = (d: DataView) => {
    if (d.byteLength < 2 || d.getUint8(0) !== 0x23) return;                                 // 0x23: the buttons changed
    let i = 1, map = 0xFFFFFFFF, held = 0;
    const varint = () => { let v = 0, sh = 0, b; do { b = d.getUint8(i++); if (sh < 35) v += (b & 0x7F) * 2 ** sh; sh += 7; } while (b & 0x80); return v; };
    try {
      while (i < d.byteLength) {
        const tag = varint(), field = tag >>> 3, wire = tag & 7;
        if (wire === 0) { const v = varint(); if (field === 1) map = v >>> 0; }
        else if (wire === 2) {
          const len = varint(), end = i + len;
          if (field === 3) {                                                                // one paddle: which side, and how far it is pulled
            let side = 0, pull = 0;
            while (i < end) { const t = varint(), v = varint(); if (t >>> 3 === 1) side = v; if (t >>> 3 === 2) pull = (v >>> 1) ^ -(v & 1); }
            if (Math.abs(pull) >= 25) held |= side === 0 ? PADDLE_L : side === 1 ? PADDLE_R : 0;
          }
          i = end;
        } else return;
      }
    } catch (err) { report('controller', err); return; }                                    // a message cut short
    held |= ~map & 0xFFFF;
    const fresh = held & ~pad.held; pad.held = held;
    let said: string | null = null;
    for (const [bit, act] of ZBTN) if (fresh & bit) said = act();
    if (fresh & PADDLE_L) said = shift(false);
    if (fresh & PADDLE_R) said = shift(true);
    if (said !== null) { label('Controller: ' + said); if (fresh & (0x3300 | PADDLE_L | PADDLE_R)) buzz(); }
  };
  st.zpad = bytes => onRide(new DataView(new Uint8Array(bytes).buffer));                    // for testing without the handlebars
  // run one step of connecting with its name on the button, and give up if the device does not answer in time
  const step = <T>(text: string, promise: Promise<T>, ms = 12000) => {
    label(text);
    return Promise.race([promise, new Promise<never>((_, no) => setTimeout(() => no(Object.assign(new Error('no answer'), { stuck: text })), ms))]);
  };
  const stuck = (err: unknown) => !!(err as StepError | null)?.stuck;
  const joinRide = async (gatt: BluetoothRemoteGATTServer) => {
    let svc: BluetoothRemoteGATTService | null = null;
    for (const id of [ZRIDE, ZOLD]) { try { svc = await step('Looking for buttons…', gatt.getPrimaryService(id)); break; } catch (err) { if (stuck(err)) throw err; } }
    if (!svc) {                                          // newer handlebars hide this until Zwift itself has unlocked them
      let fw = '', seen = '';
      try { fw = new TextDecoder().decode(await step('Checking…', (async () => (await (await gatt.getPrimaryService('device_information')).getCharacteristic('firmware_revision_string')).readValue())(), 5000)); } catch (err) { report('controller', err); }
      try { seen = (await step('Checking…', gatt.getPrimaryServices(), 5000)).map(x => x.uuid).join(', '); } catch (err) { report('controller', err); }
      throw Object.assign(new Error('locked'), { locked: true, fw, seen });
    }
    const inbox = await step('Starting…', svc.getCharacteristic(Z_ASYNC)), tx = await step('Starting…', svc.getCharacteristic(Z_TX));
    const rx = pad.rx = await step('Starting…', svc.getCharacteristic(Z_RX));
    inbox.addEventListener('characteristicvaluechanged', e => {
      const d = (e.target as Char).value!;                // keep the last few raw messages in the button's tooltip, to help if a button does nothing
      pad.seen = [...pad.seen, [...new Uint8Array(d.buffer, d.byteOffset, d.byteLength)].map(b => b.toString(16).padStart(2, '0')).join(' ')].slice(-4);
      btn.title = 'Last messages from the handlebars:\n' + pad.seen.join('\n');
      onRide(d);
    });
    await step('Starting…', inbox.startNotifications());
    try { await step('Starting…', tx.startNotifications(), 4000); } catch (err) { report('controller', err); }
    await step('Saying hello…', rx.writeValueWithoutResponse(new TextEncoder().encode('RideOn')));   // the greeting that starts the button messages
  };
  btn.addEventListener('click', async e => {
    if (!navigator.bluetooth) { label('Needs Chrome or Edge'); return; }
    if (conn.dev) { try { conn.dev.gatt?.disconnect(); } catch (err) { report('bluetooth', err); } return; }
    let trying: BluetoothDevice | null = null;
    try {
      // Zwift devices are found by their maker's id (0x094A) or name as well as the service, since not all of them list
      // the service when they announce themselves. Shift-click lists everything nearby, to see what a device calls itself.
      const want: RequestDeviceOptions = e.shiftKey ? { acceptAllDevices: true, optionalServices: [ZRIDE, ZOLD, SVC, 'device_information'] }
        : { filters: [{ services: [ZRIDE] }, { services: [ZOLD] }, { manufacturerData: [{ companyIdentifier: 0x094A }] }, { namePrefix: 'Zwift' }, { services: [SVC] }], optionalServices: [ZRIDE, ZOLD, SVC, 'device_information'] };
      const dev = await navigator.bluetooth.requestDevice(want);
      trying = dev; pad.name = dev.name || 'unnamed device';
      const gatt = await step('Connecting…', dev.gatt!.connect(), 20000);
      dev.addEventListener('gattserverdisconnected', () => { report('bluetooth', 'controller disconnected'); const was = conn.dev; conn.lost(); pad.haptic = pad.rx = null; pad.held = 0; if (was) label('Connect controller'); }, { once: true });
      let svc: BluetoothRemoteGATTService | null = null;
      try { svc = await step('Looking for buttons…', gatt.getPrimaryService(SVC)); } catch (err) { if (stuck(err)) throw err; }
      if (!svc) { await joinRide(gatt); conn.connected(dev); report('bluetooth', 'controller connected: ' + pad.name); label('Controller: ready'); return; }
      const ch = await svc.getCharacteristic(BUTTONS);
      ch.addEventListener('characteristicvaluechanged', ev => onButtons((ev.target as Char).value!));
      await ch.startNotifications();
      conn.connected(dev); pad.down.clear(); report('bluetooth', 'controller connected: ' + pad.name);
      try { pad.haptic = await svc.getCharacteristic(HAPTIC); } catch { pad.haptic = null; }   // no buzz on this one
      try {                                              // tell the controller who we are and which buttons we use
        const txt = (t: string) => [t.length, ...new TextEncoder().encode(t)], ids = Object.keys(ACT).map(Number);
        const info = await svc.getCharacteristic(APPINFO);
        await info.writeValueWithoutResponse(new Uint8Array([0x04, 0x01, ...txt('golden-hour-ride'), ...txt('1.0'), ids.length, ...ids]));
      } catch (err) { report('controller', err); }
      label('Controller: ready');
    } catch (raw) {
      const err = raw as StepError | null;
      report('controller', raw);
      if (conn.dev) return;
      try { if (trying) trying.gatt?.disconnect(); } catch (e2) { report('bluetooth', e2); }
      const picked = !(err && err.name === 'NotFoundError' && !trying);
      label(!picked ? 'Connect controller' : err && err.locked ? 'Controller locked: open Zwift first' : err && err.stuck ? 'No answer: ' + err.stuck.replace('…', '').toLowerCase() : 'Controller: failed');
      if (picked) btn.title = pad.name + (err && err.locked
        ? (err.fw ? ' (firmware ' + err.fw.trim() + ')' : '') + ' connected, but is not offering its buttons. Newer Zwift handlebars only answer other apps after Zwift has unlocked them: open Zwift, let it connect to the handlebars, close it, then try again. It offered: ' + (err.seen || 'nothing we may read')
        : err && err.stuck ? ' did not answer while: ' + err.stuck + ' If two devices share a name, try the other one. Wake it with a button press and make sure nothing else is connected to it.'
        : ' failed with: ' + (err && (err.message || err.name)));
    }
  });
}
