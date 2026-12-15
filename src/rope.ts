// A rope that hangs like one: a thin tube laid along a curve between its two ends, and laid again whenever they move.
// It sags in the middle by as much as it's given, a wave can run along it (a line whipping out, or twanging as it takes
// the strain), and it never hangs lower than the floor under it. The fishing lines are drawn with it (fishing.ts, the
// auto harpoon's in machines.ts).
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { shade } from './kit';

/** How many lengths it's cut into, and how many sides it has. */
const SEGS = 14, SIDES = 5;
const RINGS = SEGS + 1;

const vector = new Vector3(), side = new Vector3(), up = new Vector3(), vector2 = new Vector3(), n1 = new Vector3(), n2 = new Vector3();
const UP = new Vector3(0, 1, 0), vector3 = new Vector3(1, 0, 0);
const line = new Float32Array(RINGS * 3);

export interface Hang {
  /** How far its middle hangs under the straight line between its ends. */
  sag?: number;
  /** A wave along it: how far it swings off the line, how many times over its length (0: one bow, end to end), and
   *  where in its swing it is (radians). */
  wave?: number;
  waves?: number;
  phase?: number;
  /** The lowest it may hang at (x, z): the water, the dock's boards. */
  floor?: (x: number, z: number) => number;
}

/** How far a rope hangs in the middle with `slack` more of it than the `span` between its ends (a shallow curve's). */
export const sagOf = (span: number, slack: number) => Math.sqrt(Math.max(0, 0.375 * span * slack));

/**
 * A rope's shape, `r` thick: make it inside `quietly` (kit.ts). With `strands`, it's painted in two shades that wind
 * round it like a twisted rope's (for render.ts' `painted`); without, it's left plain for a material's own colour.
 */
export function ropeGeometry(radius: number, strands?: number) {
  const geometry = new BufferGeometry(), index: number[] = [];
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3));
  if (strands !== undefined) {
    const col = new Uint8Array(RINGS * SIDES * 3), dark = shade(strands, 0.78);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) {
      // (each ring's turned a little on from the last, lay(), so a side's stripe winds round)
      const color = j < 2 ? dark : strands, object = (i * SIDES + j) * 3;
      col[object] = color >> 16 & 255; col[object + 1] = color >> 8 & 255; col[object + 2] = color & 255;
    }
    geometry.setAttribute('color', new BufferAttribute(col, 3, true));
  }
  for (let i = 0; i < SEGS; i++) for (let j = 0; j < SIDES; j++) {
    const first = i * SIDES + j, second = i * SIDES + (j + 1) % SIDES, color2 = first + SIDES, entry = second + SIDES;
    index.push(first, color2, second, second, color2, entry);
  }
  geometry.setIndex(index);
  geometry.userData.r = radius;
  return geometry;
}

/** Lays the rope `g` (a `ropeGeometry`) from `from` to `to`, hanging as `h` says. */
export function lay({ geometry, from, to, hang = {} }: { geometry: BufferGeometry; from: Vector3; to: Vector3; hang?: Hang }) {
  const pos = geometry.attributes.position as BufferAttribute, nor = geometry.attributes.normal as BufferAttribute;
  const values = pos.array as Float32Array, values2 = nor.array as Float32Array, radius = Number(geometry.userData.r);
  vector.subVectors(to, from);
  // the wave swings across the line and, half as far, up and down
  side.crossVectors(vector, UP);
  if (side.lengthSq() < 1e-8) side.copy(vector3); else side.normalize();
  up.crossVectors(side, vector).normalize();
  const sag = hang.sag ?? 0, wave = hang.wave ?? 0, waves = hang.waves ?? 0, phase = hang.phase ?? 0;
  for (let i = 0; i < RINGS; i++) {
    const progress = i / SEGS, bow = Math.sin(progress * Math.PI), width = wave ? wave * bow * Math.sin(progress * waves * Math.PI * 2 - phase) : 0;
    const x = from.x + vector.x * progress + side.x * width + up.x * width * 0.5, z = from.z + vector.z * progress + side.z * width + up.z * width * 0.5;
    let y = from.y + vector.y * progress - sag * 4 * progress * (1 - progress) + side.y * width + up.y * width * 0.5;
    if (hang.floor && i && i < SEGS) y = Math.max(y, hang.floor(x, z));
    line[i * 3] = x; line[i * 3 + 1] = y; line[i * 3 + 2] = z;
  }
  for (let i = 0; i < RINGS; i++) {
    const first = Math.max(0, i - 1) * 3, second = Math.min(SEGS, i + 1) * 3, object = i * 3;
    vector2.set(line[second] - line[first], line[second + 1] - line[first + 1], line[second + 2] - line[first + 2]);
    n1.crossVectors(vector2, UP);
    if (n1.lengthSq() < 1e-10) n1.copy(vector3); else n1.normalize();
    n2.crossVectors(vector2, n1).normalize();
    for (let j = 0; j < SIDES; j++) {
      const th = (j / SIDES + i * 0.11) * Math.PI * 2, cosine = Math.cos(th), sine = Math.sin(th), value = (i * SIDES + j) * 3;
      const nx = n1.x * cosine + n2.x * sine, ny = n1.y * cosine + n2.y * sine, nz = n1.z * cosine + n2.z * sine;
      values[value] = line[object] + nx * radius; values[value + 1] = line[object + 1] + ny * radius; values[value + 2] = line[object + 2] + nz * radius;
      values2[value] = nx; values2[value + 1] = ny; values2[value + 2] = nz;
    }
  }
  pos.needsUpdate = nor.needsUpdate = true;
}
