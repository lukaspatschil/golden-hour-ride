/** Diagnostics: the last 200 things that went wrong or worth knowing (errors, Bluetooth, storage), for "Copy diagnostics". */
/** n: how many times in a row it happened (t is the last time) */
export interface DiagEntry { t: number; kind: string; msg: string; n?: number }
export const RING_SIZE = 200;

const ring: DiagEntry[] = [];

const describe = (err: unknown): string =>
  err instanceof Error ? `${err.name}: ${err.message}` : typeof err === 'string' ? err : err === undefined ? '' : String(err);

/** Note one event. kind: what part of the ride (error, bluetooth, storage, voice, ...); err: an Error, a message, or nothing. */
export function report(kind: string, err?: unknown, t = Date.now()): void {
  const msg = describe(err), last = ring[ring.length - 1];
  if (last && last.kind === kind && last.msg === msg) { last.t = t; last.n = (last.n ?? 1) + 1; return; }   // a repeating error takes one entry
  ring.push({ t, kind, msg });
  if (ring.length > RING_SIZE) ring.shift();
}

export const entries = (): DiagEntry[] => ring.slice();
export const clear = (): void => { ring.length = 0; };

type ErrorLike = Event & { error?: unknown; message?: string; reason?: unknown };
/** Catch what nobody else caught: uncaught errors and rejected promises on the window (or any event target). */
export function installGlobalHandlers(target: { addEventListener(type: string, fn: (e: ErrorLike) => void): void }): void {
  target.addEventListener('error', e => report('error', e.error ?? e.message));
  target.addEventListener('unhandledrejection', e => report('unhandledrejection', e.reason));
}

/** The ring as plain text, one line per entry, under the build id. */
export function copyText(buildId: string): string {
  return [`Golden Hour Ride ${buildId}`, ...ring.map(e => `${new Date(e.t).toISOString()} ${e.kind} ${e.msg}${e.n ? ` (×${e.n})` : ''}`)].join('\n');
}
