// The countryside's props on High graphics (graphics.ts), built with the kit (kit.ts) the way the people are: the pines'
// rounded, drooping tiers and the bushes, the roads' kerbs, her house and its yard, the presents at her door and the
// tutorial's gold arrow. Each builds a `Build` around its own middle (or base); the module that owns the prop puts it in
// place beside its Low version. Call these inside `quietly` (kit.ts), so building them never touches the game's luck.
import {
  BufferAttribute, type BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry,
  Matrix4, Quaternion, RingGeometry, Shape, TorusGeometry, Vector2, Vector3,
} from 'three';
import { at, Build, K, quietly, rbox, shade, tube } from './kit';
import type { Part } from './render';

const SNOW = 0xFFFFFF;

// ---------- shapes ----------
/**
 * A shape turned on a lathe from `profile` ([radius, y] pairs, from the bottom up so it faces outward), its outer edge
 * rippled into `lumps` tufts that stick out and droop a little (`out`, `droop`), more the further out they are past
 * `from`. Its normals are smoothed across the seam, so it reads as one rounded thing.
 */
function turned({ profile, seg, lumps = 0, out = 0, droop = 0, from = 0.45 }: { profile: [number, number][]; seg: number; lumps?: number; out?: number; droop?: number; from?: number }) {
  const geometry = new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), seg);
  const position2 = geometry.attributes.position;
  if (lumps) {
    for (let i = 0; i < position2.count; i++) {
      const x = position2.getX(i), z = position2.getZ(i), distance = Math.hypot(x, z);
      if (distance < 1e-6) continue;
      const wave = Math.cos(lumps * Math.atan2(x, z)), factor = Math.max(0, Math.min(1, (distance - from) / (1 - from))) ** 1.5;
      const scale2 = 1 + out * wave * factor;
      position2.setXYZ(i, x * scale2, position2.getY(i) - droop * (1 + wave) / 2 * factor, z * scale2);
    }
  }
  geometry.computeVertexNormals();
  // the lathe's first and last columns are the same points: share their normals so the seam doesn't show
  const normal2 = geometry.attributes.normal, count2 = profile.length, vector = new Vector3(), vector2 = new Vector3();
  for (let j = 0; j < count2; j++) {
    const first = j, second = seg * count2 + j;
    vector.fromBufferAttribute(normal2, first).add(vector2.fromBufferAttribute(normal2, second)).normalize();
    normal2.setXYZ(first, vector.x, vector.y, vector.z); normal2.setXYZ(second, vector.x, vector.y, vector.z);
  }
  return geometry;
}

const rotation = new Quaternion(), angles = new Euler(), p3 = new Vector3(), s3 = new Vector3();
/** Where a `bake` part (render.ts) puts its shape, as a matrix. */
export const partMatrix = (part: Part) => new Matrix4().compose(
  p3.set(...part.at), rotation.setFromEuler(angles.set(...(part.rot ?? [0, 0, 0]))), s3.set(...(part.scale ?? [1, 1, 1])));

// ---------- the pines ----------
// Each shape is made the size of the Low tree's (render.ts G.cone and G.cyl, a unit tall and a unit across, about their
// middle), so the High tree is built from the very same parts, moved and sized the same.
const TUFTS = 6;
const PINE = quietly(() => ({
  /** A tier of branches: rounded, its edge in six drooping tufts, hollow underneath. */
  tier: turned({ profile: [[0.2, -0.42], [0.86, -0.56], [1.0, -0.47], [0.62, -0.08], [0, 0.52]], seg: TUFTS * 2, lumps: TUFTS, out: 0.1, droop: 0.08 }),
  /** The snow on a tier (blossom, leaves or gold out of winter): a cushion over its top, in lumps over its tufts. */
  drift: turned({ profile: [[0.6, -0.24], [0.8, -0.3], [0.7, -0.15], [0.32, 0.26], [0, 0.575]], seg: TUFTS * 2, lumps: TUFTS, out: 0.1, droop: 0.08 }),
  /** The trunk, flaring out where it meets the ground, and running up into the tiers. */
  trunk: turned({ profile: [[1.5, -0.5], [1.05, -0.35], [0.9, 0.1], [0.8, 0.9]], seg: 6 }),
  /** A softer ball than the kit's, for bushes. */
  lump: new IcosahedronGeometry(1, 1),
}));
/** The middle tier is turned half a tuft, so its tufts sit between the ones above and below it. */
const STAGGER = new Matrix4().makeRotationY(Math.PI / TUFTS);

