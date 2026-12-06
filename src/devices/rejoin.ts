/* Choosing another course or season reloads the page, and a reload drops every Bluetooth device. As the page goes, note
   which were connected; as the next page arrives, rejoin them with no click where the browser allows it. A device the
   rider let go (not connected as the page went) is never rejoined. */
import { noteForNextPage, takeFromLastPage } from '../storage/local';
import { rejoinDue, type DeviceConnection } from './connection';

/** onStart: before trying. Whether the device came back, or null with nothing to rejoin (or where Bluetooth or getDevices
 *  is missing: quiet, as Connect bike still works with a click). */
export function rejoinAcrossPages(key: string, conn: DeviceConnection<BluetoothDevice>, onStart: () => void): Promise<boolean | null> {
  addEventListener('pagehide', () => { if (conn.dev) noteForNextPage(key, String(Date.now())); });
  if (!rejoinDue(takeFromLastPage(key), Date.now()) || !navigator.bluetooth?.getDevices) return Promise.resolve(null);
  onStart();
  return conn.rejoinAfterLoad();
}
