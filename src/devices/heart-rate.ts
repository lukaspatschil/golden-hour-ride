/* Heart-rate strap (Heart Rate service 0x180D, measurement 0x2A37). Same connection logic as the trainer: it rejoins on
   its own after a drop, and a click on its button reconnects the strap used last or opens the browser's list. */
import { $ } from '../ui/dom';
import { report } from '../diag/ring';
import { loadHr, saveHr } from '../storage/prefs';
import { DeviceConnection } from './connection';
import { rejoinAcrossPages } from './rejoin';
import { SESSION_KEYS } from '../storage/keys';
import { parseHeartRate } from './parse/heart-rate';

type Char = BluetoothRemoteGATTCharacteristic;

/** The strap as the HUD and the ride file see it: the last bpm, and whether one was ever connected this ride. */
export const strap = { bpm: null as number | null, seen: false, busy: false };
/** the heart rate now, or null when no strap is live */
export const heartRate = (): number | null => conn.reading(strap.bpm);

const conn: DeviceConnection<BluetoothDevice> = new DeviceConnection<BluetoothDevice>({
  use: useStrap,
  memory: { get: loadHr, set: saveHr },
  // only the strap used last: trying every allowed device would also reach for the trainer
  getDevices: navigator.bluetooth?.getDevices ? async () => (await navigator.bluetooth.getDevices()).filter(d => d.id === loadHr()?.id) : undefined,
  onState: () => label(),
  onError: err => report('bluetooth', err),
});

function label() {
  const s = conn.state, known = conn.known || (conn.remembered() && navigator.bluetooth?.getDevices);
  $('dd-hr').className = 'dd' + (s === 'live' ? ' ok' : s === 'stale' || s === 'retrying' ? ' warn' : '');
  $('ds-hr').textContent = s === 'live' ? 'Connected' : s === 'stale' ? 'No reading' : s === 'retrying' ? 'Reconnecting…' : s === 'connecting' ? 'Connecting…' : 'Not connected';
  $('hrbt').textContent = conn.dev ? 'Change' : known ? 'Reconnect' : 'Connect';
}

const watched = new WeakSet<BluetoothDevice>(), heard = new WeakSet<Char>();
async function useStrap(dev: BluetoothDevice): Promise<void> {
  try {
    const server = await dev.gatt!.connect();
    const ch: Char = await (await server.getPrimaryService('heart_rate')).getCharacteristic('heart_rate_measurement');
    const fresh = !heard.has(ch); heard.add(ch);
    if (fresh) ch.addEventListener('characteristicvaluechanged', e => {   // once per characteristic, also across reconnects
      const { hr } = parseHeartRate((e.target as Char).value!); if (hr === undefined) return;
      strap.bpm = hr; conn.data();
    });
    await ch.startNotifications();
  } catch (err) { try { dev.gatt?.disconnect(); } catch { /* already gone */ } throw err; }
  if (!watched.has(dev)) {
    watched.add(dev);
    dev.addEventListener('gattserverdisconnected', () => { report('bluetooth', 'strap disconnected'); strap.bpm = null; conn.lost(); void conn.rejoin(dev); });
  }
  report('bluetooth', 'strap connected: ' + (dev.name || dev.id));
  strap.seen = true; conn.connected(dev);
}

export function initHeartRate(): void {
  $('hrbt').addEventListener('click', async () => {
    if (!navigator.bluetooth) { $('ds-hr').textContent = 'Needs Chrome or Edge'; return; }
    if (strap.busy) return;
    strap.busy = true; conn.takeOver();
    try {
      if (!conn.dev) for (const dev of await conn.candidates()) { conn.connecting(); try { await useStrap(dev); return; } catch (err) { report('bluetooth', err); } }
      const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
      conn.connecting();
      if (conn.dev && conn.dev !== dev) { const old = conn.dev; conn.known = dev; old.gatt?.disconnect(); }
      await useStrap(dev);
    } catch (err) {
      report('bluetooth', err);
      if (!conn.dev) { conn.lost(); if ((err as Error | null)?.name !== 'NotFoundError') $('ds-hr').textContent = "Couldn't connect. Wake the strap and try again"; }
    } finally { strap.busy = false; }
  });
  label();
  void rejoinAcrossPages(SESSION_KEYS.rejoinHr, conn, () => { strap.busy = true; conn.connecting(); $('hrbt').textContent = 'Reconnecting…'; })
    .then(back => { if (back === null) return; strap.busy = false; label(); if (!back) { conn.lost(); $('ds-hr').textContent = 'Press Reconnect to carry on'; } });
}