/** A pine's tier (a part of the Low tree's needles), and the drift on it. `stagger`: the middle tier. */
export function pineTier({ needles, drift, part, stagger }: { needles: Build; drift: Build; part: Part; stagger: boolean }) {
  const matrix = partMatrix(part);
  if (stagger) matrix.multiply(STAGGER);
  needles.pieces.push({ geo: PINE.tier, c: 0xFFFFFF, m: matrix });
  drift.pieces.push({ geo: PINE.drift, c: 0xFFFFFF, m: matrix });
}
/** A pine's trunk (the Low tree's trunk part), flared at its foot, with roots showing. */
export function pineTrunk(build: Build, part: Part) {
  const build2 = new Build(), bark = 0x7A5236;
  build2.add({ geo: PINE.trunk, color: bark, x: 0, y: 0, z: 0 });
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.1 + 0.4;
    build2.add({ geo: K.dot, color: shade(bark, 0.88), x: Math.sin(angle) * 1.15, y: -0.48, z: Math.cos(angle) * 1.15, rot: [0, angle, 0], scale: [0.5, 0.09, 0.75] });
  }
  build.addAll(build2, partMatrix(part));
}
const BUSH: [x: number, y: number, z: number, radius: number][] = [
  [0, 0.05, 0, 0.85],
  ...[0, 1, 2].map(i => [Math.sin(i * 2.1) * 0.55, 0.02, Math.cos(i * 2.1) * 0.55, 0.55 - (i % 2) * 0.06] as [number, number, number, number]),
];
/**
 * A bush (the Low snow mound, a part sized like a ball half in the ground): a cluster of soft lumps. It's the mounds'
 * material, so it's a drift of snow in winter.
 */
export function bush(build: Build, part: Part) {
  const matrix = partMatrix(part), build2 = new Build();
  // turned by where it stands, so they don't all look alike
  const ry = (part.at[0] * 1.7 + part.at[2] * 2.3) % (Math.PI * 2);
  for (const [x, y, z, radius] of BUSH) {
    const cosine = Math.cos(ry), sine = Math.sin(ry);
    build2.add({ geo: PINE.lump, color: 0xFFFFFF, x: x * cosine + z * sine, y, z: z * cosine - x * sine, rot: null, scale: radius });
  }
  build.addAll(build2, matrix);
}

// ---------- the roads ----------
/**
 * A road `len` long (along z) and `half` wide either side of its middle, on High: rounded asphalt, a kerb along each
 * edge, white edge lines and rounded centre dashes (where the Low ones are). The kerbs stop either side of `gaps`
 * (crossings, by z). Returns the road and the winter's snow, ploughed up against the kerbs.
 */
export function road(len: number, half: number, gaps: number[]) {
  const build = new Build(), snow = new Build(), tar = 0x6B7785, kerb = 0xB4BEC8;
  build.add({ geo: rbox({ width: half * 2, height: 0.04, depth: len, radius: 0.015 }), color: tar, x: 0, y: -0.015, z: 0 });
  for (let z = -64; z < 64; z += 2.2) build.add({ geo: rbox({ width: 0.12, height: 0.012, depth: 0.9, radius: 0.005 }), color: 0xE8EEF2, x: 0, y: 0.007, z });
  // stretches between the crossings
  const cuts = [-len / 2, ...gaps.flatMap(gap => [gap - 0.85, gap + 0.85]), len / 2];
  for (let index = 0; index + 1 < cuts.length; index += 2) {
    const z0 = cuts[index], z1 = cuts[index + 1], left = z1 - z0, zm = (z0 + z1) / 2;
    for (const scale2 of [-1, 1]) {
      build.add({ geo: rbox({ width: 0.14, height: 0.06, depth: left, radius: 0.025 }), color: kerb, x: scale2 * (half - 0.07), y: 0.02, z: zm });
      build.add({ geo: rbox({ width: 0.05, height: 0.008, depth: left, radius: 0.003 }), color: 0xE8EEF2, x: scale2 * (half - 0.26), y: 0.006, z: zm });
      snow.add({ geo: rbox({ width: 0.22, height: 0.05, depth: left - 0.2, radius: 0.025 }), color: SNOW, x: scale2 * (half - 0.1), y: 0.05, z: zm });
    }
  }
  return { road: build, snow };
}

// ---------- her house ----------
export const WALL = 0xE7B3AC, TRIM = 0xF6EEEA, FASCIA = 0x8E4B45, TILE = 0xB0574F, DOOR = 0x8E2B2B, SHUTTER = 0x9C5A50;
const IRON = 0x2C3A47;

/** What a High prop of the house is made of: the shapes that cast shadows, small trims that don't, the lit glass and winter's snow. */
export interface Lit { body: Build; trim: Build; glow: Build; snow: Build }
const lit = (): Lit => ({ body: new Build(), trim: new Build(), glow: new Build(), snow: new Build() });
/** Adds one Lit's builds to another's, moved by `m`. */
function place(to: Lit, from: Lit, matrix: Matrix4) {
  to.body.addAll(from.body, matrix); to.trim.addAll(from.trim, matrix); to.glow.addAll(from.glow, matrix); to.snow.addAll(from.snow, matrix);
}

/**
 * A window `w` wide and `h` tall in a wall that faces -x (its face at x = 0, its middle at 0, 0): a white frame and
 * glazing bars over the lit glass, a sill with snow on it in winter, and louvred shutters `sh` wide each side.
 */
