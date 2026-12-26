import type { TrackPoint } from './export/tcx';
import type { Pacer } from './core/pacer';

/**
 * The ride state `st`, one object for the whole page, also published as `window.ride`.
 *
 * `window.ride` is an interface others rely on, so its names do not change:
 * - The phone shifter (public/remote-laptop.js) uses `toast`, `say`, `stopped`, `bike.point`, `pacer.on`, `pacer.wait`,
 *   `pacer.watts`, `setPacer`, `setDevices`, `restart`, `glance` and `lookTo`.
 * - The end-to-end tests also use `goNear`, `mapAt`, `weather`, `trace`, `keepGhost`, `setGhost`, `useTrainer`, `pad`, `lap`, `setLapTarget`, `stream`, `setStream`, `snd`, `setSound`, `setVol` and `year`, and set
 *   `time`, `dist`, `track` and `stopped` directly between frames. Code reads these fields afresh each time and never
 *   replaces `trace`, `bike` or `pacer`.
 * The hooks are filled in by the modules that own them while the page starts.
 */
export interface RideState {
  /** place on the loop, m */ s: number;
  /** speed, m/s */ v: number;
  /** power now and the power asked for, W */ power: number; target: number;
  /** metres ridden, seconds ridden, joules, metres climbed */ dist: number; time: number; work: number; climb: number;
  /** a trainer is sending power */ trainer: boolean;
  /** the ride is stopped (summary showing) */ stopped: boolean;
  /** one point a second for the ride file */ track: TrackPoint[];
  /** ride time of the last track point */ sampled: number;
  /** road gradient in %, smoothed, for the HUD and the trainer */ grade: number;
  /** where you ride across the road's middle, m, from the course's side */ lane: number;

  // the phone shifter's hooks
  toast?: (text: string) => void;
  say?: (heard: string) => string | null;
  bike?: { point: unknown };
  pacer?: Pacer;
  setPacer?: (on: boolean) => void;
  setDevices?: (open: boolean) => void;
  /** back to the start, the ride so far kept */ restart?: () => void;
  /** look over one shoulder for a couple of seconds; returns what to show */ glance?: (side: 'left' | 'right') => string;
  /** the phone's look pad: degrees left (plus) and up (plus); null when the thumb lifts */ lookTo?: (yaw: number | null, pitch?: number) => void;
  /** where the head is turned (read-only, for the tests) */ gaze?: import('./core/gaze').Gaze;
  // for the tests
  goNear?: (x: number, z: number) => number;
  /** minimap pixel (CSS px) and course x, z of the road s metres along */ mapAt?: (s: number) => [number, number, number, number];
  weather?: (name: string, instant?: boolean) => void;
  /** the weather the sky is going to, for the tests */ weatherNow?: () => string;
  /** the Four Seasons year begins again (Restart, New ride) */ yearReset?: () => void;
  trace?: number[];
  keepGhost?: () => boolean;
  setGhost?: (on: boolean) => string;
  useTrainer?: (dev: BluetoothDevice) => Promise<void>;
  pad?: (bytes: number[]) => void;
  zpad?: (bytes: number[]) => void;
  sendGrade?: () => void;
  /** a ride (this one unless given) as TCX */ rideFile?: (ride?: { track: TrackPoint[]; time: number; dist: number }) => string;
  /** the lens uniforms the last frame set, read-only */
  lens?: () => { time: number; speed: number; sunUv: number[] };
  haze?: unknown;
  built?: Record<string, unknown>;
  ghost?: unknown;
  ghostReset?: () => void;
  ghostResult?: () => string;
  pacerReset?: () => void;
  pacerResult?: () => string;
  /** keep the ride; resolves to the summary line about it ("Saved", "Will upload when online") or "" */ saveRide?: () => Promise<string>;
  newRide?: () => void;
  sleigh?: () => string;
  church?: () => string;
  /** Father Christmas crosses the sky now (Christmas ride), and his bells */ santa?: (dir?: 1 | -1) => string;
  santaBells?: (dir: number) => string | null;
  audio?: () => unknown;
  /** world sounds and music (audio/world.ts): state, and setters that also move the sliders */ snd?: { world: boolean; music: boolean; wv: number; mv: number };
  setSound?: (k: 'world' | 'music', on: boolean) => string;
  setVol?: (k: 'world' | 'music', v: number) => void;
  /** a hood's outer edge on screen, CSS px (-1 left, 1 right) */ hoodX?: (side: -1 | 1) => number;
  /** the lap being ridden (ui/laps.ts), for the tests */ lap?: unknown;
  /** your own world in its sandbox (scene/world-sandbox.ts), for the tests */ world?: unknown;
  /** a journey's trip (core/journey.ts), for the tests */ journey?: unknown;
  /** a journey: begin the trip again from st.s (Restart) */ tripRestart?: () => void;
  /** the downhill challenge (ui/downhill.ts); the phone remote calls phone(tilt, brake) */ downhill?: { phone: (x: number, brake: boolean) => boolean; S: import('./core/downhill').Rider };
  setLapTarget?: (k: import('./core/laps').LapTarget) => string;
  /** the streaming view (ui/stream.ts), for the tests */ stream?: { on: boolean; name: string };
  setStream?: (on: boolean, name?: string) => void;
  /** a fresh lap from here (Restart) */ lapStart?: () => void;
  /** the lap count back to 1 (New ride) */ lapReset?: () => void;
  /** the summary's lap line, or "" */ lapResult?: () => string;
  /** the summary's "You rode with" line, or ""; and its count back to zero (New ride) */ groupResult?: () => string;
  groupReset?: () => void;
  /** how long the last frame took on the main thread, ms */ frameMs?: number;
  /** the Atlantic Coast: a lightning strike now (no sooner than 16 s after the last) */ flash?: () => void;
  /** where in the year the Four Seasons lane is, 0–4 (spring, summer, autumn, winter) */ year?: number;
  /** live riders heard and not yet gone (net/live.ts), read-only */ readonly peers?: unknown[];
}

declare global { interface Window { ride: RideState } }

export const st: RideState = { s: 0, v: 6, power: 220, target: 220, dist: 0, trainer: false, stopped: false, time: 0, work: 0, climb: 0, track: [], sampled: -1, grade: 0, lane: -1.75 };

/** Start the ride at s metres along the loop and publish it as window.ride. */
export function createState(start: number): RideState {
  st.s = start;
  window.ride = st;
  return st;
}
