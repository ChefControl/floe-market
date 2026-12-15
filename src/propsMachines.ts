// The machines, the roulette table, the chopping block's bucket and cleaver, and the drive-up snowmobiles on High
// graphics (graphics.ts), built with the kit (kit.ts) the way the people are: rounded, with small details (rivets,
// lashings, a crank on the reel, headlights), painted and baked. Each one builds a `Build` around its own middle, in
// the same frame as the Low model it stands beside. Call these inside `quietly` (kit.ts), so building them never
// touches the game's luck.
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, Euler, FrontSide, Group, type Material, Matrix4, Mesh,
  MeshLambertMaterial, type Object3D, Quaternion, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { isHigh, onQuality } from './graphics';
import { baked, Build, dice, K, letGo, type Piece, quietly, rbox, shade, tube } from './kit';
import { painted, scene } from './render';

const ROPE = 0xE3C26B, SNOW = 0xFFFFFF, BRASS = 0xC9A04A;

type V3 = [x: number, y: number, z: number];
const qq = new Quaternion(), ee = new Euler(), pp = new Vector3(), ss = new Vector3();
/** Adds `geo` to `b` turned by `rot` in the given Euler order (Build.add turns in XYZ only). */
export function addTurned({ build, geo, color: color2, pos, rot, order, scale = [1, 1, 1] }: { build: Build; geo: BufferGeometry; color: number; pos: V3; rot: V3; order: 'XYZ' | 'YXZ'; scale?: V3 }) {
  qq.setFromEuler(ee.set(rot[0], rot[1], rot[2], order));
  build.pieces.push({ geo, c: color2, m: new Matrix4().compose(pp.set(...pos), qq, ss.set(...scale)) });
  return build;
}

const hoops = new Map<string, TorusGeometry>();
/** A thin flat ring `r` across with a tube `t` thick (K.ring thickens as it's scaled up), shared by size. */
function hoop(radius: number, time: number) {
  const key = `${radius},${time}`;
  let torusGeometry = hoops.get(key);
  if (!torusGeometry) { torusGeometry = new TorusGeometry(radius, time, 5, 28); hoops.set(key, torusGeometry); }
  return torusGeometry;
}

/** The same shape turned inside out: its faces wound the other way and its normals flipped, to see into a bucket. */
function inside(geo: BufferGeometry) {
  const geometry2 = geo.clone(), bufferAttribute = geometry2.index!, bufferAttribute2 = geometry2.attributes.normal as BufferAttribute;
  for (let i = 0; i < bufferAttribute.count; i += 3) { const first = bufferAttribute.getX(i + 1); bufferAttribute.setX(i + 1, bufferAttribute.getX(i + 2)); bufferAttribute.setX(i + 2, first); }
  for (let i = 0; i < bufferAttribute2.count; i++) bufferAttribute2.setXYZ(i, -bufferAttribute2.getX(i), -bufferAttribute2.getY(i), -bufferAttribute2.getZ(i));
  return geometry2;
}

// ---------- the auto harpoon ----------
const STEEL = 0x5B6B78, DARK = 0x3C4C58, CORAL = 0xFF6B4A, WOOD = 0x8A5A3B, TIP = 0xD9E2E8;
/** A flat ring of `n` dots (rivets, bolts) `r` out at height `y`. */
function rivets({ build, count: count2, radius, y, color: color2, size = 0.016, from = 0 }: { build: Build; count: number; radius: number; y: number; color: number; size?: number; from?: number }) {
  for (let i = 0; i < count2; i++) {
    const angle = from + i / count2 * Math.PI * 2;
    build.add({ geo: K.dot, color: color2, x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius, rot: null, scale: [size, size * 0.7, size] });
  }
}
/**
 * The harpoon's stand, around its foot (the Low model's group): a round platform of planks with an iron band, the
 * post on a bolted flange, and the coral swivel ring with rivets that the head turns on.
 */
