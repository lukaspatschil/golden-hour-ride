/* Smart trainer. Power is read from the Cycling Power service, or from FTMS when that is all it has. If the trainer has the
   Fitness Machine Service (FTMS), the game takes control of it and sends the road gradient, so climbs feel harder on the
   bike. Without FTMS, or if the trainer refuses control, it stays power only. */
import { $ } from '../ui/dom';
import { st } from '../state';
import { setTarget } from '../ui/menu';
import { setDevices } from '../ui/devices-panel';
import { report } from '../diag/ring';
import { loadHills, saveHills, loadTrainer, saveTrainer, loadHr } from '../storage/prefs';
import { DeviceConnection } from './connection';
import { rejoinAcrossPages } from './rejoin';
import { SESSION_KEYS } from '../storage/keys';
import { parseIndoorBikeData } from './parse/ftms';
import { createCyclingPowerParser } from './parse/cycling-power';

const FTMS = 0x1826, FTMS_POINT = 0x2AD9, FTMS_BIKE = 0x2AD2;   // service, its Control Point, and its Indoor Bike Data
const OP_CONTROL = 0x00, OP_SIM = 0x11, OP_REPLY = 0x80, OP_OK = 0x01;
type Char = BluetoothRemoteGATTCharacteristic;

/** The trainer as the HUD and the phone shifter see it. dev is the connected device; point is the FTMS control point
 *  while the trainer takes the gradient. */
export const bike = {
  get dev(): BluetoothDevice | null { return conn.dev; },
  point: null as Char | null, busy: false, sent: 0, at: 0, fails: 0, timer: 0, heard: 0, since: 0, busyJoin: false,
  /** the last cadence, rpm, and whether the trainer ever sent one */ cad: null as number | null, cadSeen: false,
};

/** the cadence now, or null when the trainer is not live or sends none */
export const cadence = (): number | null => conn.reading(bike.cad);

const disconnect = (dev: BluetoothDevice) => { try { dev.gatt?.disconnect(); } catch (err) { report('bluetooth', err); } };
/** forget a trainer that dropped or failed: no gradient, no control point */
const drop = () => { clearInterval(bike.timer); conn.dev = null; bike.point = null; };

const conn: DeviceConnection<BluetoothDevice> = new DeviceConnection<BluetoothDevice>({
  use: dev => useTrainer(dev).catch((err: unknown) => { drop(); throw err; }),
  memory: { get: loadTrainer, set: saveTrainer },
  // never the heart-rate strap, nor anything already connected: a failed try would disconnect it
  getDevices: navigator.bluetooth?.getDevices ? async () => (await navigator.bluetooth.getDevices()).filter(d => d.id !== loadHr()?.id && !d.gatt?.connected) : undefined,
  onState: s => { if (s === 'retrying') $('ds-trainer').textContent = 'Reconnecting…'; if (s === 'failed') btLabel(); },
  onError: err => report('bluetooth', err),
});

// How much of the road's gradient the trainer is asked to feel. Half by default, like most indoor games,
// so a 10 % climb pedals like 5 %; descents count half again. ?hills=100 gives the full gradient, ?hills=0 none.
let HILLS = loadHills(new URLSearchParams(location.search).get('hills'));   // kept in this browser; ?hills= sets it for one visit
export const hills = (): number => HILLS;
export function setHills(pct: number): void {
  HILLS = Math.max(0, Math.min(100, Math.round(pct / 10) * 10)) / 100;
  saveHills(Math.round(HILLS * 100));
  $('hval').textContent = HILLS ? 'Hills ' + Math.round(HILLS * 100) + ' %' : 'Hills off';
  bike.at = 0; if (bike.point) void sendGrade();        // tell the trainer now, not on the next quarter-second tick
}
// Virtual gears, for a smart trainer that takes the gradient. There is no real chain to move, so a gear change
// nudges the gradient the trainer is told: each gear above the middle one feels like 0.7 % more slope, each one
// below like 0.7 % less. It works on the flat too, and never changes your speed in the game, only how the pedals feel.
export const GEARS = 12;
const GEAR_MID = 6, GEAR_STEP = 0.7;
let GEAR = GEAR_MID;
export const gear = (): number => GEAR;
export function setGear(n: number): string {
  GEAR = Math.max(1, Math.min(GEARS, Math.round(n)));
  $('h-ge').textContent = String(GEAR); $('gval').textContent = 'Gear ' + GEAR;
  bike.at = 0; if (bike.point) void sendGrade();        // tell the trainer now, not on the next quarter-second tick
  return 'Gear ' + GEAR;
}

