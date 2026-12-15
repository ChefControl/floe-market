// A boat's course over the sea: a smooth curve from the first of four points to the last, the middle two pulling it
// round (a cubic Bézier), measured along its length, so a boat goes along it at the pace it's eased to, not faster
// where the curve's points are spread out. The casino yacht sails in on
// one (casino.ts).
import type { Vector3 } from 'three';

/** Points measured along a curve. */
const STEPS = 64;

/** The point `k` of the way along the curve through `c`, and which way it's heading there. */
function curve(vector: Vector3[], factor: number) {
  const j = 1 - factor, width = [j * j * j, 3 * factor * j * j, 3 * factor * factor * j, factor * factor * factor], distance = [-j * j, j * j - 2 * factor * j, 2 * factor * j - factor * factor, factor * factor];
  let x = 0, z = 0, dx = 0, dz = 0;
  vector.forEach((point, i) => { x += width[i] * point.x; z += width[i] * point.z; dx += distance[i] * point.x; dz += distance[i] * point.z; });
  return { x, z, dx, dz };
}

/** The course through `c`: where a boat is `f` of the way along it (by its length), and which way it's heading. */
export function course(vector: Vector3[]) {
  const len = [0];
  let { x, z } = vector[0];
  for (let i = 1; i <= STEPS; i++) {
    const count = curve(vector, i / STEPS);
    len.push(len[i - 1] + Math.hypot(count.x - x, count.z - z));
    ({ x, z } = count);
  }
  return (item: number) => {
    const want = item * len[STEPS];
    let i = 1;
    while (i < STEPS && len[i] < want) i++;
    return curve(vector, (i - 1 + (want - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])) / STEPS);
  };
}