export function turretBase() {
  const build = new Build();
  build.add({ geo: tube({ top: 0.5, bottom: 0.55, height: 0.12, sides: 18 }), color: WOOD, x: 0, y: 0.06, z: 0 });
  // planks across the top, and an iron band round the edge
  for (const z of [-0.3, -0.1, 0.1, 0.3]) {
    const len = 2 * Math.sqrt(0.5 * 0.5 - z * z) - 0.04;
    build.add({ geo: rbox({ width: +len.toFixed(3), height: 0.006, depth: 0.014, radius: 0.003 }), color: shade(WOOD, 0.72), x: 0, y: 0.121, z });
  }
  build.add({ geo: hoop(0.54, 0.02), color: DARK, x: 0, y: 0.035, z: 0, rot: [Math.PI / 2, 0, 0] });
  // the post, on a flange bolted to the planks, with a collar where the swivel sits
  build.add({ geo: tube({ top: 0.16, bottom: 0.22, height: 0.42, sides: 12 }), color: DARK, x: 0, y: 0.33, z: 0 });
  build.add({ geo: tube({ top: 0.27, bottom: 0.29, height: 0.04, sides: 12 }), color: shade(DARK, 0.85), x: 0, y: 0.14, z: 0 });
  rivets({ build, count: 8, radius: 0.25, y: 0.165, color: STEEL, size: 0.018, from: Math.PI / 8 });
  build.add({ geo: tube({ top: 0.185, bottom: 0.185, height: 0.04, sides: 12 }), color: STEEL, x: 0, y: 0.51, z: 0 });
  build.add({ geo: tube({ top: 0.24, bottom: 0.24, height: 0.06, sides: 16 }), color: CORAL, x: 0, y: 0.56, z: 0 });
  for (const y of [0.535, 0.585]) build.add({ geo: K.ring, color: shade(CORAL, 0.8), x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.24, 0.24, 0.12] });
  rivets({ build, count: 10, radius: 0.243, y: 0.56, color: 0xF4E3D7, size: 0.012 });
  return build;
}
/**
 * The harpoon's head, which turns to aim (its barrel along +z, about the head's pivot as on Low): the yoke with its
 * pivot bolts, the barrel with coral bands, a sight and a muzzle, a reel of rope with a crank, the rope's end led
 * forward along the barrel to an eye at the muzzle, and rubber grips at the back. And apart from it, in the same
 * frame, the harpoon it's loaded with (`dart`), which leaves it on the rope when it fires (machines.ts).
 */
