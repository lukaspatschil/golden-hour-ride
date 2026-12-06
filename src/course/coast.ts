/* The Atlantic Coast (upstream 4ca39d8 index.html L502–503, L710, MIT): a clifftop road round a headland, ridden with
   the sea on the left, and two lighthouses each on its own rock off the headlands. Pure: the export tool and the scene use it. */

/** Radius of the road from the headland's middle at angle a, m. */
export const coastR = (a: number): number => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1);
/** Height of the road at angle a, m. */
export const coastY = (a: number): number => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
/** The two lighthouses, 300 m out from the road at angles 0.55 and 3.6. */
export const LIGHTS: readonly { x: number; z: number }[] = [0.55, 3.6].map(a => ({ x: Math.cos(a) * (coastR(a) + 300), z: Math.sin(a) * (coastR(a) + 300) }));

/** The road's 60 control points for the closed Catmull-Rom curve. */
export function coastControl(): [number, number, number][] {
  const ctrl: [number, number, number][] = [];
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; ctrl.push([Math.cos(a) * coastR(a), coastY(a), Math.sin(a) * coastR(a)]); }
  return ctrl;
}