function framed(width: number, height2: number, sh: number) {
  const lit2 = lit(), item = 0.08;
  lit2.glow.add({ geo: rbox({ width: 0.03, height: height2 - 0.1, depth: width - 0.1, radius: 0.01 }), color: 0, x: -0.02, y: 0, z: 0 });
  for (const scale2 of [-1, 1]) {
    lit2.trim.add({ geo: rbox({ width: 0.08, height: height2, depth: item, radius: 0.02 }), color: TRIM, x: -0.04, y: 0, z: scale2 * (width / 2 - item / 2) });
    lit2.trim.add({ geo: rbox({ width: 0.08, height: item, depth: width, radius: 0.02 }), color: TRIM, x: -0.04, y: scale2 * (height2 / 2 - item / 2), z: 0 });
  }
  lit2.trim.add({ geo: rbox({ width: 0.04, height: height2 - 0.1, depth: 0.045, radius: 0.012 }), color: TRIM, x: -0.05, y: 0, z: 0 });
  lit2.trim.add({ geo: rbox({ width: 0.04, height: 0.045, depth: width - 0.1, radius: 0.012 }), color: TRIM, x: -0.05, y: 0.03, z: 0 });
  lit2.body.add({ geo: rbox({ width: 0.15, height: 0.06, depth: width + 0.16, radius: 0.02 }), color: TRIM, x: -0.075, y: -height2 / 2 - 0.03, z: 0 });
  lit2.snow.add({ geo: rbox({ width: 0.13, height: 0.05, depth: width + 0.1, radius: 0.024 }), color: SNOW, x: -0.08, y: -height2 / 2 + 0.02, z: 0 });
  if (sh > 0) {
    for (const scale3 of [-1, 1]) {
      const z = scale3 * (width / 2 + sh / 2 + 0.01);
      lit2.body.add({ geo: rbox({ width: 0.04, height: height2, depth: sh, radius: 0.015 }), color: SHUTTER, x: -0.025, y: 0, z });
      for (let index = 0; index < 5; index++) lit2.trim.add({ geo: rbox({ width: 0.02, height: 0.03, depth: sh - 0.08, radius: 0.008 }), color: shade(SHUTTER, 0.8), x: -0.05, y: -height2 / 2 + 0.16 + index * (height2 - 0.32) / 4, z });
    }
  }
  return lit2;
}

/**
 * Her house on High, `w` wide (x, its front at -w/2 facing west), `d` deep and its walls `h` tall, about the middle of
 * its floor: lap siding over a plinth, white corner boards and window frames, louvred shutters, a panelled door with a
 * frame, knob and step, a lantern by the door, a tiled gable roof with eaves, a ridge and barge boards, the chimney
 * with a cap and a pot, and the round attic window. The lit glass is laid exactly where the Low windows' glow is.
 */