export function turretHead() {
  const build = new Build(), dart = new Build(), offsetX = Math.PI / 2;
  // the yoke: two arms on a plate, the barrel pivoting between them on bolts
  for (const scale2 of [-1, 1]) {
    build.add({ geo: rbox({ width: 0.05, height: 0.28, depth: 0.22, radius: 0.018 }), color: DARK, x: scale2 * 0.13, y: -0.04, z: 0 });
    build.add({ geo: tube({ top: 0.05, bottom: 0.05, height: 0.03, sides: 10 }), color: STEEL, x: scale2 * 0.165, y: 0.04, z: 0, rot: [0, 0, offsetX] });
    build.add({ geo: K.dot, color: TIP, x: scale2 * 0.182, y: 0.04, z: 0, rot: null, scale: [0.012, 0.022, 0.022] });
  }
  build.add({ geo: rbox({ width: 0.31, height: 0.04, depth: 0.24, radius: 0.015 }), color: DARK, x: 0, y: -0.16, z: 0 });
  // the barrel: banded in coral, a muzzle ring, a cap on the back and a sight on top
  build.add({ geo: tube({ top: 0.075, bottom: 0.085, height: 1.1, sides: 14 }), color: STEEL, x: 0, y: 0.04, z: 0.25, rot: [offsetX, 0, 0] });
  for (const z of [0.78, -0.22]) {
    build.add({ geo: tube({ top: 0.095, bottom: 0.095, height: 0.07, sides: 14 }), color: CORAL, x: 0, y: 0.04, z, rot: [offsetX, 0, 0] });
    for (const dz of [-0.035, 0.035]) build.add({ geo: K.ring, color: shade(CORAL, 0.78), x: 0, y: 0.04, z: z + dz, rot: null, scale: [0.095, 0.095, 0.15] });
  }
  build.add({ geo: K.ring, color: DARK, x: 0, y: 0.04, z: 0.81, rot: null, scale: [0.08, 0.08, 0.25] });
  build.add({ geo: tube({ top: 0.06, bottom: 0.06, height: 0.006, sides: 12 }), color: 0x1E262E, x: 0, y: 0.04, z: 0.802, rot: [offsetX, 0, 0] });
  build.add({ geo: K.dome, color: DARK, x: 0, y: 0.04, z: -0.3, rot: [-offsetX, 0, 0], scale: [0.085, 0.05, 0.085] });
  build.add({ geo: rbox({ width: 0.018, height: 0.05, depth: 0.03, radius: 0.006 }), color: DARK, x: 0, y: 0.135, z: 0.66 });
  build.add({ geo: K.dot, color: 0xF2C14E, x: 0, y: 0.162, z: 0.66, rot: null, scale: 0.011 });
  for (const scale3 of [-1, 1]) build.add({ geo: rbox({ width: 0.016, height: 0.045, depth: 0.025, radius: 0.006 }), color: DARK, x: scale3 * 0.022, y: 0.13, z: -0.12 });
  // the harpoon, loaded: a wooden shaft out of the muzzle, a steel collar, the point and two barbs
  dart.add({ geo: tube({ top: 0.022, bottom: 0.022, height: 0.42, sides: 8 }), color: WOOD, x: 0, y: 0.04, z: 0.98, rot: [offsetX, 0, 0] });
  dart.add({ geo: tube({ top: 0.03, bottom: 0.026, height: 0.05, sides: 8 }), color: TIP, x: 0, y: 0.04, z: 1.19, rot: [offsetX, 0, 0] });
  dart.add({ geo: new ConeGeometry(0.05, 0.18, 10), color: TIP, x: 0, y: 0.04, z: 1.27, rot: [offsetX, 0, 0] });
  for (const scale4 of [-1, 1]) dart.add({ geo: new ConeGeometry(0.02, 0.1, 6), color: TIP, x: scale4 * 0.05, y: 0.04, z: 1.17, rot: [-offsetX, 0, scale4 * 0.6] });
  // a reel of rope on the side: a drum between two flanges, the rope wound round it, and a crank
  for (const x of [0.17, 0.27]) build.add({ geo: tube({ top: 0.135, bottom: 0.135, height: 0.018, sides: 16 }), color: DARK, x, y: 0.02, z: -0.05, rot: [0, 0, offsetX] });
  build.add({ geo: tube({ top: 0.1, bottom: 0.1, height: 0.085, sides: 14 }), color: ROPE, x: 0.22, y: 0.02, z: -0.05, rot: [0, 0, offsetX] });
  for (let i = 0; i < 4; i++) {
    build.add({ geo: K.ring, color: i % 2 ? shade(ROPE, 0.9) : ROPE, x: 0.188 + i * 0.021, y: 0.02, z: -0.05, rot: [0, offsetX, 0], scale: [0.104, 0.104, 0.16] });
  }
  build.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.16, sides: 8 }), color: STEEL, x: 0.23, y: 0.02, z: -0.05, rot: [0, 0, offsetX] });
  build.add({ geo: rbox({ width: 0.018, height: 0.12, depth: 0.024, radius: 0.008 }), color: STEEL, x: 0.305, y: -0.03, z: -0.05 });
  build.add({ geo: tube({ top: 0.016, bottom: 0.016, height: 0.06, sides: 8 }), color: 0x1E262E, x: 0.335, y: -0.08, z: -0.05, rot: [0, 0, offsetX] });
  // the rope's end, off the top of the reel and forward along the barrel to an eye beside the muzzle (the kit's own
  // shapes, sized: nothing new is made for them)
  const lead = [0.2, 0.125, -0.04], eye = [0.1, 0.085, 0.76], run = Math.hypot(eye[0] - lead[0], eye[1] - lead[1], eye[2] - lead[2]);
  addTurned({ build, geo: K.post, color: ROPE, pos: [(lead[0] + eye[0]) / 2, (lead[1] + eye[1]) / 2, (lead[2] + eye[2]) / 2],
    rot: [Math.acos((eye[1] - lead[1]) / run), Math.atan2(eye[0] - lead[0], eye[2] - lead[2]), 0], order: 'YXZ', scale: [0.011, run, 0.011] });
  build.add({ geo: K.ring, color: STEEL, x: eye[0], y: eye[1], z: eye[2] + 0.01, rot: null, scale: [0.022, 0.022, 0.06] });
  // rubber grips on steel handles at the back
  for (const scale5 of [-1, 1]) {
    const v3: V3 = [0.5, 0, 0], up = [0, Math.cos(0.5), Math.sin(0.5)];
    build.add({ geo: tube({ top: 0.028, bottom: 0.028, height: 0.16, sides: 8 }), color: 0x22292F, x: scale5 * 0.09, y: 0.04, z: -0.38, rot: v3 });
    for (const factor of [-0.04, 0.04]) build.add({ geo: K.ring, color: 0x2E373F, x: scale5 * 0.09, y: 0.04 + up[1] * factor, z: -0.38 + up[2] * factor, rot: [0.5 - offsetX, 0, 0], scale: [0.028, 0.028, 0.1] });
    for (const factor2 of [-1, 1]) build.add({ geo: K.dome, color: STEEL, x: scale5 * 0.09, y: 0.04 + up[1] * factor2 * 0.08, z: -0.38 + up[2] * factor2 * 0.08, rot: [0.5 + (factor2 < 0 ? Math.PI : 0), 0, 0], scale: [0.03, 0.015, 0.03] });
    build.add({ geo: rbox({ width: 0.02, height: 0.02, depth: 0.1, radius: 0.006 }), color: STEEL, x: scale5 * 0.06, y: 0.04, z: -0.31, rot: [0, -scale5 * 0.5, 0] });
  }
  return { head: build, dart };
}

// ---------- the ice net ----------
const POLE = 0x7A5236, CAP = 0xE9D9C0, CORK = 0xD9A441;
/**
 * Everything round the ice net (its sheet stays as on Low): two poles with rope lashings and capped tops, the top rope
 * and its egg-shaped cork floats, a lead line along the bottom with weights, and a striped buoy tied off at each end.
 * `W` wide, the top rope at `top` and the bottom at `bottom`, sagging `sag` in the middle.
 */
