/** The ride's speed model: power against gravity, rolling resistance and air drag, for one rider and bike. */
export const MASS = 80;

/** Speed after dt seconds at this power on this slope (the road tangent's y). Descents count half,
 *  and above 54 km/h the rider feathers the brakes, so speed does not run away downhill. */
export function speedFor(watts: number, slope: number, v: number, dt: number): number {
  const s = slope > 0 ? slope : slope * 0.5, brake = v > 15 ? MASS * 0.5 * (v - 15) : 0;
  const force = watts / Math.max(v, 2) - MASS * 9.81 * (s + 0.004) - 0.5 * 1.2 * 0.32 * v * v - brake;
  return Math.max(0.5, v + force / MASS * dt);
}

/** The parts of the ride state the physics moves. */
export interface Motion { power: number; target: number; v: number; dist: number; time: number; work: number; climb: number; stopped: boolean }

/** One physics step: power eases toward the target, speed follows, and the totals count while riding.
 *  scenery: drift at a steady 18 km/h whatever the gradient. speed: a course's own speed model in place of speedFor (the downhill). */
export function step(st: Motion, dt: number, input: { slope: number; scenery: boolean; speed?: ((v: number) => number) | null }): void {
  st.power += (st.target - st.power) * Math.min(1, dt * 3);
  const v = st.v;
  st.v = input.speed ? input.speed(v) : speedFor(st.power, input.slope, v, dt);
  if (input.scenery) st.v = v + (5 - v) * Math.min(1, dt);
  if (st.stopped) st.v = Math.max(0, v - 5 * dt);          // roll to a halt; nothing counts while stopped
  else {
    st.dist += st.v * dt; st.time += dt; st.work += st.power * dt;
    if (input.slope > 0) st.climb += input.slope * st.v * dt;
  }
}
