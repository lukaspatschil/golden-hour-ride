// Looking around (upstream 165b7a3, phone 2ffdaf6 1ff1ecc): where the head is turned, in radians, without three.js.
// yaw: plus is left. pitch: plus is up. The bike keeps facing the road; only the head turns.

export const YAW = 2.1, UP = 0.75, DOWN = 0.55;           // about 120° either way, some way up and down
const GLANCE_S = 2.2, GLANCE_YAW = 1.05, FAR_QUIET_MS = 2500;

export interface Gaze {
  yaw: number; pitch: number;
  /** a mouse or finger is dragging the picture */ held: boolean;
  /** the phone asked for a look over one shoulder: 1 left, -1 right, 0 none; and seconds left of it */ glance: number; left: number;
  /** where the phone's look pad asks you to look, and when it last said so (ms) */ far: { yaw: number; pitch: number; at: number } | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const createGaze = (): Gaze => ({ yaw: 0, pitch: 0, held: false, glance: 0, left: 0, far: null });

/** A hand takes over from the phone. */
export function holdGaze(g: Gaze): void { g.held = true; g.glance = 0; g.far = null; }

/** Drag the picture as on a map: pull it right to see what is to the left. dx, dy in CSS px. */
export function dragGaze(g: Gaze, dx: number, dy: number, width: number): void {
  const k = 2.4 / width;
  g.yaw = clamp(g.yaw + dx * k, -YAW, YAW);
  g.pitch = clamp(g.pitch + dy * k, -DOWN, UP);
}

/** From the phone: a look to one side for a couple of seconds. */
export function glanceGaze(g: Gaze, side: 'left' | 'right'): void { g.far = null; g.glance = side === 'right' ? -1 : 1; g.left = GLANCE_S; }

/** From the phone's look pad: degrees left (plus) or right, up (plus) or down; null when the thumb lifts. */
export function lookGaze(g: Gaze, yawDeg: number | null, pitchDeg: number, now: number): void {
  if (yawDeg === null || !Number.isFinite(yawDeg) || !Number.isFinite(pitchDeg)) { g.far = null; return; }
  g.glance = 0;
  g.far = { yaw: clamp(yawDeg * Math.PI / 180, -YAW, YAW), pitch: clamp(pitchDeg * Math.PI / 180, -DOWN, UP), at: now };
}

/** Once a frame: glide to where the phone asks, or hold a glance, or ease back to the road once nothing holds the head. */
export function stepGaze(g: Gaze, dt: number, now: number): void {
  if (g.held) return;
  if (g.far && now - g.far.at > FAR_QUIET_MS) g.far = null;          // the phone went quiet without saying it had let go
  if (g.far) {
    const k = Math.min(1, dt * 5);
    g.yaw += (g.far.yaw - g.yaw) * k; g.pitch += (g.far.pitch - g.pitch) * k;
    return;
  }
  if (g.glance) {
    g.left -= dt;
    const k = Math.min(1, dt * 4.5);
    g.yaw += (g.glance * GLANCE_YAW - g.yaw) * k; g.pitch -= g.pitch * k;
    if (g.left <= 0) g.glance = 0;
    return;
  }
  const k = Math.min(1, dt * 3.2);
  g.yaw -= g.yaw * k; g.pitch -= g.pitch * k;
  if (Math.abs(g.yaw) + Math.abs(g.pitch) < 0.0005) g.yaw = g.pitch = 0;
}