export function netRig({ winner, top, bottom, sag }: { winner: number; top: number; bottom: number; sag: number }) {
  const build = new Build();
  for (const scale2 of [-1, 1]) {
    const x = scale2 * (winner / 2 + 0.05);
    build.add({ geo: tube({ top: 0.085, bottom: 0.1, height: 2.1, sides: 8 }), color: POLE, x, y: 0.55, z: 0 });
    build.add({ geo: tube({ top: 0.11, bottom: 0.09, height: 0.06, sides: 10 }), color: CAP, x, y: 1.62, z: 0 });
    build.add({ geo: K.dome, color: CAP, x, y: 1.65, z: 0, rot: null, scale: [0.11, 0.03, 0.11] });
    for (const y of [top - 0.06, top - 0.02, top + 0.02]) build.add({ geo: K.ring, color: ROPE, x, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.098, 0.098, 0.3] });
    for (const y of [bottom + 0.02, bottom + 0.06]) build.add({ geo: K.ring, color: ROPE, x, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.1, 0.1, 0.3] });
    // the buoy: red with a white band, an eye on top, tied back to the pole's foot
    const bx = scale2 * (winner / 2 + 0.45);
    build.add({ geo: K.ball, color: CORAL, x: bx, y: 0.06, z: 0.2, rot: null, scale: [0.16, 0.15, 0.16] });
    build.add({ geo: tube({ top: 0.163, bottom: 0.163, height: 0.06, sides: 10, open: true }), color: 0xFFFFFF, x: bx, y: 0.06, z: 0.2 });
    build.add({ geo: K.ring, color: DARK, x: bx, y: 0.22, z: 0.2, rot: null, scale: [0.03, 0.03, 0.3] });
    const dx = x - bx, dz = -0.2, len = Math.hypot(dx, dz);
    addTurned({ build, geo: K.post, color: ROPE, pos: [(x + bx) / 2, 0.1, 0.1], rot: [Math.PI / 2, Math.atan2(dx, dz), 0], order: 'YXZ', scale: [0.012, len, 0.012] });
  }
  // the top rope with its floats, and the bottom (lead) line with its weights, both following the net's shape
  const topRope = new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
    const progress = i / 8;
    return new Vector3((progress - 0.5) * (winner + 0.1), top - Math.sin(progress * Math.PI) * sag, Math.sin(progress * Math.PI) * 0.05);
  }));
  build.add({ geo: new TubeGeometry(topRope, 24, 0.025, 6), color: ROPE, x: 0, y: 0, z: 0 });
  for (let i = 1; i < 7; i++) {
    const vector = topRope.getPoint(i / 7);
    build.add({ geo: K.ball, color: CORK, x: vector.x, y: vector.y, z: vector.z, rot: null, scale: [0.085, 0.068, 0.068] });
    build.add({ geo: tube({ top: 0.07, bottom: 0.07, height: 0.02, sides: 8, open: true }), color: shade(CORK, 0.8), x: vector.x, y: vector.y, z: vector.z, rot: [0, 0, Math.PI / 2] });
  }
  const lead = new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
    const progress = i / 8;
    return new Vector3((progress - 0.5) * winner, bottom, Math.sin(progress * Math.PI) * 0.18);
  }));
  build.add({ geo: new TubeGeometry(lead, 24, 0.016, 5), color: shade(ROPE, 0.85), x: 0, y: 0, z: 0 });
  for (let i = 1; i < 8; i++) {
    const point = lead.getPoint(i / 8);
    build.add({ geo: K.ball, color: 0x4A5560, x: point.x, y: point.y, z: point.z, rot: null, scale: [0.04, 0.03, 0.03] });
  }
  return build;
}
/** Snow on the net's pole tops, for winter. */
export function netSnow(winner: number) {
  const build = new Build();
  for (const scale2 of [-1, 1]) build.add({ geo: K.dome, color: SNOW, x: scale2 * (winner / 2 + 0.05), y: 1.66, z: 0, rot: null, scale: [0.12, 0.07, 0.12] });
  return build;
}

// ---------- the roulette table ----------
const FELT = 0x2E7D4F, BODY = 0x6B3E26, BOWL = 0x8A5A3B;
/**
 * The roulette table round its wheel (the spinning face stays its own textured mesh): a cabinet with panelled sides
 * on a dark plinth, a felt top with a padded rail, a row of betting squares and stacks of chips, and the wooden bowl
 * with a brass rim and the diamonds the ball bounces off.
 */