function btLabel() {
  const last = conn.remembered();
  const known = conn.known || (last && navigator.bluetooth && navigator.bluetooth.getDevices);
  $('dd-trainer').className = $('dr-trainer').className = 'dd' + (bike.dev ? (bike.point ? ' ok' : ' warn') : '');
  $('ds-trainer').textContent = bike.dev ? (bike.point ? 'Power and gradient' : 'Power only: no gears or hills') : 'Not connected';
  $('bt').textContent = bike.dev ? (bike.point ? 'Change' : 'Retry') : known ? 'Reconnect' : 'Connect';
  $('devlabel').textContent = bike.dev ? (bike.point ? 'Bike connected' : 'Bike: power only') : 'Connect bike';   // the chip asks first, then reports
}

// write one command to the control point and wait for the trainer's reply to it
const ftmsAsk = (point: Char, bytes: number[]) => new Promise<void>((ok, no) => {
  const end = () => { clearTimeout(t); point.removeEventListener('characteristicvaluechanged', reply); };
  const reply = (e: Event) => {
    const d = (e.target as Char).value!;
    if (d.byteLength < 3 || d.getUint8(0) !== OP_REPLY || d.getUint8(1) !== bytes[0]) return;
    end(); if (d.getUint8(2) === OP_OK) ok(); else no(new Error('trainer refused'));
  };
  const t = setTimeout(() => { end(); no(new Error('no reply from trainer')); }, 3000);
  point.addEventListener('characteristicvaluechanged', reply);
  point.writeValueWithResponse(Uint8Array.from(bytes)).catch((err: unknown) => { end(); no(err); });
});

// Indoor Bike Simulation Parameters: wind, gradient, rolling resistance and drag, matching the ride's own physics.
// (FTMS has no rider weight here; the trainer uses the weight set in its own app, the game uses MASS.)
function simParams(gradePct: number) {
  const d = new DataView(new ArrayBuffer(7));
  d.setUint8(0, OP_SIM);
  d.setInt16(1, 0, true);                                   // wind speed, 0.001 m/s
  d.setInt16(3, Math.round(gradePct * 100), true);          // gradient, 0.01 %
  d.setUint8(5, Math.round(0.004 / 0.0001));                // rolling resistance, 0.0001
  d.setUint8(6, Math.round(0.5 * 1.2 * 0.32 / 0.01));       // drag (half rho CdA), 0.01 kg/m
  return d;
}

// about once a second, or sooner when the gradient has moved by more than 0.5 %
async function sendGrade() {
  const grade = st.grade, hill = Math.max(-20, Math.min(20, grade)) * (grade > 0 ? HILLS : HILLS * 0.5);
  const now = performance.now(), g = Math.max(-20, Math.min(20, hill + (GEAR - GEAR_MID) * GEAR_STEP)), wait = now - bike.at;
  if (!bike.point || bike.busy || wait < 250 || (wait < 1000 && Math.abs(g - bike.sent) <= 0.5)) return;
  bike.busy = true; bike.at = now;
  const point = bike.point;
  try { await point.writeValueWithResponse(simParams(g)); bike.sent = g; bike.fails = 0; }
  catch (err) {
    report('bluetooth', err);
    // three misses in a row: give up on gradient and carry on with power only
    if (bike.point === point && ++bike.fails >= 3) { bike.point = null; clearInterval(bike.timer); btLabel(); }
  }
  bike.busy = false;
}

async function ftmsStart(server: BluetoothRemoteGATTServer) {
  try {
    const point = await (await server.getPrimaryService(FTMS)).getCharacteristic(FTMS_POINT);
    await point.startNotifications();
    await ftmsAsk(point, [OP_CONTROL]);
    Object.assign(bike, { point, busy: false, sent: 0, at: 0, fails: 0 });
    bike.timer = window.setInterval(() => void sendGrade(), 250);
  } catch (err) { report('bluetooth', err); bike.point = null; }   // no FTMS, or control not given: power only
}

// give up on a slow Bluetooth step instead of hanging on it
const within = <T>(p: Promise<T>, ms: number) => new Promise<T>((ok, no) => {
  const t = setTimeout(() => no(new Error('timed out')), ms);
  p.then(v => { clearTimeout(t); ok(v); }, (e: unknown) => { clearTimeout(t); no(e); });
});
const watched = new WeakSet<BluetoothDevice>(), heard = new WeakSet<Char>();
let read: (d: DataView) => { watts?: number; cadence?: number } = () => ({});