export function house({ width, depth: distance, height: height2, chimney }: { width: number; depth: number; height: number; chimney: [x: number, z: number] }) {
  const lit2 = lit(), { body, trim, snow } = lit2, x0 = -width / 2;
  body.add({ geo: rbox({ width, height: height2, depth: distance, radius: 0.05 }), color: WALL, x: 0, y: height2 / 2, z: 0 });
  body.add({ geo: rbox({ width: width + 0.08, height: 0.22, depth: distance + 0.08, radius: 0.03 }), color: shade(WALL, 0.78), x: 0, y: 0.11, z: 0 });
  // the openings in each wall (where they are along it, how wide, from and to what height), to run the siding round
  const front = [[0, 0.62, 0, 1.95], [-1.65, 0.62, 0.8, 1.9], [1.65, 0.62, 0.8, 1.9]];
  const side = [[-0.85, 0.62, 0.8, 1.9], [0.85, 0.62, 0.8, 1.9]];
  const lap = shade(WALL, 0.93);
  for (let y = 0.36; y < height2 - 0.1; y += 0.22) {
    for (const [wall, holes, len] of [[0, front, distance], [1, [], distance], [2, [], width], [3, side, width]] as [number, number[][], number][]) {
      const cuts: [number, number][] = [[-len / 2 + 0.06, len / 2 - 0.06]];
      for (const [color, hw, y0, y1] of holes) {
        if (y < y0 || y > y1) continue;
        const i = cuts.findIndex(([first, second]) => color > first && color < second);
        if (i < 0) continue;
        const [first, second] = cuts[i];
        cuts.splice(i, 1, [first, color - hw], [color + hw, second]);
      }
      for (const [first2, second2] of cuts) {
        if (second2 - first2 < 0.05) continue;
        const left = +(second2 - first2).toFixed(3), model = (first2 + second2) / 2;
        if (wall < 2) trim.add({ geo: rbox({ width: 0.025, height: 0.04, depth: left, radius: 0.012 }), color: lap, x: (wall ? 1 : -1) * (width / 2 + 0.005), y, z: model });
        else trim.add({ geo: rbox({ width: left, height: 0.04, depth: 0.025, radius: 0.012 }), color: lap, x: model, y, z: (wall === 3 ? 1 : -1) * (distance / 2 + 0.005) });
      }
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.add({ geo: rbox({ width: 0.1, height: height2 - 0.2, depth: 0.1, radius: 0.03 }), color: TRIM, x: sx * width / 2, y: height2 / 2 + 0.1, z: sz * distance / 2 });

  // the roof: a gable end in the walls' colour, tiled slopes with eaves, a ridge and barge boards; snow on it in winter
  const span = width / 2 + 0.35, rise = 1.6, slope = Math.hypot(span, rise), angle = Math.atan2(rise, span), deep = distance + 0.5;
  const gable = new Shape();
  gable.moveTo(-span + 0.05, 0); gable.lineTo(0, rise - 0.04); gable.lineTo(span - 0.05, 0); gable.closePath();
  const gableGeo = new ExtrudeGeometry(gable, { depth: deep - 0.04, bevelEnabled: false });
  gableGeo.translate(0, 0, -(deep - 0.04) / 2);
  body.add({ geo: gableGeo, color: WALL, x: 0, y: height2, z: 0 });
  body.add({ geo: rbox({ width: width + 0.75, height: 0.12, depth: distance + 0.55, radius: 0.03 }), color: FASCIA, x: 0, y: height2 + 0.02, z: 0 });
  const time = 0.1, len = slope + 0.14, rows = 6;
  for (const scale2 of [-1, 1]) {
    // along the slope (down it) and out of it
    const dx = scale2 * Math.cos(angle), dy = -Math.sin(angle), nx = scale2 * Math.sin(angle), ny = Math.cos(angle), rz = -scale2 * angle;
    const mx = scale2 * span / 2 + dx * 0.07, my = height2 + rise / 2 + dy * 0.07;
    body.add({ geo: rbox({ width: len, height: time, depth: deep + 0.1, radius: 0.03 }), color: FASCIA, x: mx + nx * time / 2, y: my + ny * time / 2, z: 0, rot: [0, 0, rz] });
    // rows of tiles, each lapping over the one below it, its bottom edge standing proud, their joints staggered
    const tw = (deep + 0.06) / 11;
    for (let row = 0; row < rows; row++) {
      const along = -len / 2 + (row + 0.5) * len / rows, lift = time + 0.035, z0 = -(deep + 0.06) / 2;
      for (let index = 0; index < 12; index++) {
        const a0 = Math.max(z0, z0 + (index - (row % 2) * 0.5) * tw), a1 = Math.min(-z0, z0 + (index + 1 - (row % 2) * 0.5) * tw);
        if (a1 - a0 < 0.05) continue;
        body.add({ geo: rbox({ width: len / rows + 0.06, height: 0.05, depth: +(a1 - a0 - 0.025).toFixed(3), radius: 0.022 }), color: row % 2 ? TILE : shade(TILE, 1.05),
          x: mx + dx * along + nx * lift, y: my + dy * along + ny * lift, z: (a0 + a1) / 2, rot: [0, 0, rz + scale2 * 0.06] });
      }
    }
    snow.add({ geo: rbox({ width: len - 0.08, height: 0.09, depth: deep, radius: 0.04 }), color: SNOW, x: mx + nx * (time + 0.1), y: my + ny * (time + 0.1), z: 0, rot: [0, 0, rz] });
    for (let z = -deep / 2 + 0.25; z < deep / 2 - 0.1; z += 0.42) {
      snow.add({ geo: K.ball, color: SNOW, x: mx + dx * (len / 2 - 0.05) + nx * (time + 0.08), y: my + dy * (len / 2 - 0.05) + ny * (time + 0.08), z,
        rot: [0, 0, rz], scale: [0.12, 0.07, 0.24] });
    }
    for (const sz of [-1, 1]) {
      trim.add({ geo: rbox({ width: len, height: 0.15, depth: 0.06, radius: 0.025 }), color: FASCIA, x: mx + nx * 0.01, y: my + ny * 0.01, z: sz * (deep / 2 + 0.04), rot: [0, 0, rz] });
    }
  }
  body.add({ geo: tube({ top: 0.09, bottom: 0.09, height: deep + 0.16, sides: 8 }), color: shade(FASCIA, 0.9), x: 0, y: height2 + rise + 0.16, z: 0, rot: [Math.PI / 2, 0, 0] });
  snow.add({ geo: tube({ top: 0.1, bottom: 0.1, height: deep + 0.06, sides: 8 }), color: SNOW, x: 0, y: height2 + rise + 0.22, z: 0, rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.75] });

  // the chimney: brick courses, a cap and a pot
  const [cx, cz] = chimney, brick = 0x9C5A50;
  body.add({ geo: rbox({ width: 0.5, height: 1.1, depth: 0.5, radius: 0.03 }), color: brick, x: cx, y: height2 + 1.1, z: cz });
  for (let y = height2 + 1.22; y < height2 + 1.6; y += 0.13) trim.add({ geo: rbox({ width: 0.52, height: 0.022, depth: 0.52, radius: 0.008 }), color: shade(brick, 0.82), x: cx, y, z: cz });
  body.add({ geo: rbox({ width: 0.64, height: 0.08, depth: 0.64, radius: 0.025 }), color: shade(brick, 0.68), x: cx, y: height2 + 1.69, z: cz });
  body.add({ geo: tube({ top: 0.08, bottom: 0.1, height: 0.18, sides: 8 }), color: 0x7E4A3E, x: cx + 0.08, y: height2 + 1.82, z: cz });
  trim.add({ geo: K.dome, color: 0x2A1E1A, x: cx + 0.08, y: height2 + 1.905, z: cz, rot: null, scale: [0.065, 0.01, 0.065] });
  snow.add({ geo: rbox({ width: 0.6, height: 0.06, depth: 0.6, radius: 0.025 }), color: SNOW, x: cx, y: height2 + 1.75, z: cz });

  // the door on the front: a frame with a little hood, raised panels, a brass knob and a stone step
  trim.add({ geo: rbox({ width: 0.06, height: 1.75, depth: 0.95, radius: 0.02 }), color: DOOR, x: x0 - 0.03, y: 0.88, z: 0 });
  for (const y of [0.45, 1.25]) for (const z of [-0.2, 0.2]) trim.add({ geo: rbox({ width: 0.025, height: 0.6, depth: 0.3, radius: 0.012 }), color: shade(DOOR, 1.12), x: x0 - 0.065, y, z });
  for (const scale3 of [-1, 1]) body.add({ geo: rbox({ width: 0.09, height: 1.86, depth: 0.09, radius: 0.025 }), color: TRIM, x: x0 - 0.04, y: 0.93, z: scale3 * 0.52 });
  body.add({ geo: rbox({ width: 0.14, height: 0.1, depth: 1.24, radius: 0.03 }), color: TRIM, x: x0 - 0.05, y: 1.86, z: 0 });
  body.add({ geo: rbox({ width: 0.22, height: 0.05, depth: 1.22, radius: 0.02 }), color: FASCIA, x: x0 - 0.09, y: 1.94, z: 0 });
  snow.add({ geo: rbox({ width: 0.2, height: 0.05, depth: 1.16, radius: 0.022 }), color: SNOW, x: x0 - 0.09, y: 1.98, z: 0 });
  trim.add({ geo: rbox({ width: 0.015, height: 0.14, depth: 0.06, radius: 0.008 }), color: 0xC9A23E, x: x0 - 0.065, y: 0.85, z: -0.32 });
  trim.add({ geo: K.ball, color: 0xF2C14E, x: x0 - 0.1, y: 0.85, z: -0.32, rot: null, scale: 0.045 });
  body.add({ geo: rbox({ width: 0.34, height: 0.12, depth: 1.2, radius: 0.035 }), color: 0xB4ADA6, x: x0 - 0.17, y: 0.06, z: 0 });

  // the windows: two on the front, her bedroom's two on the side toward the camera (+z), and the attic's round one
  for (const z of [-1.65, 1.65]) place(lit2, framed(1.05, 0.95, 0.34), at({ x: x0, y: 1.35, z }));
  for (const x of [-0.85, 0.85]) place(lit2, framed(1.05, 0.95, 0.27), at({ x, y: 1.35, z: distance / 2, ry: Math.PI / 2 }));
  const az = deep / 2, ay = height2 + 0.55;
  lit2.glow.add({ geo: tube({ top: 0.3, bottom: 0.3, height: 0.04, sides: 16 }), color: 0, x: 0, y: ay, z: az, rot: [Math.PI / 2, 0, 0] });
  trim.add({ geo: new TorusGeometry(0.32, 0.05, 6, 18), color: TRIM, x: 0, y: ay, z: az + 0.02 });
  trim.add({ geo: rbox({ width: 0.6, height: 0.04, depth: 0.04, radius: 0.012 }), color: TRIM, x: 0, y: ay, z: az + 0.03 });
  trim.add({ geo: rbox({ width: 0.04, height: 0.6, depth: 0.04, radius: 0.012 }), color: TRIM, x: 0, y: ay, z: az + 0.03 });

  // the lantern by the door
  const lx = x0 - 0.12, ly = 1.95, lz = 0.75;
  trim.add({ geo: rbox({ width: 0.14, height: 0.03, depth: 0.03, radius: 0.01 }), color: IRON, x: x0 - 0.06, y: ly + 0.1, z: lz });
  lit2.glow.add({ geo: tube({ top: 0.065, bottom: 0.065, height: 0.15, sides: 6 }), color: 0, x: lx, y: ly, z: lz });
  trim.add({ geo: tube({ top: 0.02, bottom: 0.1, height: 0.07, sides: 6 }), color: IRON, x: lx, y: ly + 0.11, z: lz });
  trim.add({ geo: tube({ top: 0.075, bottom: 0.05, height: 0.03, sides: 6 }), color: IRON, x: lx, y: ly - 0.09, z: lz });
  for (let i = 0; i < 6; i++) {
    const angle2 = i * Math.PI / 3 + Math.PI / 6;
    trim.add({ geo: rbox({ width: 0.012, height: 0.15, depth: 0.012, radius: 0.004 }), color: IRON, x: lx + Math.sin(angle2) * 0.066, y: ly, z: lz + Math.cos(angle2) * 0.066 });
  }
  trim.add({ geo: K.dot, color: IRON, x: lx, y: ly + 0.16, z: lz, rot: null, scale: 0.02 });
  snow.add({ geo: K.dome, color: SNOW, x: lx, y: ly + 0.13, z: lz, rot: null, scale: [0.085, 0.04, 0.085] });
  return lit2;
}

/** A picket's shape: a board with a rounded point, its edges softened, standing on its foot, facing ±z. */
const PICKET = quietly(() => {
  const shape = new Shape(), hw = 0.035;
  shape.moveTo(-hw, 0); shape.lineTo(hw, 0); shape.lineTo(hw, 0.5);
  shape.quadraticCurveTo(hw, 0.55, 0, 0.6); shape.quadraticCurveTo(-hw, 0.55, -hw, 0.5); shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 3 });
  geometry.translate(0, 0, -0.015);
  return geometry;
});
/**
 * Her picket fence on High: pointed, rounded pickets where the Low ones stand, two rails behind them, posts with ball
 * tops at the corners and either side of the gate, and snow along the rails in winter. `runs` are its straight
 * stretches, [x0, z0, x1, z1] in the order Low draws them, with the pickets along each; `posts` where the posts go;
 * `inward` which way the yard is from each run (the rails go on that side).
 */