export function rouletteTable() {
  const build = new Build();
  build.add({ geo: rbox({ width: 1.32, height: 0.07, depth: 1.02, radius: 0.025 }), color: shade(BODY, 0.7), x: 0, y: 0.035, z: 0 });
  build.add({ geo: rbox({ width: 1.4, height: 0.56, depth: 1.1, radius: 0.04 }), color: BODY, x: 0, y: 0.34, z: 0 });
  for (const scale2 of [-1, 1]) {
    build.add({ geo: rbox({ width: 1.2, height: 0.34, depth: 0.014, radius: 0.008 }), color: shade(BODY, 0.86), x: 0, y: 0.32, z: scale2 * 0.553 });
    build.add({ geo: rbox({ width: 0.014, height: 0.34, depth: 0.9, radius: 0.008 }), color: shade(BODY, 0.86), x: scale2 * 0.703, y: 0.32, z: 0 });
  }
  build.add({ geo: rbox({ width: 1.43, height: 0.035, depth: 1.13, radius: 0.012 }), color: BOWL, x: 0, y: 0.6, z: 0 });
  // the felt and its padded rail
  build.add({ geo: rbox({ width: 1.55, height: 0.06, depth: 1.25, radius: 0.02 }), color: FELT, x: 0, y: 0.65, z: 0 });
  const rail = 0x3B2416;
  for (const scale3 of [-1, 1]) {
    build.add({ geo: rbox({ width: 1.55, height: 0.05, depth: 0.08, radius: 0.024 }), color: rail, x: 0, y: 0.7, z: scale3 * 0.585 });
    build.add({ geo: rbox({ width: 0.08, height: 0.05, depth: 1.11, radius: 0.024 }), color: rail, x: scale3 * 0.735, y: 0.7, z: 0 });
  }
  // betting squares down the player's side, and chips on the corners
  const cells = [0x2E9E49, 0xD8394B, 0x22303C, 0xD8394B, 0x22303C, 0xD8394B, 0x22303C];
  cells.forEach((cell, i) => build.add({ geo: rbox({ width: 0.07, height: 0.006, depth: 0.075, radius: 0.003 }), color: cell, x: 0.6, y: 0.681, z: -0.3 + i * 0.1 }));
  build.add({ geo: rbox({ width: 0.004, height: 0.004, depth: 0.7, radius: 0.002 }), color: 0xF4F1EA, x: 0.645, y: 0.682, z: 0 });
  build.add({ geo: rbox({ width: 0.004, height: 0.004, depth: 0.7, radius: 0.002 }), color: 0xF4F1EA, x: 0.555, y: 0.682, z: 0 });
  const chip = tube({ top: 0.035, bottom: 0.035, height: 0.012, sides: 10 });
  for (const [x, z, count2, color2] of [[0.58, 0.44, 5, 0xD8394B], [0.5, 0.47, 3, 0x355C9E], [-0.6, -0.42, 4, 0xF4F1EA]] as const) {
    for (let i = 0; i < count2; i++) {
      build.add({ geo: chip, color: i % 2 ? color2 : shade(color2, 0.85), x, y: 0.687 + i * 0.013, z });
    }
    build.add({ geo: K.ring, color: 0xFFFFFF, x, y: 0.687 + (count2 - 1) * 0.013 + 0.0065, z, rot: [Math.PI / 2, 0, 0], scale: [0.026, 0.026, 0.04] });
  }
  // the bowl, with a brass rim and eight diamonds round its slope
  build.add({ geo: tube({ top: 0.46, bottom: 0.4, height: 0.12, sides: 28 }), color: BOWL, x: 0, y: 0.74, z: 0 });
  build.add({ geo: hoop(0.405, 0.018), color: shade(BOWL, 0.8), x: 0, y: 0.69, z: 0, rot: [Math.PI / 2, 0, 0] });
  build.add({ geo: new TorusGeometry(0.455, 0.014, 5, 32), color: BRASS, x: 0, y: 0.8, z: 0, rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 8; i++) {
    const angle = i / 8 * Math.PI * 2 + Math.PI / 8;
    build.add({ geo: K.dot, color: BRASS, x: Math.cos(angle) * 0.433, y: 0.792, z: Math.sin(angle) * 0.433, rot: [0, -angle, 0], scale: [0.018, 0.008, 0.01] });
  }
  return build;
}
/** The wheel's turret in its middle, which spins with the face: a brass spindle with a cross of four handles. */
export function rouletteTurret() {
  const build = new Build();
  build.add({ geo: tube({ top: 0.03, bottom: 0.05, height: 0.05, sides: 10 }), color: 0xF2C14E, x: 0, y: 0.04, z: 0 });
  build.add({ geo: tube({ top: 0.016, bottom: 0.016, height: 0.08, sides: 8 }), color: 0xF2C14E, x: 0, y: 0.09, z: 0 });
  build.add({ geo: K.ball, color: 0xF2C14E, x: 0, y: 0.14, z: 0, rot: null, scale: 0.025 });
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    build.add({ geo: K.post, color: 0xE3B23C, x: Math.cos(angle) * 0.035, y: 0.1, z: Math.sin(angle) * 0.035, rot: [0, -angle, Math.PI / 2], scale: [0.008, 0.07, 0.008] });
    build.add({ geo: K.ball, color: 0xF2C14E, x: Math.cos(angle) * 0.072, y: 0.1, z: Math.sin(angle) * 0.072, rot: null, scale: 0.014 });
  }
  return build;
}

