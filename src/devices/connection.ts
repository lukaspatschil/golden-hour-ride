/** The state of one Bluetooth device (trainer, heart-rate strap, controller), without Bluetooth itself: the caller
 *  hands in how to connect, where to remember the device, and the clock.
 *  idle → connecting → live ⇄ stale (no data for 3 s); a lost device is retried up to 6 times, 2.5 s apart
 *  (retrying), then failed. A click takes over at once and ends the automatic retries. */
export type ConnState = 'idle' | 'connecting' | 'live' | 'stale' | 'retrying' | 'failed';
export interface DeviceLike { id: string; name?: string | undefined }
/** What is kept about the last device: its id and name. */
export interface Remembered { id: string; name: string }

export const STALE_MS = 3000, RETRIES = 6, RETRY_MS = 2500;

/** A device was connected as the last page went (flag: its Date.now()), at most 2 minutes ago: the new page rejoins it. */
export const rejoinDue = (flag: string | null, now: number): boolean => { const t = Number(flag); return t > 0 && now - t >= 0 && now - t <= 120_000; };

export interface ConnectionOptions<D> {
  /** connect to the device and start reading it; throws when it will not */
  use(dev: D): Promise<void>;
  memory: { get(): Remembered | null; set(v: Remembered): void };
  /** devices the browser already lets this page use, where it can say */
  getDevices?: (() => Promise<D[]>) | undefined;
  onState?(s: ConnState): void;
  onError?(err: unknown): void;
  sleep?(ms: number): Promise<void>;
  now?(): number;
}

export class DeviceConnection<D extends DeviceLike> {
  state: ConnState = 'idle';
  /** connected now */ dev: D | null = null;
  /** the device to rejoin: the last one connected, or the one being picked */ known: D | null = null;
  tries = 0;
  lastDataAt = 0;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;

  constructor(private readonly o: ConnectionOptions<D>) {
    this.sleep = o.sleep ?? (ms => new Promise(r => setTimeout(r, ms)));
    this.now = o.now ?? (() => performance.now());
  }

  private set(s: ConnState) { this.state = s; this.o.onState?.(s); }

  connecting(): void { this.set('connecting'); }
  /** the device answered: remember it */
  connected(dev: D): void {
    this.dev = this.known = dev; this.tries = 0; this.lastDataAt = this.now();
    this.o.memory.set({ id: dev.id, name: dev.name || '' });
    this.set('live');
  }
  /** a reading came in */
  data(): void { this.lastDataAt = this.now(); if (this.state === 'stale') this.set('live'); }
  /** live or stale, by the time since the last reading */
  check(): ConnState { if (this.state === 'live' && this.now() - this.lastDataAt > STALE_MS) this.set('stale'); return this.state; }
  /** a reading while live, otherwise null: the HUD shows "–" and the ride file leaves it out */
  reading<T>(v: T | null): T | null { return this.check() === 'live' ? v : null; }
  /** the device dropped out */
  lost(): void { this.dev = null; this.set('idle'); }
  /** a click: stop retrying on our own */
  takeOver(): void { this.tries = 99; }

  /** Try the dropped device again a few times before giving up (out of range, asleep, a blip). */
  async rejoin(dev: D): Promise<void> {
    while (!this.dev && this.known === dev && this.tries < RETRIES) {
      this.tries++; this.set('retrying');
      await this.sleep(RETRY_MS);
      if (this.dev || this.known !== dev) return;
      try { await this.o.use(dev); return; } catch (err) { this.o.onError?.(err); }
    }
    if (!this.dev) this.set('failed');
  }

  /** After a page change: the allowed devices, a few times 1.5 s apart (the last page may still be letting go). true when
   *  one answered. Never opens the browser's list: without a click, only devices it already allows can be reached. */
  async rejoinAfterLoad(): Promise<boolean> {
    for (let go = 0; go < 3 && !this.dev; go++) {
      if (go) await this.sleep(1500);
      for (const d of await this.candidates()) { try { await this.o.use(d); break; } catch (err) { this.o.onError?.(err); } }
    }
    return !!this.dev;
  }

  remembered(): Remembered | null { return this.o.memory.get(); }

  /** Devices this browser already has permission for, the one used last first. */
  async candidates(): Promise<D[]> {
    const list = this.known ? [this.known] : [], last = this.remembered();
    if (this.o.getDevices) {
      try {
        for (const d of await this.o.getDevices()) if (!list.includes(d)) { if (last && d.id === last.id) list.unshift(d); else list.push(d); }
      } catch (err) { this.o.onError?.(err); }
    }
    return list;
  }
}