export function picketFence(runs: { from: [number, number]; to: [number, number]; pickets: [number, number][]; inward: [number, number] }[], posts: [number, number][], y: number) {
  const build = new Build(), snow = new Build(), white = 0xFFFFFF;
  for (const run of runs) {
    const [x0, z0] = run.from, [x1, z1] = run.to, alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), distance = Math.hypot(x1 - x0, z1 - z0);
    const ry = alongX ? 0 : Math.PI / 2, ix = run.inward[0] * 0.045, iz = run.inward[1] * 0.045;
    for (const [px, pz] of run.pickets) build.add({ geo: PICKET, color: white, x: px, y, z: pz, rot: [0, ry, 0] });
    for (const ry2 of [0.22, 0.45]) {
      const geometry = alongX ? rbox({ width: distance, height: 0.06, depth: 0.035, radius: 0.012 }) : rbox({ width: 0.035, height: 0.06, depth: distance, radius: 0.012 });
      build.add({ geo: geometry, color: shade(white, 0.94), x: (x0 + x1) / 2 + ix, y: y + ry2, z: (z0 + z1) / 2 + iz });
    }
    const sg = alongX ? rbox({ width: distance - 0.04, height: 0.035, depth: 0.06, radius: 0.015 }) : rbox({ width: 0.06, height: 0.035, depth: distance - 0.04, radius: 0.015 });
    snow.add({ geo: sg, color: SNOW, x: (x0 + x1) / 2 + ix, y: y + 0.49, z: (z0 + z1) / 2 + iz });
  }
  for (const [px, pz] of posts) {
    build.add({ geo: rbox({ width: 0.1, height: 0.66, depth: 0.1, radius: 0.03 }), color: white, x: px, y: y + 0.33, z: pz });
    build.add({ geo: rbox({ width: 0.13, height: 0.04, depth: 0.13, radius: 0.015 }), color: shade(white, 0.92), x: px, y: y + 0.67, z: pz });
    build.add({ geo: K.ball, color: white, x: px, y: y + 0.73, z: pz, rot: null, scale: 0.055 });
    snow.add({ geo: K.dome, color: SNOW, x: px, y: y + 0.765, z: pz, rot: null, scale: [0.06, 0.035, 0.06] });
  }
  return { fence: build, snow };
}