// ---------- the chopping block's bucket and cleaver ----------
const TIN = 0x7F98A8, TIN_DARK = 0x5B6B78;
/** A tin bucket for the fish heads (its foot at 0): ribbed, a rolled rim, a wire handle, and a head poking out of the water. */
export function headBucket() {
  const build = new Build(), random = (y: number) => 0.2 + 0.04 * y / 0.42, wall = tube({ top: 0.24, bottom: 0.2, height: 0.42, sides: 14, open: true });
  build.add({ geo: wall, color: TIN, x: 0, y: 0.21, z: 0 });
  build.add({ geo: inside(wall), color: shade(TIN, 0.78), x: 0, y: 0.21, z: 0, rot: null, scale: [0.97, 1, 0.97] });
  build.add({ geo: tube({ top: 0.2, bottom: 0.2, height: 0.02, sides: 14 }), color: TIN_DARK, x: 0, y: 0.01, z: 0 });
  for (const y of [0.1, 0.3]) build.add({ geo: hoop(+(random(y) + 0.002).toFixed(3), 0.012), color: shade(TIN, 0.9), x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0] });
  build.add({ geo: new TorusGeometry(0.24, 0.02, 6, 18), color: TIN_DARK, x: 0, y: 0.42, z: 0, rot: [Math.PI / 2, 0, 0] });
  // the handle lies tipped back over one side, on two lugs
  for (const scale2 of [-1, 1]) build.add({ geo: K.dot, color: TIN_DARK, x: scale2 * 0.235, y: 0.36, z: 0, rot: null, scale: [0.02, 0.03, 0.03] });
  build.add({ geo: new TorusGeometry(0.235, 0.007, 4, 14, Math.PI), color: 0x9AA9B4, x: 0, y: 0.36, z: 0, rot: [-1.1, 0, 0] });
  // water inside, and a fish head in it
  build.add({ geo: tube({ top: 0.22, bottom: 0.22, height: 0.01, sides: 14 }), color: 0x4F7286, x: 0, y: 0.32, z: 0 });
  build.add({ geo: K.ball, color: 0x355C9E, x: 0.04, y: 0.36, z: -0.03, rot: [0.2, 0.5, -0.9], scale: [0.09, 0.07, 0.065] });
  build.add({ geo: K.ball, color: 0xE3EAF0, x: 0.06, y: 0.34, z: 0.0, rot: [0.2, 0.5, -0.9], scale: [0.07, 0.04, 0.05] });
  build.add({ geo: K.dot, color: 0xFFFFFF, x: 0.075, y: 0.425, z: 0.03, rot: null, scale: 0.018 });
  build.add({ geo: K.dot, color: 0x1B2733, x: 0.079, y: 0.428, z: 0.043, rot: null, scale: 0.009 });
  return build;
}
/**
 * The cleaver, about the same middle as on Low (its edge along z, the handle out the back): a blade with a bright
 * honed edge and a hole to hang it by, a darker spine, a steel bolster and a wooden handle with brass rivets.
 */
export function cleaver() {
  const build = new Build(), offsetX = Math.PI / 2;
  build.add({ geo: rbox({ width: 0.022, height: 0.24, depth: 0.4, radius: 0.009 }), color: 0xD9E2E8, x: 0, y: 0, z: 0 });
  build.add({ geo: rbox({ width: 0.024, height: 0.035, depth: 0.392, radius: 0.008 }), color: 0xF4F8FA, x: 0, y: -0.1, z: 0 });
  build.add({ geo: rbox({ width: 0.035, height: 0.03, depth: 0.405, radius: 0.01 }), color: 0x9AA9B4, x: 0, y: 0.12, z: 0 });
  build.add({ geo: tube({ top: 0.024, bottom: 0.024, height: 0.026, sides: 10 }), color: 0x3C4C58, x: 0, y: 0.07, z: -0.135, rot: [0, 0, offsetX] });
  build.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.035, sides: 8 }), color: 0x9AA9B4, x: 0, y: 0.07, z: 0.215, rot: [offsetX, 0, 0] });
  build.add({ geo: tube({ top: 0.034, bottom: 0.038, height: 0.24, sides: 8 }), color: 0x5E3B24, x: 0, y: 0.07, z: 0.35, rot: [offsetX, 0, 0] });
  build.add({ geo: K.dome, color: 0x4A2E1C, x: 0, y: 0.07, z: 0.47, rot: [offsetX, 0, 0], scale: [0.034, 0.02, 0.034] });
  for (const z of [0.27, 0.35, 0.43]) for (const scale2 of [-1, 1]) build.add({ geo: K.dot, color: BRASS, x: scale2 * 0.035, y: 0.07, z, rot: null, scale: [0.006, 0.012, 0.012] });
  return build;
}

// ---------- the drive-up snowmobiles ----------
/**
 * Sleds are made all through the game, so they're made off dice of their own: neither the game's luck nor the
 * scenery's (whose `jitter` shapes what's built later) depends on how many have driven by.
 */