/** Connect to one trainer and start reading its power (and sending gradient, if it allows). */
export async function useTrainer(dev: BluetoothDevice): Promise<void> {
  let server: BluetoothRemoteGATTServer;
  try { server = await within(dev.gatt!.connect(), 8000); }
  catch (err) { disconnect(dev); throw err; }
  // Power comes from the Cycling Power service when the trainer has it; some trainers and smart bikes only
  // report it inside FTMS's Indoor Bike Data, so that is the fallback.
  let ch: Char;
  try {
    ch = await (await server.getPrimaryService('cycling_power')).getCharacteristic('cycling_power_measurement');
    read = createCyclingPowerParser();
  } catch {
    try { ch = await (await server.getPrimaryService(FTMS)).getCharacteristic(FTMS_BIKE); read = parseIndoorBikeData; }
    catch { disconnect(dev); throw new Error('no power'); }
  }
  await ch.startNotifications();
  const fresh = !heard.has(ch); heard.add(ch);
  if (fresh) ch.addEventListener('characteristicvaluechanged', e => {   // once per characteristic, also across reconnects
    const r = read((e.target as Char).value!), w = r.watts;
    if (r.cadence !== undefined) { bike.cad = r.cadence; bike.cadSeen = true; }
    if (w === undefined) return;   // an Indoor Bike Data packet without power in it
    st.trainer = true; bike.heard = performance.now(); conn.data(); setTarget(w);
  });
  if (!watched.has(dev)) {
    watched.add(dev);
    dev.addEventListener('gattserverdisconnected', () => {
      report('bluetooth', 'trainer disconnected');
      st.trainer = false; bike.cad = null; clearInterval(bike.timer); conn.lost(); bike.point = null; btLabel();
      void conn.rejoin(dev);
    });
  }
  report('bluetooth', 'trainer connected: ' + (dev.name || dev.id));
  conn.connected(dev); bike.since = performance.now(); bike.heard = 0; $('bt').title = dev.name || '';
  await ftmsStart(server);
  if (dev.gatt!.connected) btLabel();
}

// a plain reason for a trainer that would not connect
const whyNot = (err: unknown) => {
  const e = err as { message?: string; name?: string } | null, m = String(e && e.message || err);
  if (e && e.name === 'NotFoundError') return 'Not connected';                        // the list was closed without picking one
  if (m === 'no power') return "This trainer doesn't share its power with the browser";
  if (m === 'timed out') return "No answer. Is it awake, and not in use by Zwift or another app?";
  return "Couldn't connect. Close Zwift or any other app using it, then try again";
};

/** The Connect button, gear and hills steps, and the power tile that opens Devices while no trainer is reading. */
export function initTrainer(): void {
  st.bike = bike; st.sendGrade = () => void sendGrade(); st.useTrainer = useTrainer;   // for testing without a trainer
  $('gless').addEventListener('click', () => setGear(GEAR - 1));
  $('gmore').addEventListener('click', () => setGear(GEAR + 1));
  $('hless').addEventListener('click', () => setHills(HILLS * 100 - 10));
  $('hmore').addEventListener('click', () => setHills(HILLS * 100 + 10));
  $('h-power').addEventListener('click', () => { if ($('h-power').classList.contains('idle')) setDevices(true); });
  $('bt').addEventListener('click', async () => {
    if (!navigator.bluetooth) { $('ds-trainer').textContent = 'Needs Chrome or Edge'; return; }
    if (bike.busyJoin) return;
    bike.busyJoin = true; conn.takeOver();                    // a click takes over from any automatic retry
    try {
      if (!bike.dev) {
        for (const dev of await conn.candidates()) {
          $('ds-trainer').textContent = 'Reconnecting…';
          try { await useTrainer(dev); return; } catch (err) { report('bluetooth', err); drop(); }
        }
      }
      // nothing remembered, or it did not answer: show the browser's list of trainers nearby
      btLabel();
      $('ds-trainer').textContent = 'Pick your trainer from the list, then press Pair';   // the browser's own box opens next; we cannot restyle it, only introduce it
      const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['cycling_power'] }, { services: [FTMS] }], optionalServices: ['cycling_power', FTMS] });
      $('ds-trainer').textContent = 'Connecting…';
      if (bike.dev && bike.dev !== dev) { const old = bike.dev; conn.known = dev; disconnect(old); }
      await useTrainer(dev);
    } catch (err) {
      report('bluetooth', err);
      if (!bike.dev) { clearInterval(bike.timer); bike.point = null; }
      btLabel();
      if (!bike.dev) $('ds-trainer').textContent = whyNot(err);   // say what went wrong, not just "Not connected"
    }
    finally { bike.busyJoin = false; }
  });
  btLabel();
  setHills(HILLS * 100);
  void rejoinAcrossPages(SESSION_KEYS.rejoin, conn, () => { bike.busyJoin = true; $('ds-trainer').textContent = 'Reconnecting…'; $('devlabel').textContent = 'Reconnecting bike…'; $('bt').textContent = 'Reconnecting…'; })
    .then(back => { if (back === null) return; bike.busyJoin = false; btLabel(); if (!back) $('ds-trainer').textContent = 'Press Reconnect to carry on'; });
}