/** A quarter circle of iron, from straight down round to +z (about its middle, a unit across), to brace an arm. */
const SCROLL = quietly(() => new TorusGeometry(1, 0.11, 4, 8, Math.PI / 2));
const BRACE = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(
  new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0))).toArray().slice(0, 3) as [number, number, number];
/**
 * The street lamp on High, about the foot of its post: a stepped base, a fluted post with collars, a scrolled arm
 * reaching `reach` along +z, and a lantern hanging from it, its glass lit (where the Low bulb glows, `bulb` up).
 */
export function streetLamp(height: number, reach: number, bulb: number) {
  const lit2 = lit(), { body, trim, snow } = lit2;
  body.add({ geo: rbox({ width: 0.3, height: 0.1, depth: 0.3, radius: 0.03 }), color: IRON, x: 0, y: 0.05, z: 0 });
  body.add({ geo: tube({ top: 0.08, bottom: 0.13, height: 0.25, sides: 8 }), color: IRON, x: 0, y: 0.22, z: 0 });
  body.add({ geo: tube({ top: 0.05, bottom: 0.065, height: height - 0.3, sides: 8 }), color: IRON, x: 0, y: 0.3 + (height - 0.3) / 2, z: 0 });
  for (const y of [0.36, height - 0.55]) trim.add({ geo: K.ring, color: shade(IRON, 1.25), x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.075, 0.075, 0.3] });
  body.add({ geo: K.ball, color: IRON, x: 0, y: height + 0.04, z: 0, rot: null, scale: 0.07 });
  trim.add({ geo: K.dot, color: IRON, x: 0, y: height + 0.13, z: 0, rot: null, scale: 0.03 });
  // the arm, and a scroll under it bracing it to the post
  body.add({ geo: tube({ top: 0.03, bottom: 0.03, height: reach, sides: 6 }), color: IRON, x: 0, y: height, z: reach / 2, rot: [Math.PI / 2, 0, 0] });
  trim.add({ geo: SCROLL, color: IRON, x: 0, y: height, z: 0, rot: BRACE, scale: [0.16, 0.16, 0.18] });
  // the lantern hanging from the arm's end: a hood, its glass, the frame round it and a finial under it
  const ly = bulb - 0.1;
  body.add({ geo: tube({ top: 0.03, bottom: 0.17, height: 0.1, sides: 8 }), color: IRON, x: 0, y: ly + 0.13, z: reach });
  lit2.glow.add({ geo: tube({ top: 0.12, bottom: 0.085, height: 0.17, sides: 8 }), color: 0, x: 0, y: ly - 0.01, z: reach });
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + Math.PI / 4;
    trim.add({ geo: rbox({ width: 0.014, height: 0.18, depth: 0.014, radius: 0.005 }), color: IRON, x: Math.sin(angle) * 0.105, y: ly - 0.01, z: reach + Math.cos(angle) * 0.105, rot: [Math.cos(angle) * 0.2, 0, -Math.sin(angle) * 0.2] });
  }
  trim.add({ geo: tube({ top: 0.09, bottom: 0.05, height: 0.04, sides: 8 }), color: IRON, x: 0, y: ly - 0.11, z: reach });
  trim.add({ geo: K.dot, color: IRON, x: 0, y: ly - 0.15, z: reach, rot: null, scale: 0.025 });
  snow.add({ geo: K.dome, color: SNOW, x: 0, y: ly + 0.17, z: reach, rot: null, scale: [0.15, 0.06, 0.15] });
  snow.add({ geo: rbox({ width: 0.06, height: 0.03, depth: reach - 0.1, radius: 0.012 }), color: SNOW, x: 0, y: height + 0.035, z: reach / 2 });
  return lit2;
}