const sledDice = dice(0x51ED);
export const sledQuietly = <Item>(callback: () => Item) => quietly(callback, sledDice);
const RUBBER = 0x1F262E, CHROME = 0xC9D1D8, SKI = 0x2C3A47, SEAT = 0x5B4636;
/**
 * A snowmobile's parts on High, shared by every sled, as pieces to bake (characters.ts makeSled bakes them into one, for
 * each colour and season): `paint` is the bodywork in shades of white, tinted the sled's colour; `trim` the seat,
 * bumpers, lights and handlebars; `skis` for winter, `wheels` for the rest of the year; and `screen`, the rounded
 * windscreen's shape.
 */
export const sledParts = (() => {
  let parts: { paint: Piece[]; trim: Piece[]; skis: Piece[]; wheels: Piece[]; screen: BufferGeometry } | null = null;
  return () => parts ??= sledQuietly(() => {
    const paint = new Build(), trim = new Build(), skis = new Build(), wheels = new Build(), offsetX = Math.PI / 2;
    // the bodywork: a rounded hull, the nose, a cowl sloping down to it, and a darker skirt along the bottom
    paint.add({ geo: rbox({ width: 0.9, height: 0.38, depth: 1.5, radius: 0.09 }), color: 0xFFFFFF, x: 0, y: 0.34, z: 0 });
    paint.add({ geo: rbox({ width: 0.86, height: 0.24, depth: 0.5, radius: 0.08 }), color: 0xFFFFFF, x: 0, y: 0.28, z: 0.95 });
    paint.add({ geo: rbox({ width: 0.8, height: 0.08, depth: 0.42, radius: 0.035 }), color: 0xEBEBEB, x: 0, y: 0.45, z: 0.86, rot: [0.42, 0, 0] });
    paint.add({ geo: rbox({ width: 0.92, height: 0.07, depth: 1.48, radius: 0.03 }), color: 0xBDBDBD, x: 0, y: 0.19, z: 0 });
    paint.add({ geo: rbox({ width: 0.88, height: 0.07, depth: 0.48, radius: 0.03 }), color: 0xBDBDBD, x: 0, y: 0.19, z: 0.95 });
    // the seat behind the driver (its top 0.6 up, where what they've bought sits), with a grab rail round its back
    trim.add({ geo: rbox({ width: 0.82, height: 0.08, depth: 0.62, radius: 0.035 }), color: SEAT, x: 0, y: 0.56, z: -0.52 });
    trim.add({ geo: rbox({ width: 0.84, height: 0.02, depth: 0.64, radius: 0.01 }), color: shade(SEAT, 0.75), x: 0, y: 0.525, z: -0.52 });
    trim.add({ geo: K.post, color: CHROME, x: 0, y: 0.67, z: -0.79, rot: [0, 0, offsetX], scale: [0.018, 0.78, 0.018] });
    for (const scale2 of [-1, 1]) trim.add({ geo: K.post, color: CHROME, x: scale2 * 0.39, y: 0.6, z: -0.79, rot: null, scale: [0.018, 0.14, 0.018] });
    // bumpers, headlights in chrome rings, a grille, and tail lights
    trim.add({ geo: rbox({ width: 0.9, height: 0.08, depth: 0.08, radius: 0.035 }), color: SKI, x: 0, y: 0.2, z: 1.22 });
    trim.add({ geo: rbox({ width: 0.94, height: 0.08, depth: 0.08, radius: 0.035 }), color: SKI, x: 0, y: 0.2, z: -0.77 });
    for (const scale3 of [-1, 1]) {
      trim.add({ geo: K.ball, color: 0xFFF6D0, x: scale3 * 0.28, y: 0.31, z: 1.2, rot: null, scale: [0.07, 0.06, 0.03] });
      trim.add({ geo: K.ring, color: CHROME, x: scale3 * 0.28, y: 0.31, z: 1.205, rot: null, scale: [0.072, 0.064, 0.3] });
      trim.add({ geo: rbox({ width: 0.12, height: 0.06, depth: 0.02, radius: 0.01 }), color: 0xE0392B, x: scale3 * 0.33, y: 0.42, z: -0.755 });
    }
    trim.add({ geo: rbox({ width: 0.3, height: 0.09, depth: 0.02, radius: 0.01 }), color: SKI, x: 0, y: 0.29, z: 1.205 });
    for (const y of [0.265, 0.29, 0.315]) trim.add({ geo: rbox({ width: 0.26, height: 0.008, depth: 0.01, radius: 0.003 }), color: CHROME, x: 0, y, z: 1.215 });
    // the windscreen's frame, and handlebars for the driver's hands
    trim.add({ geo: rbox({ width: 0.8, height: 0.03, depth: 0.06, radius: 0.012 }), color: SKI, x: 0, y: 0.53, z: 0.7 });
    trim.add({ geo: tube({ top: 0.025, bottom: 0.03, height: 0.32, sides: 8 }), color: SKI, x: 0, y: 0.66, z: 0.45, rot: [-0.35, 0, 0] });
    trim.add({ geo: K.post, color: SKI, x: 0, y: 0.8, z: 0.4, rot: [0, 0, offsetX], scale: [0.018, 0.52, 0.018] });
    for (const scale4 of [-1, 1]) trim.add({ geo: tube({ top: 0.028, bottom: 0.028, height: 0.1, sides: 8 }), color: RUBBER, x: scale4 * 0.24, y: 0.8, z: 0.4, rot: [0, 0, offsetX] });
    // skis, their tips turned up, on struts; wheels with chrome hubs and wheel nuts
    for (const scale5 of [-1, 1]) {
      skis.add({ geo: rbox({ width: 0.1, height: 0.05, depth: 1.9, radius: 0.02 }), color: SKI, x: scale5 * 0.38, y: 0.05, z: 0.05 });
      skis.add({ geo: rbox({ width: 0.1, height: 0.05, depth: 0.26, radius: 0.02 }), color: SKI, x: scale5 * 0.38, y: 0.1, z: 1.08, rot: [-0.5, 0, 0] });
      for (const z of [-0.45, 0.6]) skis.add({ geo: rbox({ width: 0.04, height: 0.12, depth: 0.07, radius: 0.012 }), color: CHROME, x: scale5 * 0.38, y: 0.13, z });
      for (const z of [-0.5, 0.85]) {
        wheels.add({ geo: tube({ top: 0.17, bottom: 0.17, height: 0.12, sides: 14 }), color: RUBBER, x: scale5 * 0.46, y: 0.17, z, rot: [0, 0, offsetX] });
        for (const dx of [-0.06, 0.06]) wheels.add({ geo: K.ring, color: 0x2A323B, x: scale5 * 0.46 + dx, y: 0.17, z, rot: [0, offsetX, 0], scale: [0.155, 0.155, 0.2] });
        wheels.add({ geo: tube({ top: 0.09, bottom: 0.09, height: 0.13, sides: 10 }), color: CHROME, x: scale5 * 0.46, y: 0.17, z, rot: [0, 0, offsetX] });
        wheels.add({ geo: K.dome, color: 0xE4E9ED, x: scale5 * 0.525, y: 0.17, z, rot: [0, 0, -scale5 * offsetX], scale: [0.06, 0.025, 0.06] });
        for (let i = 0; i < 5; i++) {
          const angle = i / 5 * Math.PI * 2;
          wheels.add({ geo: K.dot, color: 0x8A96A0, x: scale5 * 0.528, y: 0.17 + Math.cos(angle) * 0.065, z: z + Math.sin(angle) * 0.065, rot: null, scale: 0.012 });
        }
      }
    }
    return {
      paint: paint.pieces, trim: trim.pieces, skis: skis.pieces, wheels: wheels.pieces,
      screen: rbox({ width: 0.78, height: 0.36, depth: 0.04, radius: 0.02 }),
    };
  });
})();
// ---------- baking a model as it is ----------
/**
 * The meshes under `root` baked as they stand, for High: everything in one plain material (each colour of `mat`, or
 * one shared material like the statue's gold) into one mesh, each placed where it is under `root`. Meshes with more
 * than one material (a box with a picture on one face) are copied as they are. Returns a group to stand beside `root`.
 */
