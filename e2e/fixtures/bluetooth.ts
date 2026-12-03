/**
 * A stand-in for Web Bluetooth (Playwright has none): one smart trainer, either with FTMS (power, cadence and
 * gradient control) or with the Cycling Power service only. Runs in the page through addInitScript, so it must not
 * use anything from outside the function. Tests drive it through window.__bt.
 */
export type TrainerKind = 'ftms' | 'power';

export function installBluetoothFake(kind: TrainerKind) {
  const FTMS = 0x1826, BIKE_DATA = 0x2ad2, CONTROL_POINT = 0x2ad9;
  const notFound = () => Promise.reject(new DOMException('not offered by this trainer', 'NotFoundError'));

  class Characteristic extends EventTarget {
    value = new DataView(new ArrayBuffer(0));
    constructor(private onWrite?: (bytes: DataView) => void) { super(); }
    startNotifications() { return Promise.resolve(this); }
    writeValueWithResponse(data: BufferSource) {
      const bytes = ArrayBuffer.isView(data) ? new DataView(data.buffer, data.byteOffset, data.byteLength) : new DataView(data);
      if (!device.gatt.connected) return Promise.reject(new DOMException('not connected', 'NetworkError'));
      this.onWrite?.(bytes);
      return Promise.resolve();
    }
    notify(view: DataView) { this.value = view; this.dispatchEvent(new Event('characteristicvaluechanged')); }
  }

  const grades: number[] = [];
  let crankRevs = 0, crankTime = 0;
  const powerMeasurement = new Characteristic();
  const bikeData = new Characteristic();
  const controlPoint: Characteristic = new Characteristic(bytes => {
    const op = bytes.getUint8(0);
    if (op === 0x11 && bytes.byteLength >= 5) grades.push(bytes.getInt16(3, true) / 100);
    // a real trainer answers a moment after the write, never inside it
    setTimeout(() => controlPoint.notify(new DataView(Uint8Array.from([0x80, op, 0x01]).buffer)), 10);
  });

  const services: Record<string, Record<string, Characteristic>> = kind === 'ftms'
    ? { [FTMS]: { [BIKE_DATA]: bikeData, [CONTROL_POINT]: controlPoint } }
    : { cycling_power: { cycling_power_measurement: powerMeasurement } };

  const server = {
    getPrimaryService(uuid: string | number) {
      const chars = services[String(uuid)];
      if (!device.gatt.connected || !chars) return notFound();
      return Promise.resolve({ getCharacteristic: (c: string | number) => chars[String(c)] ? Promise.resolve(chars[String(c)]) : notFound() });
    },
  };

  const device = Object.assign(new EventTarget(), {
    id: 'fake-trainer-1',
    name: 'Fake Kickr',
    gatt: {
      connected: false,
      connect() { bt.connects++; device.gatt.connected = true; return Promise.resolve({ ...server, device, connected: true }); },
      disconnect() { device.gatt.connected = false; },
    },
  });

  let watts = 0, timer = 0;
  const send = () => {
    if (!device.gatt.connected) return;
    if (kind === 'ftms') {
      const d = new DataView(new ArrayBuffer(8));
      d.setUint16(0, 0x0044, true);              // speed present (bit 0 clear), cadence, power
      d.setUint16(2, 3000, true);                // 30 km/h in 0.01 km/h
      d.setUint16(4, 90 * 2, true);              // 90 rpm in 0.5 rpm
      d.setInt16(6, watts, true);
      bikeData.notify(d);
    } else {
      crankRevs = (crankRevs + 1) & 0xffff; crankTime = (crankTime + 683) & 0xffff;   // 90 rpm: a turn every 2/3 s
      const d = new DataView(new ArrayBuffer(8));
      d.setUint16(0, 0x0020, true);              // crank revolution data present
      d.setInt16(2, watts, true);
      d.setUint16(4, crankRevs, true);
      d.setUint16(6, crankTime, true);
      powerMeasurement.notify(d);
    }
  };

  const bt = {
    grades,
    connects: 0,
    setPower(w: number) { watts = w; send(); clearInterval(timer); timer = window.setInterval(send, 250); },
    drop() { device.gatt.connected = false; device.dispatchEvent(new Event('gattserverdisconnected')); },
  };

  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    value: {
      requestDevice: () => Promise.resolve(device),
      getDevices: () => Promise.resolve([device]),
    },
  });
  (window as any).__bt = bt;
}