/** Half a log along z, its flat side down: the mailbox's rounded top. */
const ARCH = quietly(() => new CylinderGeometry(1, 1, 1, 10, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));
/**
 * Her mailbox on High, about the foot of its post: a rounded red box on a post with a bracket, its door toward -z
 * (the path) with a latch, and its flag up on the side.
 */
export function mailbox(top: number) {
  const lit2 = lit(), { body, trim, snow } = lit2, red = 0xD8394B, wood = 0x7A5236, y = top - 0.19;
  body.add({ geo: rbox({ width: 0.09, height: y - 0.07, depth: 0.09, radius: 0.025 }), color: wood, x: 0, y: (y - 0.07) / 2, z: 0 });
  body.add({ geo: rbox({ width: 0.2, height: 0.04, depth: 0.34, radius: 0.015 }), color: shade(wood, 0.9), x: 0, y: y - 0.1, z: 0 });
  for (const scale2 of [-1, 1]) trim.add({ geo: rbox({ width: 0.03, height: 0.12, depth: 0.03, radius: 0.01 }), color: shade(wood, 0.9), x: 0, y: y - 0.15, z: scale2 * 0.07, rot: [scale2 * 0.6, 0, 0] });
  body.add({ geo: rbox({ width: 0.24, height: 0.14, depth: 0.42, radius: 0.02 }), color: red, x: 0, y, z: 0 });
  body.add({ geo: ARCH, color: red, x: 0, y: y + 0.07, z: 0, rot: null, scale: [0.12, 0.12, 0.42] });
  trim.add({ geo: rbox({ width: 0.22, height: 0.12, depth: 0.02, radius: 0.008 }), color: shade(red, 0.85), x: 0, y: y + 0.02, z: -0.215 });
  trim.add({ geo: ARCH, color: shade(red, 0.85), x: 0, y: y + 0.07, z: -0.215, rot: null, scale: [0.11, 0.11, 0.02] });
  trim.add({ geo: K.dot, color: 0xE8EEF2, x: 0, y: y + 0.1, z: -0.23, rot: null, scale: 0.02 });
  trim.add({ geo: rbox({ width: 0.02, height: 0.2, depth: 0.025, radius: 0.008 }), color: 0xF2C14E, x: 0.13, y: y + 0.08, z: 0.08 });
  trim.add({ geo: rbox({ width: 0.02, height: 0.07, depth: 0.11, radius: 0.01 }), color: 0xF2C14E, x: 0.13, y: y + 0.15, z: 0.13 });
  trim.add({ geo: K.dot, color: shade(red, 0.7), x: 0.125, y, z: 0.08, rot: null, scale: 0.02 });
  snow.add({ geo: ARCH, color: SNOW, x: 0, y: y + 0.075, z: 0, rot: null, scale: [0.128, 0.13, 0.4] });
  return lit2;
}