export function bakeByMaterial(root: Object3D) {
  const out = new Group(), groups = new Map<Material, { pieces: { geo: BufferGeometry; c: number; m: Matrix4 }[]; cast: boolean }>();
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const matrix = toRoot.clone().multiply(object.matrixWorld);
    if (Array.isArray(object.material)) {
      const copy = new Mesh(object.geometry, object.material);
      matrix.decompose(copy.position, copy.quaternion, copy.scale);
      copy.castShadow = object.castShadow; copy.receiveShadow = object.receiveShadow;
      out.add(copy);
      return;
    }
    const mat = object.material as Material;
    // plain colours share `painted`; anything else (the gold) keeps its own material
    const key = mat instanceof MeshLambertMaterial && !mat.map && mat.side === FrontSide ? painted : mat;
    const color2 = mat instanceof MeshLambertMaterial ? mat.color.getHex() : 0xFFFFFF;
    let group = groups.get(key);
    if (!group) groups.set(key, group = { pieces: [], cast: false });
    group.pieces.push({ geo: (object as Mesh).geometry, c: color2, m: matrix });
    group.cast ||= object.castShadow;
  });
  for (const [material, { pieces, cast }] of groups) out.add(baked({ pieces, cast, material }));
  return out;
}

// ---------- Low and High for things that come and go ----------
/**
 * `detail` (kit.ts) for things made over and over (the drive-up sleds): rather than a listener each, which would keep
 * every sled that ever drove by, they're marked, and one listener finds the ones on the scene.
 */
export function detailMarked(low: Object3D, high: Object3D) {
  low.userData.gfx = 'low'; high.userData.gfx = 'high';
  letGo(high);
  low.visible = !isHigh(); high.visible = isHigh();
}
onQuality(() => scene.traverse(object => { if (object.userData.gfx) object.visible = (object.userData.gfx === 'high') === isHigh(); }));