/** Stones edging a path either side, from `x0` to `x1` (its middle at z = 0), `y` high: blocks, butted end to end. */
export function pathEdging({ x0, x1, half, y }: { x0: number; x1: number; half: number; y: number }) {
  const build = new Build(), count2 = Math.max(1, Math.round((x1 - x0) / 0.55)), left = (x1 - x0) / count2;
  for (const scale2 of [-1, 1]) {
    for (let i = 0; i < count2; i++) {
      build.add({ geo: rbox({ width: +(left - 0.04).toFixed(3), height: y + 0.03, depth: 0.1, radius: 0.03 }), color: (i + (scale2 > 0 ? 1 : 0)) % 2 ? 0xB9B2A8 : 0xA9A298,
        x: x0 + (i + 0.5) * left, y: (y + 0.03) / 2 - 0.02, z: scale2 * (half + 0.05) });
    }
  }
  return build;
}

// ---------- the presents ----------
/** A present `w` by `h` by `d`, about the middle of its bottom: a box with rounded edges, ribbon each way round, a bow with two loops and tails. */
export function present({ build, width, height: height2, depth: distance, wrap, ribbon, matrix }: { build: Build; width: number; height: number; depth: number; wrap: number; ribbon: number; matrix: Matrix4 }) {
  const point = new Build(), rib = 0.045, rd = shade(ribbon, 0.86);
  point.add({ geo: rbox({ width, height: height2, depth: distance, radius: 0.02 }), color: wrap, x: 0, y: height2 / 2, z: 0 });
  point.add({ geo: rbox({ width: width + 0.012, height: height2 + 0.012, depth: rib, radius: 0.01 }), color: ribbon, x: 0, y: height2 / 2, z: 0 });
  point.add({ geo: rbox({ width: rib, height: height2 + 0.012, depth: distance + 0.012, radius: 0.01 }), color: ribbon, x: 0, y: height2 / 2, z: 0 });
  for (const scale2 of [-1, 1]) {
    point.add({ geo: K.ring, color: ribbon, x: scale2 * 0.038, y: height2 + 0.03, z: 0, rot: [0, 0, scale2 * 0.55], scale: [0.036, 0.03, 0.17] });
    point.add({ geo: rbox({ width: 0.02, height: 0.005, depth: 0.07, radius: 0.002 }), color: rd, x: scale2 * 0.02, y: height2 + 0.008, z: scale2 * 0.035, rot: [0, scale2 * 0.5, 0] });
  }
  point.add({ geo: K.ball, color: rd, x: 0, y: height2 + 0.016, z: 0, rot: null, scale: [0.02, 0.016, 0.024] });
  build.addAll(point, matrix);
}

// ---------- the tutorial's arrow ----------
/**
 * The arrow on High, about its tip: a cut-gold point (eight facets, so its spin catches the light, as the Low cone's
 * do) with a rounded tip and a bead round its rim, on a round shaft with a domed top.
 */
export function guideArrow(gold: number) {
  const head = turned({ profile: [[0, 0], [0.05, 0.02], [0.12, 0.09], [0.3, 0.3], [0.41, 0.44], [0.4, 0.5], [0.3, 0.53], [0.15, 0.545]], seg: 8 })
    .toNonIndexed();
  head.computeVertexNormals();
  return new Build()
    .add({ geo: head, color: gold, x: 0, y: 0, z: 0 })
    .add({ geo: turned({ profile: [[0.15, 0.53], [0.15, 0.95], [0.11, 1.0], [0, 1.02]], seg: 16 }), color: gold, x: 0, y: 0, z: 0 })
    .add({ geo: K.ring, color: shade(gold, 0.88), x: 0, y: 0.475, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.4, 0.4, 0.3] })
    .add({ geo: K.ring, color: shade(gold, 0.88), x: 0, y: 0.56, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.155, 0.155, 0.25] });
}
/** The ring under the arrow on High: a gold band with soft edges, fading out inside and out (in its colours' alpha). */
export function softRing() {
  const geometry = new RingGeometry(0.94, 1.24, 48, 10), position2 = geometry.attributes.position, values = new Float32Array(position2.count * 4);
  for (let i = 0; i < position2.count; i++) {
    const distance = Math.hypot(position2.getX(i), position2.getY(i));
    // solid across the Low ring's band (1 to 1.14), fading to nothing either side
    const factor = distance < 1 ? (distance - 0.94) / 0.06 : distance > 1.14 ? 1 - (distance - 1.14) / 0.1 : 1;
    values.set([1, 1, 1, Math.max(0, Math.min(1, factor))], i * 4);
  }
  geometry.setAttribute('color', new BufferAttribute(values, 4));
  return geometry as BufferGeometry;
}
