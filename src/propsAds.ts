// The marketing campaigns' props on High graphics (graphics.ts), built with the kit (kit.ts) the way the people are:
// rounded cases and frames, knobs, grilles, bolts, hinges, cables and tripod joints, painted and baked. Each builds a
// `Build` in its ad's own space (ads.ts), around the Low parts it stands in for; the canvas faces (the screens, the
// posters, the covers) stay as they are and these frame them. Call them inside `quietly` (kit.ts).
// Also the little drawings that replace the emoji painted into the campaigns' canvases, on Low and High alike.
import {
  Euler, ExtrudeGeometry, type BufferGeometry, Matrix4, Quaternion, type Shape, TorusGeometry, TubeGeometry, Vector3,
  CatmullRomCurve3,
} from 'three';
import { drawIcon } from './icons';
import { Build, K, quietly, rbox, shade, tube } from './kit';

type V3 = [x: number, y: number, z: number];

const INK = 0x1B2430, NAVY = 0x23384A, SLATE = 0x2C3A47, CHROME = 0xC9D3DA, STEEL = 0x8A98A4, GOLD = 0xF2C14E;
const RUBBER = 0x161C24, GLASS = 0x2B4A6A, CREAM = 0xF4F1E8, SNOW = 0xFFFFFF;

// ---------- helpers ----------
/** Thin rings and half rings (a handle's arch), shared. */
const RIM = quietly(() => new TorusGeometry(1, 0.03, 4, 24));
const BAND = quietly(() => new TorusGeometry(1, 0.08, 5, 24));
const ARCH = quietly(() => new TorusGeometry(1, 0.1, 5, 12, Math.PI));
const HOUSING = quietly(() => new TorusGeometry(1, 0.1, 6, 28));

/** Adds `sub` to `b`, moved to (x, y, z) and turned by (rx, ry, rz). */
function put({ build, sub, x, y, z, rx = 0, ry = 0, rz = 0 }: { build: Build; sub: Build; x: number; y: number; z: number; rx?: number; ry?: number; rz?: number }) {
  return build.addAll(sub, new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z));
}
const UP = new Vector3(0, 1, 0);
/** A round rod `r` thick from `a` to `z`. */
function rod({ build, radius, color: color2, v3, z, sides = 6 }: { build: Build; radius: number; color: number; v3: V3; z: V3; sides?: number }) {
  const vector = new Vector3(z[0] - v3[0], z[1] - v3[1], z[2] - v3[2]), len = vector.length();
  const angles = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(UP, vector.normalize()));
  return build.add({ geo: tube({ top: radius, bottom: radius, height: len, sides }), color: color2, x: (v3[0] + z[0]) / 2, y: (v3[1] + z[1]) / 2, z: (v3[2] + z[2]) / 2, rot: [angles.x, angles.y, angles.z] });
}
/** Where a point `p` of a part ends up once the part is at `at` and turned by Euler `rot`. */
const moved = (v3: V3, at: V3, rot: V3): V3 => {
  const vector = new Vector3(...v3).applyEuler(new Euler(...rot));
  return [vector.x + at[0], vector.y + at[1], vector.z + at[2]];
};
/** Four strips framing a `w` by `h` opening centred on (x, y), `t` wide and `d` deep, its middle `z` out. */
function frame({ build, color: color2, x, y, z, width, height, time, depth: distance, radius = 0.008 }: { build: Build; color: number; x: number; y: number; z: number; width: number; height: number; time: number; depth: number; radius?: number }) {
  build.add({ geo: rbox({ width: width + time * 2, height: time, depth: distance, radius }), color: color2, x, y: y + height / 2 + time / 2, z });
  build.add({ geo: rbox({ width: width + time * 2, height: time, depth: distance, radius }), color: color2, x, y: y - height / 2 - time / 2, z });
  build.add({ geo: rbox({ width: time, height, depth: distance, radius }), color: color2, x: x - width / 2 - time / 2, y, z });
  build.add({ geo: rbox({ width: time, height, depth: distance, radius }), color: color2, x: x + width / 2 + time / 2, y, z });
  return build;
}
/** A knob facing +z: a short ridged drum with a cap. */
function knob({ build, color: color2, x, y, z, radius }: { build: Build; color: number; x: number; y: number; z: number; radius: number }) {
  build.add({ geo: tube({ top: radius, bottom: radius * 1.08, height: radius * 0.8, sides: 12 }), color: color2, x, y, z: z + radius * 0.4, rot: [Math.PI / 2, 0, 0] });
  build.add({ geo: K.dot, color: shade(color2, 1.3), x, y: y + radius * 0.45, z: z + radius * 0.85, rot: null, scale: radius * 0.18 });
  return build;
}
/** A High prop as one mesh casting shadows, and its small details as another that doesn't. */
export function twoMeshes({ b, fine }: { b: Build; fine?: Build }) {
  const mesh2 = b.mesh({ cast: true });
  if (fine && !fine.empty) mesh2.add(fine.mesh({ cast: false }));
  return mesh2;
}

// ======================= the market (stage 1) =======================

/** Tape over the posters' top corners and a tack in each bottom one; `at` is each poster's middle and tilt. */
export function posterTape(at: [x: number, y: number, rz: number][], width: number, height: number) {
  const build = new Build();
  for (const [x, y, rz] of at) {
    for (const scale2 of [-1, 1]) {
      const [tx, ty] = moved([scale2 * (width / 2 - 0.02), height / 2 - 0.02, 0], [x, y, 0], [0, 0, rz]);
      build.add({ geo: rbox({ width: 0.11, height: 0.035, depth: 0.004, radius: 0.002 }), color: 0xF1E7C8, x: tx, y: ty, z: 0.006, rot: [0, 0, rz - scale2 * 0.75] });
      const [kx, ky] = moved([scale2 * (width / 2 - 0.035), -height / 2 + 0.035, 0], [x, y, 0], [0, 0, rz]);
      build.add({ geo: K.dot, color: 0xE0392B, x: kx, y: ky, z: 0.006, rot: null, scale: [0.016, 0.016, 0.01] });
    }
  }
  return build;
}

/** A flyer `w` by `d`, lying flat on its middle: white paper with the market's band and a fish printed on top. */
export function flyerSheet({ width = 0.2, distance = 0.28, time = 0.01, ink = 0x2EC4B6 }: { width?: number; distance?: number; time?: number; ink?: number } = {}) {
  return new Build()
    .add({ geo: rbox({ width, height: time, depth: distance, radius: Math.min(0.004, time / 2) }), color: 0xFFFFFF, x: 0, y: 0, z: 0 })
    .add({ geo: rbox({ width: width - 0.02, height: 0.003, depth: 0.06, radius: 0.0015 }), color: ink, x: 0, y: time / 2, z: -distance / 2 + 0.05 })
    .add({ geo: K.dot, color: 0x355C9E, x: 0, y: time / 2, z: 0.01, rot: null, scale: [0.05, 0.003, 0.028] })
    .add({ geo: rbox({ width: width - 0.06, height: 0.003, depth: 0.012, radius: 0.001 }), color: 0xB8C4CC, x: 0, y: time / 2, z: 0.08 })
    .add({ geo: rbox({ width: width - 0.09, height: 0.003, depth: 0.012, radius: 0.001 }), color: 0xB8C4CC, x: 0, y: time / 2, z: 0.105 });
}
/** The stack of flyers in the promoter's hand. */
export function flyerStack() {
  const build = new Build();
  for (let i = 0; i < 5; i++) put({ build, sub: flyerSheet({ width: 0.2, distance: 0.28, time: 0.014 }), x: (i % 2) * 0.006, y: -0.39 + i * 0.015, z: 0.05 - (i % 3) * 0.004, rx: 0, ry: (i % 2 - 0.5) * 0.04 });
  return build;
}

/** The crate the radio stands on (0.55 by 0.4 by 0.45, its base at 0): slats, corner posts and a lid of boards. */
export function radioCrate() {
  const build = new Build(), wood = 0x9C6644, dark = shade(wood, 0.62), fine = new Build();
  build.add({ geo: rbox({ width: 0.5, height: 0.37, depth: 0.4, radius: 0.01 }), color: dark, x: 0, y: 0.19, z: 0 });
  for (const y of [0.07, 0.2, 0.33]) {
    for (const scale2 of [-1, 1]) {
      build.add({ geo: rbox({ width: 0.5, height: 0.1, depth: 0.025, radius: 0.008 }), color: wood, x: 0, y, z: scale2 * 0.2125 });
      build.add({ geo: rbox({ width: 0.025, height: 0.1, depth: 0.4, radius: 0.008 }), color: shade(wood, 0.94), x: scale2 * 0.2625, y, z: 0 });
      for (const entry of [-1, 1]) fine.add({ geo: K.dot, color: 0x3A2A20, x: entry * 0.2, y, z: scale2 * 0.226, rot: null, scale: 0.008 });
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) build.add({ geo: rbox({ width: 0.05, height: 0.4, depth: 0.05, radius: 0.012 }), color: shade(wood, 0.85), x: sx * 0.25, y: 0.2, z: sz * 0.2 });
  for (const [i, z] of [-0.15, 0, 0.15].entries()) build.add({ geo: rbox({ width: 0.55, height: 0.025, depth: 0.14, radius: 0.008 }), color: shade(wood, i % 2 ? 1.06 : 1), x: 0, y: 0.3875, z });
  return { b: build, fine };
}

/**
 * The retro radio (in the bouncing `set`, its base at 0): a rounded red case with a chrome trim round its front, a
 * chrome ring and bars over the speaker, knobs over the painted ones, an arched handle and a telescopic antenna.
 */
export function radioSet() {
  const build = new Build(), fine = new Build(), red = 0xC0392B, cy = 0.18, fz = 0.131;
  build.add({ geo: rbox({ width: 0.62, height: 0.36, depth: 0.26, radius: 0.06 }), color: red, x: 0, y: cy, z: 0 });
  build.add({ geo: rbox({ width: 0.6, height: 0.03, depth: 0.24, radius: 0.012 }), color: shade(red, 0.72), x: 0, y: 0.015, z: 0 });
  frame({ build: fine, color: CHROME, x: 0, y: cy, z: 0.134, width: 0.55, height: 0.29, time: 0.025, depth: 0.018, radius: 0.006 });
  // the speaker: a chrome ring and grille bars over the painted one
  const sx = -0.129, sr = 0.112;
  fine.add({ geo: BAND, color: CHROME, x: sx, y: cy, z: 0.134, rot: null, scale: [sr, sr, 0.12] });
  for (const dy of [-0.06, -0.03, 0, 0.03, 0.06]) {
    const half = Math.sqrt(sr * sr - dy * dy) - 0.006;
    fine.add({ geo: tube({ top: 0.0045, bottom: 0.0045, height: half * 2, sides: 5 }), color: CHROME, x: sx, y: cy + dy, z: 0.136, rot: [0, 0, Math.PI / 2] });
  }
  for (const x of [0.056, 0.179]) knob({ build: fine, color: 0x5B3424, x, y: cy - 0.066, z: fz, radius: 0.032 });
  // the handle, arched over the top on two mounts
  build.add({ geo: ARCH, color: INK, x: 0, y: 0.36, z: 0, rot: null, scale: [0.16, 0.12, 0.2] });
  for (const scale2 of [-1, 1]) build.add({ geo: rbox({ width: 0.05, height: 0.03, depth: 0.06, radius: 0.01 }), color: shade(INK, 1.4), x: scale2 * 0.16, y: 0.365, z: 0 });
  // the antenna, in three sections from a ball joint
  const at: V3 = [0.143, 0.37, 0], dir: V3 = [Math.sin(0.4), Math.cos(0.4), 0];
  const place = (time: number): V3 => [at[0] + dir[0] * time, at[1] + dir[1] * time, 0];
  fine.add({ geo: K.ball, color: CHROME, x: at[0], y: at[1], z: at[2], rot: null, scale: 0.022 });
  for (const [t0, t1, radius] of [[0, 0.2, 0.011], [0.19, 0.36, 0.008], [0.35, 0.5, 0.0055]]) rod({ build: fine, radius, color: 0xB8C4CC, v3: place(t0), z: place(t1) });
  fine.add({ geo: K.ball, color: 0xB8C4CC, ...positionAt(place(0.5)), rot: null, scale: 0.014 });
  return { b: build, fine };
}

/**
 * The giant phone on its stand: a rounded base on rubber feet, a pole with a collar, a cradle the phone sits in, and
 * the phone itself, rounded, with its front camera, speaker, home bar, side buttons and a camera bump on the back.
 */
export function bigPhone() {
  const build = new Build(), fine = new Build(), body = INK, stand = NAVY;
  build.add({ geo: rbox({ width: 0.5, height: 0.05, depth: 0.32, radius: 0.02 }), color: stand, x: 0, y: 0.03, z: 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) fine.add({ geo: K.dome, color: RUBBER, x: sx * 0.21, y: 0, z: sz * 0.12, rot: [Math.PI, 0, 0], scale: [0.03, 0.012, 0.03] });
  build.add({ geo: K.dome, color: stand, x: 0, y: 0.055, z: 0, rot: null, scale: [0.08, 0.04, 0.08] });
  build.add({ geo: tube({ top: 0.035, bottom: 0.04, height: 0.52, sides: 10 }), color: stand, x: 0, y: 0.31, z: 0 });
  build.add({ geo: tube({ top: 0.05, bottom: 0.05, height: 0.04, sides: 10 }), color: shade(stand, 1.3), x: 0, y: 0.33, z: 0 });
  // the cradle: a tray under the phone with a lip front and back
  build.add({ geo: rbox({ width: 0.42, height: 0.03, depth: 0.1, radius: 0.012 }), color: stand, x: 0, y: 0.56, z: 0 });
  for (const scale2 of [-1, 1]) build.add({ geo: rbox({ width: 0.36, height: 0.06, depth: 0.016, radius: 0.006 }), color: stand, x: 0, y: 0.585, z: scale2 * 0.04 });
  // the phone
  build.add({ geo: rbox({ width: 0.64, height: 1.12, depth: 0.06, radius: 0.05 }), color: body, x: 0, y: 1.12, z: 0 });
  fine.add({ geo: K.dot, color: SLATE, x: -0.1, y: 1.65, z: 0.031, rot: null, scale: [0.014, 0.014, 0.004] });
  fine.add({ geo: rbox({ width: 0.12, height: 0.012, depth: 0.004, radius: 0.002 }), color: SLATE, x: 0, y: 1.65, z: 0.031 });
  fine.add({ geo: rbox({ width: 0.16, height: 0.014, depth: 0.004, radius: 0.002 }), color: 0x56636F, x: 0, y: 0.59, z: 0.031 });
  for (const [x, y, height] of [[0.322, 1.4, 0.12], [-0.322, 1.43, 0.08], [-0.322, 1.32, 0.08]]) fine.add({ geo: rbox({ width: 0.012, height, depth: 0.026, radius: 0.005 }), color: SLATE, x, y, z: 0 });
  fine.add({ geo: rbox({ width: 0.17, height: 0.17, depth: 0.02, radius: 0.03 }), color: SLATE, x: -0.17, y: 1.5, z: -0.035 });
  for (const [x, y] of [[-0.21, 1.54], [-0.21, 1.46], [-0.13, 1.54]]) fine.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.012, sides: 12 }), color: RUBBER, x, y, z: -0.047, rot: [Math.PI / 2, 0, 0] });
  return { b: build, fine };
}
/** Snow along the phone's top, for winter. */
export const phoneSnow = () => new Build().add({ geo: rbox({ width: 0.58, height: 0.03, depth: 0.06, radius: 0.012 }), color: SNOW, x: 0, y: 1.69, z: 0 });

/**
 * The billboard: its cream backing with a raised, bolted frame round the art, rails across its back, posts on concrete
 * footings braced with a cross of timbers, and lamps on arms over the top.
 */
export function billboardFrame() {
  const build = new Build(), fine = new Build(), wood = 0x6B4A35, cy = 2.05;
  build.add({ geo: rbox({ width: 2.85, height: 1.5, depth: 0.06, radius: 0.02 }), color: CREAM, x: 0, y: cy, z: 0 });
  frame({ build, color: shade(CREAM, 0.9), x: 0, y: cy, z: 0.05, width: 2.68, height: 1.34, time: 0.08, depth: 0.04, radius: 0.012 });
  for (const x of [-1.38, 0, 1.38]) for (const y of [cy - 0.715, cy + 0.715]) fine.add({ geo: K.dot, color: STEEL, x, y, z: 0.072, rot: null, scale: [0.018, 0.018, 0.008] });
  for (const y of [cy - 0.4, cy, cy + 0.4]) for (const x of [-1.38, 1.38]) fine.add({ geo: K.dot, color: STEEL, x, y, z: 0.072, rot: null, scale: [0.018, 0.018, 0.008] });
  for (const y of [1.55, 2.55]) build.add({ geo: rbox({ width: 2.8, height: 0.08, depth: 0.05, radius: 0.015 }), color: shade(wood, 0.8), x: 0, y, z: -0.055 });
  for (const scale2 of [-1, 1]) {
    build.add({ geo: tube({ top: 0.055, bottom: 0.065, height: 2.6, sides: 8 }), color: wood, x: scale2 * 1.15, y: 1.3, z: -0.1 });
    build.add({ geo: rbox({ width: 0.24, height: 0.12, depth: 0.24, radius: 0.03 }), color: 0x9AA5AE, x: scale2 * 1.15, y: 0.06, z: -0.1 });
    fine.add({ geo: rbox({ width: 0.16, height: 0.06, depth: 0.16, radius: 0.012 }), color: STEEL, x: scale2 * 1.15, y: 0.15, z: -0.1 });
    // a lamp on an arm over the top, its hood where the plain one was
    build.add({ geo: tube({ top: 0.018, bottom: 0.018, height: 0.12, sides: 6 }), color: INK, x: scale2 * 0.7, y: 2.86, z: -0.02 });
    rod({ build, radius: 0.016, color: INK, v3: [scale2 * 0.7, 2.92, -0.02], z: [scale2 * 0.7, 2.9, 0.19] });
    build.add({ geo: rbox({ width: 0.22, height: 0.07, depth: 0.14, radius: 0.025 }), color: NAVY, x: scale2 * 0.7, y: 2.85, z: 0.22, rot: [0.5, 0, 0] });
    fine.add({ geo: rbox({ width: 0.17, height: 0.01, depth: 0.09, radius: 0.004 }), color: 0xFFF4D0, ...positionAt(moved([0, -0.036, 0], [scale2 * 0.7, 2.85, 0.22], [0.5, 0, 0])), rot: [0.5, 0, 0] });
  }
  // a cross of timbers between the posts
  rod({ build, radius: 0.03, color: shade(wood, 0.9), v3: [-1.12, 0.25, -0.13], z: [1.12, 1.2, -0.13] });
  rod({ build, radius: 0.03, color: shade(wood, 0.9), v3: [1.12, 0.25, -0.16], z: [-1.12, 1.2, -0.16] });
  build.add({ geo: rbox({ width: 2.3, height: 0.06, depth: 0.05, radius: 0.015 }), color: shade(wood, 0.9), x: 0, y: 1.24, z: -0.12 });
  return { b: build, fine };
}
/** Snow along the billboard's top and on its lamps, for winter. */
export function billboardSnow() {
  const build = new Build().add({ geo: rbox({ width: 2.85, height: 0.05, depth: 0.09, radius: 0.02 }), color: SNOW, x: 0, y: 2.825, z: 0 });
  for (const scale2 of [-1, 1]) build.add({ geo: rbox({ width: 0.2, height: 0.03, depth: 0.12, radius: 0.012 }), color: SNOW, x: scale2 * 0.7, y: 2.9, z: 0.2, rot: [0.5, 0, 0] });
  return build;
}

/**
 * The newspaper box: a rounded blue body with a dark frame round its window, a hinge along the window's top and a pull
 * handle under it, the return slot, the coin box on top with its slot and price plate, on legs with foot pads.
 */
export function newsBox() {
  const build = new Build(), fine = new Build(), blue = 0x2F6FD0, rim = shade(blue, 0.62);
  build.add({ geo: rbox({ width: 0.56, height: 0.84, depth: 0.46, radius: 0.04 }), color: blue, x: 0, y: 0.58, z: 0 });
  build.add({ geo: rbox({ width: 0.58, height: 0.04, depth: 0.48, radius: 0.015 }), color: rim, x: 0, y: 0.18, z: 0 });
  frame({ build, color: rim, x: 0, y: 0.66, z: 0.24, width: 0.41, height: 0.49, time: 0.035, depth: 0.022, radius: 0.008 });
  fine.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.44, sides: 8 }), color: CHROME, x: 0, y: 0.945, z: 0.245, rot: [0, 0, Math.PI / 2] });
  fine.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.16, sides: 8 }), color: CHROME, x: 0, y: 0.36, z: 0.268, rot: [0, 0, Math.PI / 2] });
  for (const scale2 of [-1, 1]) fine.add({ geo: rbox({ width: 0.02, height: 0.02, depth: 0.04, radius: 0.006 }), color: CHROME, x: scale2 * 0.07, y: 0.36, z: 0.25 });
  build.add({ geo: rbox({ width: 0.3, height: 0.05, depth: 0.012, radius: 0.006 }), color: NAVY, x: 0, y: 0.3, z: 0.232 });
  fine.add({ geo: rbox({ width: 0.24, height: 0.012, depth: 0.004, radius: 0.002 }), color: RUBBER, x: 0, y: 0.3, z: 0.239 });
  for (const x of [-0.2, 0.2]) for (const z of [-0.15, 0.15]) {
    build.add({ geo: tube({ top: 0.025, bottom: 0.03, height: 0.16, sides: 8 }), color: SLATE, x, y: 0.08, z });
    build.add({ geo: rbox({ width: 0.08, height: 0.015, depth: 0.08, radius: 0.006 }), color: SLATE, x, y: 0.0075, z });
  }
  build.add({ geo: rbox({ width: 0.42, height: 0.06, depth: 0.32, radius: 0.02 }), color: CREAM, x: 0, y: 1.03, z: 0.02 });
  fine.add({ geo: rbox({ width: 0.1, height: 0.012, depth: 0.06, radius: 0.004 }), color: CHROME, x: 0.1, y: 1.066, z: 0.05 });
  fine.add({ geo: rbox({ width: 0.012, height: 0.006, depth: 0.04, radius: 0.002 }), color: RUBBER, x: 0.1, y: 1.072, z: 0.05 });
  fine.add({ geo: rbox({ width: 0.14, height: 0.035, depth: 0.004, radius: 0.002 }), color: GOLD, x: -0.08, y: 1.03, z: 0.181 });
  return { b: build, fine };
}
/** Snow on the newspaper box, for winter. */
export const newsSnow = () => new Build()
  .add({ geo: rbox({ width: 0.54, height: 0.03, depth: 0.44, radius: 0.015 }), color: SNOW, x: 0, y: 1.01, z: 0 })
  .add({ geo: rbox({ width: 0.4, height: 0.03, depth: 0.3, radius: 0.015 }), color: SNOW, x: 0, y: 1.072, z: 0.02 });

/**
 * The TV out in the snow: a rounded case with a lip round the screen, a badge and a power light, a bulge at the back,
 * on posts with collars and rubber-capped feet, and its power cable down to a box on the ground.
 */
export function bigTV() {
  const build = new Build(), fine = new Build(), cy = 1.6;
  build.add({ geo: rbox({ width: 2.0, height: 1.18, depth: 0.1, radius: 0.04 }), color: INK, x: 0, y: cy, z: 0 });
  frame({ build: fine, color: SLATE, x: 0, y: cy, z: 0.054, width: 1.85, height: 1.03, time: 0.02, depth: 0.012, radius: 0.004 });
  fine.add({ geo: rbox({ width: 0.14, height: 0.024, depth: 0.006, radius: 0.003 }), color: STEEL, x: 0, y: 1.045, z: 0.052 });
  fine.add({ geo: K.dot, color: 0x49C25B, x: 0.88, y: 1.045, z: 0.052, rot: null, scale: [0.011, 0.011, 0.005] });
  build.add({ geo: rbox({ width: 1.2, height: 0.7, depth: 0.12, radius: 0.05 }), color: shade(INK, 1.15), x: 0, y: cy, z: -0.1 });
  for (const scale2 of [-1, 1]) {
    build.add({ geo: rbox({ width: 0.08, height: 1.1, depth: 0.08, radius: 0.02 }), color: SLATE, x: scale2 * 0.7, y: 0.55, z: 0 });
    build.add({ geo: rbox({ width: 0.12, height: 0.12, depth: 0.12, radius: 0.02 }), color: shade(SLATE, 0.8), x: scale2 * 0.7, y: 1.02, z: 0 });
    for (const y of [0.99, 1.05]) fine.add({ geo: K.dot, color: STEEL, x: scale2 * 0.7, y, z: 0.061, rot: null, scale: [0.012, 0.012, 0.006] });
    build.add({ geo: rbox({ width: 0.12, height: 0.06, depth: 0.5, radius: 0.025 }), color: SLATE, x: scale2 * 0.7, y: 0.03, z: 0 });
    for (const z of [-1, 1]) fine.add({ geo: K.dome, color: RUBBER, x: scale2 * 0.7, y: 0, z: z * 0.24, rot: null, scale: [0.05, 0.03, 0.03] });
  }
  // the power cable, from the back of the set down to a box on the ground
  const cable = new CatmullRomCurve3([[0.45, 1.3, -0.16], [0.62, 1.05, -0.12], [0.76, 0.5, -0.08], [0.8, 0.04, -0.2], [1.15, 0.02, -0.35]]
    .map(point => new Vector3(...point)));
  fine.add({ geo: new TubeGeometry(cable, 16, 0.014, 5), color: RUBBER, x: 0, y: 0, z: 0 });
  fine.add({ geo: rbox({ width: 0.12, height: 0.07, depth: 0.09, radius: 0.02 }), color: 0x56636F, x: 1.22, y: 0.035, z: -0.36 });
  return { b: build, fine };
}
/** Snow along the TV's top, for winter. */
export const tvSnow = () => new Build().add({ geo: rbox({ width: 1.98, height: 0.035, depth: 0.1, radius: 0.015 }), color: SNOW, x: 0, y: 2.205, z: 0 });

/**
 * The blogger's camera (in the person's own space, held up to their face): a rounded body with a grip, a prism hump,
 * a flash on the hot shoe, a mode dial and shutter, and a lens with a focus ring and glass.
 */
export function bloggerCamera() {
  const build = new Build(), fine = new Build();
  build.add({ geo: rbox({ width: 0.28, height: 0.18, depth: 0.12, radius: 0.03 }), color: INK, x: 0, y: 1.06, z: 0.36 });
  build.add({ geo: rbox({ width: 0.07, height: 0.17, depth: 0.15, radius: 0.03 }), color: shade(INK, 0.75), x: 0.115, y: 1.055, z: 0.37 });
  build.add({ geo: rbox({ width: 0.1, height: 0.06, depth: 0.09, radius: 0.02 }), color: INK, x: 0, y: 1.165, z: 0.35 });
  build.add({ geo: rbox({ width: 0.08, height: 0.06, depth: 0.06, radius: 0.015 }), color: SLATE, x: -0.085, y: 1.185, z: 0.36 });
  fine.add({ geo: rbox({ width: 0.064, height: 0.036, depth: 0.006, radius: 0.003 }), color: 0xEEF4F8, x: -0.085, y: 1.19, z: 0.392 });
  fine.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.016, sides: 10 }), color: SLATE, x: 0.08, y: 1.158, z: 0.34 });
  fine.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.012, sides: 8 }), color: CHROME, x: 0.115, y: 1.152, z: 0.4 });
  build.add({ geo: tube({ top: 0.058, bottom: 0.062, height: 0.1, sides: 14 }), color: SLATE, x: 0.04, y: 1.05, z: 0.45, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: tube({ top: 0.066, bottom: 0.066, height: 0.03, sides: 14 }), color: INK, x: 0.04, y: 1.05, z: 0.43, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: tube({ top: 0.063, bottom: 0.063, height: 0.012, sides: 14 }), color: CHROME, x: 0.04, y: 1.05, z: 0.497, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: tube({ top: 0.045, bottom: 0.045, height: 0.006, sides: 14 }), color: GLASS, x: 0.04, y: 1.05, z: 0.502, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: K.dot, color: 0xBFD8EA, x: 0.025, y: 1.065, z: 0.505, rot: null, scale: [0.01, 0.01, 0.003] });
  return { b: build, fine };
}

// ======================= the restaurant (stage 2) =======================

/**
 * The chalk A-frame: each board (`s` 1 the front, -1 the back, turned as the plain ones) a wooden panel with a raised
 * frame round its chalkboard, a chalk tray with chalk on the front one, a hinge along the top and chains between.
 */
export function aFrame() {
  const build = new Build(), fine = new Build(), wood = 0x8A5A3B, chalk = 0x2D3B36;
  for (const scale2 of [-1, 1]) {
    const board = new Build(), bits = new Build();
    board.add({ geo: rbox({ width: 0.72, height: 1.04, depth: 0.04, radius: 0.012 }), color: shade(wood, 0.9), x: 0, y: 0, z: 0 });
    // the frame stands out on the board's outer face, round the painted chalkboard
    const z = scale2 * 0.0375;
    board.add({ geo: rbox({ width: 0.72, height: 0.084, depth: 0.035, radius: 0.012 }), color: wood, x: 0, y: 0.478, z });
    board.add({ geo: rbox({ width: 0.72, height: 0.106, depth: 0.035, radius: 0.012 }), color: wood, x: 0, y: -0.467, z });
    for (const x of [-1, 1]) board.add({ geo: rbox({ width: 0.065, height: 0.86, depth: 0.035, radius: 0.012 }), color: wood, x: x * 0.3275, y: 0.011, z });
    if (scale2 < 0) board.add({ geo: rbox({ width: 0.6, height: 0.86, depth: 0.01, radius: 0.003 }), color: chalk, x: 0, y: 0.011, z: -0.03 });
    else {
      board.add({ geo: rbox({ width: 0.6, height: 0.022, depth: 0.06, radius: 0.008 }), color: shade(wood, 0.85), x: 0, y: -0.425, z: 0.08 });
      bits.add({ geo: tube({ top: 0.008, bottom: 0.008, height: 0.07, sides: 6 }), color: 0xF4F1E8, x: -0.12, y: -0.403, z: 0.085, rot: [0, 0, Math.PI / 2] });
      bits.add({ geo: tube({ top: 0.008, bottom: 0.008, height: 0.05, sides: 6 }), color: 0xF7B3C4, x: 0.05, y: -0.403, z: 0.08, rot: [0, 0.4, Math.PI / 2] });
    }
    put({ build, sub: board, x: 0, y: 0.52, z: scale2 * 0.14, rx: -scale2 * 0.2 });
    put({ build: fine, sub: bits, x: 0, y: 0.52, z: scale2 * 0.14, rx: -scale2 * 0.2 });
  }
  build.add({ geo: tube({ top: 0.022, bottom: 0.022, height: 0.74, sides: 8 }), color: shade(wood, 0.75), x: 0, y: 1.03, z: 0, rot: [0, 0, Math.PI / 2] });
  for (const x of [-0.25, 0.25]) fine.add({ geo: rbox({ width: 0.06, height: 0.05, depth: 0.09, radius: 0.01 }), color: 0xC99A22, x, y: 1.025, z: 0 });
  for (const x of [-0.33, 0.33]) rod({ build: fine, radius: 0.006, color: STEEL, v3: [x, 0.3, -0.165], z: [x, 0.3, 0.165], sides: 5 });
  return { b: build, fine };
}
/** Snow along the A-frame's top, for winter. */
export const aFrameSnow = () => new Build().add({ geo: rbox({ width: 0.74, height: 0.05, depth: 0.13, radius: 0.022 }), color: SNOW, x: 0, y: 1.06, z: 0 });

/**
 * A paper lantern's trimmings (in its own swaying space, the paper's middle at 0): ribs round the paper, rounded caps
 * with rims, a brass knob, a hook and the cord it hangs by, and a knot and tassel under it.
 */
export function lanternTrim() {
  const build = new Build(), dark = INK, rib = shade(0xD63A2A, 0.62);
  for (const y of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]) {
    const radius = 0.3 * Math.sqrt(1 - (y / 0.42) ** 2) + 0.003;
    build.add({ geo: RIM, color: rib, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: radius });
  }
  for (const scale2 of [-1, 1]) {
    build.add({ geo: tube({ top: scale2 > 0 ? 0.15 : 0.18, bottom: scale2 > 0 ? 0.18 : 0.15, height: 0.07, sides: 14 }), color: dark, x: 0, y: scale2 * 0.4, z: 0 });
    build.add({ geo: BAND, color: shade(dark, 1.6), x: 0, y: scale2 * 0.37, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.18, 0.18, 0.25] });
  }
  build.add({ geo: K.dome, color: GOLD, x: 0, y: 0.435, z: 0, rot: null, scale: [0.05, 0.03, 0.05] });
  build.add({ geo: BAND, color: GOLD, x: 0, y: 0.49, z: 0, rot: null, scale: [0.03, 0.03, 0.3] });
  build.add({ geo: tube({ top: 0.006, bottom: 0.006, height: 0.58, sides: 5 }), color: dark, x: 0, y: 0.81, z: 0 });
  build.add({ geo: tube({ top: 0.006, bottom: 0.006, height: 0.08, sides: 5 }), color: dark, x: 0, y: -0.47, z: 0 });
  build.add({ geo: K.ball, color: GOLD, x: 0, y: -0.51, z: 0, rot: null, scale: 0.022 });
  build.add({ geo: tube({ top: 0.014, bottom: 0.04, height: 0.16, sides: 8 }), color: 0xD63A2A, x: 0, y: -0.6, z: 0 });
  return build;
}

/** The ring light's stand: tripod legs (`legs`: where each plain leg sits and its tilt) with feet and a hub, a two-part pole with a clamp, a housing behind the ring, and the phone in its holder. */
export function ringStand(legs: { at: V3; rot: V3 }[]) {
  const build = new Build(), fine = new Build(), metal = SLATE;
  for (const { at, rot } of legs) {
    build.add({ geo: tube({ top: 0.013, bottom: 0.016, height: 0.64, sides: 6 }), color: metal, x: at[0], y: at[1], z: at[2], rot });
    fine.add({ geo: K.dome, color: RUBBER, ...positionAt(moved([0, -0.32, 0], at, rot)), rot: null, scale: [0.03, 0.02, 0.03] });
  }
  build.add({ geo: tube({ top: 0.035, bottom: 0.045, height: 0.1, sides: 10 }), color: shade(metal, 1.2), x: 0, y: 0.58, z: 0 });
  build.add({ geo: tube({ top: 0.02, bottom: 0.022, height: 0.56, sides: 8 }), color: metal, x: 0, y: 0.73, z: 0 });
  build.add({ geo: tube({ top: 0.032, bottom: 0.032, height: 0.05, sides: 10 }), color: shade(metal, 1.3), x: 0, y: 1.0, z: 0 });
  fine.add({ geo: K.dot, color: INK, x: 0.035, y: 1.0, z: 0, rot: null, scale: [0.02, 0.015, 0.015] });
  build.add({ geo: tube({ top: 0.015, bottom: 0.015, height: 0.25, sides: 8 }), color: metal, x: 0, y: 1.13, z: 0 });
  build.add({ geo: HOUSING, color: metal, x: 0, y: 1.5, z: -0.03, rot: null, scale: [0.26, 0.26, 0.12] });
  build.add({ geo: rbox({ width: 0.1, height: 0.04, depth: 0.04, radius: 0.012 }), color: shade(metal, 1.2), x: 0, y: 1.245, z: -0.01 });
  // a little remote clipped on the pole
  fine.add({ geo: rbox({ width: 0.05, height: 0.08, depth: 0.03, radius: 0.01 }), color: INK, x: 0, y: 0.88, z: 0.03 });
  fine.add({ geo: K.dot, color: 0xFF5C8A, x: 0, y: 0.9, z: 0.046, rot: null, scale: [0.01, 0.01, 0.004] });
  // the holder and the phone in it: its lens to the chefs, its screen to whoever's filming
  rod({ build, radius: 0.008, color: metal, v3: [0, 1.27, -0.01], z: [0, 1.38, -0.01] });
  fine.add({ geo: rbox({ width: 0.02, height: 0.27, depth: 0.012, radius: 0.005 }), color: metal, x: 0, y: 1.5, z: -0.016 });
  for (const y of [1.372, 1.628]) fine.add({ geo: rbox({ width: 0.15, height: 0.022, depth: 0.03, radius: 0.008 }), color: metal, x: 0, y, z: 0 });
  fine.add({ geo: rbox({ width: 0.13, height: 0.24, depth: 0.015, radius: 0.008 }), color: INK, x: 0, y: 1.5, z: 0 });
  fine.add({ geo: rbox({ width: 0.112, height: 0.21, depth: 0.003, radius: 0.0015 }), color: GLASS, x: 0, y: 1.5, z: -0.008 });
  for (const y of [1.59, 1.555]) fine.add({ geo: tube({ top: 0.011, bottom: 0.011, height: 0.004, sides: 10 }), color: RUBBER, x: -0.035, y, z: 0.008, rot: [Math.PI / 2, 0, 0] });
  return { b: build, fine };
}

/** The critic's table: a round top with a rim on a pedestal, a plate of nigiri with chopsticks, the notebook and a pen. */
export function criticTable() {
  const build = new Build(), fine = new Build(), wood = 0x7A4A30, dark = 0x5B3424;
  build.add({ geo: tube({ top: 0.38, bottom: 0.38, height: 0.05, sides: 18 }), color: wood, x: 0.15, y: 0.74, z: 0 });
  build.add({ geo: RIM, color: shade(wood, 0.8), x: 0.15, y: 0.74, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.38, 0.38, 0.8] });
  build.add({ geo: tube({ top: 0.09, bottom: 0.05, height: 0.05, sides: 10 }), color: dark, x: 0.15, y: 0.695, z: 0 });
  build.add({ geo: tube({ top: 0.045, bottom: 0.05, height: 0.64, sides: 10 }), color: dark, x: 0.15, y: 0.37, z: 0 });
  build.add({ geo: tube({ top: 0.07, bottom: 0.2, height: 0.05, sides: 12 }), color: dark, x: 0.15, y: 0.025, z: 0 });
  // the plate of nigiri
  fine.add({ geo: tube({ top: 0.13, bottom: 0.1, height: 0.02, sides: 16 }), color: 0xFFFFFF, x: 0.25, y: 0.775, z: 0.12 });
  fine.add({ geo: RIM, color: 0xD5E2EA, x: 0.25, y: 0.785, z: 0.12, rot: [Math.PI / 2, 0, 0], scale: 0.118 });
  for (const [x, z, color2] of [[0.22, 0.12, 0xFF8A5C], [0.3, 0.13, 0xD8394B]] as const) {
    fine.add({ geo: rbox({ width: 0.06, height: 0.026, depth: 0.04, radius: 0.012 }), color: 0xFFFDF5, x, y: 0.798, z });
    fine.add({ geo: rbox({ width: 0.075, height: 0.014, depth: 0.05, radius: 0.006 }), color: color2, x, y: 0.817, z });
  }
  for (const dz of [0, 0.018]) fine.add({ geo: tube({ top: 0.004, bottom: 0.006, height: 0.24, sides: 5 }), color: 0xC9A66B, x: 0.27, y: 0.79, z: 0.235 + dz, rot: [0, 0, Math.PI / 2] });
  // the notebook, its spiral and lines, and a pen
  fine.add({ geo: rbox({ width: 0.16, height: 0.02, depth: 0.22, radius: 0.004 }), color: CREAM, x: 0.12, y: 0.775, z: -0.16 });
  for (let i = 0; i < 5; i++) fine.add({ geo: rbox({ width: 0.1, height: 0.002, depth: 0.008, radius: 0.001 }), color: 0xA8B2BA, x: 0.13, y: 0.786, z: -0.22 + i * 0.03 });
  for (let i = 0; i < 7; i++) fine.add({ geo: RIM, color: SLATE, x: 0.045, y: 0.786, z: -0.25 + i * 0.03, rot: [0, Math.PI / 2, 0], scale: 0.012 });
  fine.add({ geo: tube({ top: 0.007, bottom: 0.007, height: 0.15, sides: 6 }), color: NAVY, x: 0.24, y: 0.775, z: -0.14, rot: [Math.PI / 2, 0, 0.5] });
  return { b: build, fine };
}
/** The critic's chair (the seat's top 0.5 up, where they sit): a seat on four legs, its back with posts and slats. */
export function criticChair() {
  const build = new Build(), wood = 0x5B3424;
  build.add({ geo: rbox({ width: 0.38, height: 0.08, depth: 0.38, radius: 0.025 }), color: wood, x: -0.5, y: 0.46, z: 0 });
  for (const x of [-0.65, -0.35]) for (const z of [-0.15, 0.15]) build.add({ geo: tube({ top: 0.025, bottom: 0.022, height: 0.42, sides: 6 }), color: shade(wood, 0.85), x, y: 0.21, z });
  for (const z of [-0.155, 0.155]) build.add({ geo: rbox({ width: 0.05, height: 0.62, depth: 0.05, radius: 0.015 }), color: wood, x: -0.69, y: 0.76, z });
  build.add({ geo: rbox({ width: 0.06, height: 0.09, depth: 0.38, radius: 0.025 }), color: wood, x: -0.69, y: 1.03, z: 0 });
  for (const z of [-0.08, 0, 0.08]) build.add({ geo: rbox({ width: 0.03, height: 0.42, depth: 0.045, radius: 0.01 }), color: shade(wood, 1.1), x: -0.69, y: 0.74, z });
  for (const z of [-0.15, 0.15]) build.add({ geo: rbox({ width: 0.3, height: 0.03, depth: 0.03, radius: 0.01 }), color: shade(wood, 0.85), x: -0.5, y: 0.12, z });
  return build;
}

/**
 * The magazine rack: rounded sides with knobs on top and feet, shelves with a lip along the front, rails at the back,
 * and pages behind each cover (`covers`: each cover's middle, tilted back as the plain ones).
 */
export function rack(covers: V3[]) {
  const build = new Build(), fine = new Build(), wood = 0x7A4A30;
  for (const scale2 of [-1, 1]) {
    build.add({ geo: rbox({ width: 0.04, height: 1.24, depth: 0.34, radius: 0.015 }), color: wood, x: scale2 * 0.46, y: 0.62, z: 0 });
    build.add({ geo: rbox({ width: 0.08, height: 0.03, depth: 0.4, radius: 0.012 }), color: shade(wood, 0.8), x: scale2 * 0.46, y: 0.015, z: 0 });
    fine.add({ geo: K.ball, color: shade(wood, 1.15), x: scale2 * 0.46, y: 1.255, z: 0, rot: null, scale: 0.03 });
  }
  for (const y of [0.32, 0.8]) {
    const shelf = new Build()
      .add({ geo: rbox({ width: 0.9, height: 0.03, depth: 0.3, radius: 0.01 }), color: wood, x: 0, y: 0, z: 0 })
      .add({ geo: rbox({ width: 0.9, height: 0.06, depth: 0.02, radius: 0.008 }), color: shade(wood, 1.1), x: 0, y: 0.03, z: 0.15 });
    put({ build, sub: shelf, x: 0, y, z: 0.02, rx: 0.25 });
  }
  for (const y of [0.74, 1.22]) build.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.88, sides: 6 }), color: shade(wood, 0.8), x: 0, y, z: -0.035, rot: [0, 0, Math.PI / 2] });
  for (const at of covers) fine.add({ geo: rbox({ width: 0.35, height: 0.45, depth: 0.016, radius: 0.004 }), color: 0xF4F1EA, ...positionAt(moved([0, -0.01, -0.01], at, [-0.25, 0, 0])), rot: [-0.25, 0, 0] });
  return { b: build, fine };
}

/**
 * The cooking show's tripod (the plain legs' places and tilts): legs with clamps and rubber feet, a spreader, and the
 * pan base the camera sits on.
 */
export function tripod(legs: { at: V3; rot: V3 }[], len: number, top: number) {
  const build = new Build(), fine = new Build(), metal = SLATE;
  for (const { at, rot } of legs) {
    build.add({ geo: tube({ top: 0.02, bottom: 0.016, height: len, sides: 6 }), color: metal, x: at[0], y: at[1], z: at[2], rot });
    build.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.06, sides: 8 }), color: shade(metal, 1.4), ...positionAt(moved([0, 0.05, 0], at, rot)), rot });
    fine.add({ geo: K.dome, color: RUBBER, ...positionAt(moved([0, -len / 2, 0], at, rot)), rot: null, scale: [0.035, 0.02, 0.035] });
    rod({ build: fine, radius: 0.008, color: metal, v3: moved([0, -len * 0.18, 0], at, rot), z: [0, at[1] - len * 0.18 + 0.02, 0], sides: 5 });
  }
  build.add({ geo: tube({ top: 0.08, bottom: 0.1, height: 0.06, sides: 12 }), color: shade(metal, 1.2), x: 0, y: top - 0.06, z: 0 });
  build.add({ geo: tube({ top: 0.07, bottom: 0.07, height: 0.04, sides: 12 }), color: metal, x: 0, y: top - 0.015, z: 0 });
  return { b: build, fine };
}
/**
 * The TV camera (in its panning head, its base at -0.03): a rounded body with a control panel, a lens with a focus
 * ring, a hood and glass, a viewfinder with an eyecup, a carry handle, a seat under the tally light, and the pan handle.
 */
export function tvCamera() {
  const build = new Build(), fine = new Build(), body = 0x3C4C58;
  build.add({ geo: rbox({ width: 0.3, height: 0.3, depth: 0.55, radius: 0.045 }), color: body, x: 0, y: 0.12, z: 0 });
  fine.add({ geo: rbox({ width: 0.006, height: 0.16, depth: 0.28, radius: 0.003 }), color: shade(body, 0.75), x: 0.152, y: 0.12, z: -0.02 });
  for (const [y, z, color2] of [[0.17, -0.1, 0xFF5C5C], [0.17, -0.04, 0x49C25B], [0.08, -0.1, CHROME], [0.08, -0.04, CHROME]] as const) {
    fine.add({ geo: K.dot, color: color2, x: 0.156, y, z, rot: null, scale: [0.006, 0.018, 0.018] });
  }
  build.add({ geo: tube({ top: 0.11, bottom: 0.11, height: 0.2, sides: 16 }), color: INK, x: 0, y: 0.12, z: 0.36, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: tube({ top: 0.118, bottom: 0.118, height: 0.05, sides: 16 }), color: SLATE, x: 0, y: 0.12, z: 0.33, rot: [Math.PI / 2, 0, 0] });
  build.add({ geo: tube({ top: 0.135, bottom: 0.112, height: 0.09, sides: 16, open: true }), color: INK, x: 0, y: 0.12, z: 0.49, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: tube({ top: 0.095, bottom: 0.095, height: 0.005, sides: 16 }), color: GLASS, x: 0, y: 0.12, z: 0.462, rot: [Math.PI / 2, 0, 0] });
  fine.add({ geo: K.dot, color: 0xBFD8EA, x: -0.03, y: 0.15, z: 0.466, rot: null, scale: [0.018, 0.018, 0.004] });
  build.add({ geo: rbox({ width: 0.1, height: 0.14, depth: 0.18, radius: 0.03 }), color: INK, x: -0.2, y: 0.22, z: -0.1 });
  fine.add({ geo: tube({ top: 0.04, bottom: 0.05, height: 0.05, sides: 10 }), color: RUBBER, x: -0.2, y: 0.22, z: -0.215, rot: [Math.PI / 2, 0, 0] });
  build.add({ geo: ARCH, color: INK, x: 0.02, y: 0.27, z: -0.02, rot: [0, Math.PI / 2, 0], scale: [0.17, 0.09, 0.2] });
  fine.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.02, sides: 10 }), color: INK, x: 0.1, y: 0.275, z: 0.2 });
  // the pan handle, out the back and down, with a rubber grip
  rod({ build, radius: 0.013, color: SLATE, v3: [-0.04, -0.01, -0.25], z: [-0.16, -0.12, -0.62] });
  rod({ build: fine, radius: 0.022, color: RUBBER, v3: [-0.15, -0.11, -0.59], z: [-0.18, -0.135, -0.68] });
  return { b: build, fine };
}
/**
 * The studio light (around the plain one at `x`, `z`): a weighted base and pole, a housing behind the glowing panel
 * with barn doors, and the ON AIR sign's box (turned `signY`, at `signAt`) on a rod over it.
 */
export function studioLight({ x, z, signAt, signY }: { x: number; z: number; signAt: V3; signY: number }) {
  const build = new Build(), fine = new Build(), dark = INK;
  build.add({ geo: tube({ top: 0.17, bottom: 0.2, height: 0.04, sides: 14 }), color: SLATE, x, y: 0.02, z: z - 0.08 });
  build.add({ geo: tube({ top: 0.02, bottom: 0.024, height: 1.56, sides: 8 }), color: SLATE, x, y: 0.8, z: z - 0.08 });
  build.add({ geo: tube({ top: 0.032, bottom: 0.032, height: 0.05, sides: 10 }), color: shade(SLATE, 1.3), x, y: 0.9, z: z - 0.08 });
  fine.add({ geo: K.dot, color: INK, x: x + 0.035, y: 0.9, z: z - 0.08, rot: null, scale: [0.02, 0.015, 0.015] });
  const fz = z + 0.03, cy = 1.65;
  build.add({ geo: rbox({ width: 0.54, height: 0.46, depth: 0.1, radius: 0.03 }), color: SLATE, x, y: cy, z: z - 0.08 });
  for (const scale2 of [-1, 1]) {
    build.add({ geo: rbox({ width: 0.48, height: 0.01, depth: 0.08, radius: 0.004 }), color: SLATE, x, y: cy + scale2 * 0.225 + scale2 * 0.015, z: fz + 0.035, rot: [-scale2 * 0.41, 0, 0] });
    build.add({ geo: rbox({ width: 0.01, height: 0.38, depth: 0.07, radius: 0.004 }), color: SLATE, x: x + scale2 * 0.27 + scale2 * 0.014, y: cy, z: fz + 0.03, rot: [0, scale2 * 0.41, 0] });
  }
  build.add({ geo: tube({ top: 0.01, bottom: 0.01, height: 0.12, sides: 6 }), color: SLATE, x, y: 1.92, z: z - 0.05 });
  put({ build, sub: new Build().add({ geo: rbox({ width: 0.56, height: 0.22, depth: 0.05, radius: 0.02 }), color: dark, x: 0, y: 0, z: -0.03 }), x: signAt[0], y: signAt[1], z: signAt[2], rx: 0, ry: signY, rz: 0 });
  return { b: build, fine };
}

/**
 * The gourmet guide's pedestal and book: a plinth, a fluted column with a gold band, a moulding under the gold cap, and
 * the red book (turned as the plain one) with its pages, spine, a gold star on the cover and a ribbon.
 */
export function guidePedestal(star: Shape) {
  const build = new Build(), fine = new Build(), stone = CREAM;
  build.add({ geo: rbox({ width: 0.54, height: 0.08, depth: 0.54, radius: 0.02 }), color: shade(stone, 0.9), x: 0, y: 0.04, z: 0 });
  build.add({ geo: rbox({ width: 0.44, height: 0.8, depth: 0.44, radius: 0.03 }), color: stone, x: 0, y: 0.48, z: 0 });
  build.add({ geo: rbox({ width: 0.46, height: 0.03, depth: 0.46, radius: 0.01 }), color: GOLD, x: 0, y: 0.15, z: 0 });
  for (let index = 0; index < 4; index++) {
    for (const object of [-0.12, 0, 0.12]) {
      const [x, z] = index < 2 ? [object, (index ? 1 : -1) * 0.221] : [(index === 3 ? 1 : -1) * 0.221, object];
      fine.add({ geo: rbox({ width: index < 2 ? 0.03 : 0.006, height: 0.62, depth: index < 2 ? 0.006 : 0.03, radius: 0.002 }), color: shade(stone, 0.86), x, y: 0.52, z });
    }
  }
  build.add({ geo: rbox({ width: 0.5, height: 0.05, depth: 0.5, radius: 0.02 }), color: shade(stone, 0.95), x: 0, y: 0.905, z: 0 });
  build.add({ geo: rbox({ width: 0.5, height: 0.04, depth: 0.5, radius: 0.015 }), color: GOLD, x: 0, y: 0.96, z: 0 });
  const red = 0xC0392B, book = new Build(), bits = new Build();
  for (const scale2 of [-1, 1]) book.add({ geo: rbox({ width: 0.32, height: 0.014, depth: 0.42, radius: 0.005 }), color: red, x: 0, y: scale2 * 0.028, z: 0 });
  book.add({ geo: rbox({ width: 0.022, height: 0.07, depth: 0.42, radius: 0.01 }), color: shade(red, 0.8), x: -0.15, y: 0, z: 0 });
  book.add({ geo: rbox({ width: 0.29, height: 0.044, depth: 0.4, radius: 0.004 }), color: 0xFFF8EC, x: 0.008, y: 0, z: 0 });
  const emblem = new ExtrudeGeometry(star, { depth: 0.006, bevelEnabled: false });
  emblem.center();
  bits.add({ geo: emblem, color: GOLD, x: 0.01, y: 0.038, z: 0, rot: [-Math.PI / 2, 0, 0], scale: 0.55 });
  bits.add({ geo: rbox({ width: 0.25, height: 0.004, depth: 0.012, radius: 0.002 }), color: GOLD, x: 0.01, y: 0.036, z: -0.17 });
  bits.add({ geo: rbox({ width: 0.025, height: 0.12, depth: 0.004, radius: 0.002 }), color: GOLD, x: 0.06, y: -0.04, z: 0.213 });
  put({ build, sub: book, x: 0, y: 1.03, z: 0, rx: -0.2 });
  put({ build: fine, sub: bits, x: 0, y: 1.03, z: 0, rx: -0.2 });
  return { b: build, fine };
}

/** The flags' pegs on the string (`at`: each flag's top middle), and a bracket on the wall at each end (`X`, at `y`). */
export function flagPegs({ at, offsetX, y, wall }: { at: [x: number, y: number][]; offsetX: number; y: number; wall: number }) {
  const build = new Build();
  for (const [x, top] of at) for (const scale2 of [-1, 1]) build.add({ geo: rbox({ width: 0.022, height: 0.05, depth: 0.022, radius: 0.006 }), color: 0xC9A66B, x: x + scale2 * 0.12, y: top + 0.005, z: 0 });
  for (const scale3 of [-1, 1]) {
    build.add({ geo: rbox({ width: 0.03, height: 0.14, depth: 0.1, radius: 0.01 }), color: shade(0x6B4A35, 1), x: scale3 * (wall - 0.015), y, z: 0 });
    build.add({ geo: tube({ top: 0.01, bottom: 0.01, height: wall - offsetX, sides: 6 }), color: STEEL, x: scale3 * (offsetX + wall) / 2, y, z: 0, rot: [0, 0, Math.PI / 2] });
    build.add({ geo: BAND, color: STEEL, x: scale3 * offsetX, y, z: 0, rot: [0, Math.PI / 2, 0], scale: 0.025 });
  }
  return build;
}

/** A flag's plane `w` by `h`, rippled as if it had a breeze through it (for the waving flags on High). */
export function rippled<Item extends BufferGeometry>(point: Item, width: number) {
  const pos = point.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), factor = (x + width / 2) / width;
    pos.setZ(i, Math.sin(factor * Math.PI * 1.6) * 0.022 * (0.4 + factor) + y * 0.04);
  }
  point.computeVertexNormals();
  return point;
}

// ======================= drawings for the canvases =======================
// Drawn the way icons.ts draws its icons (bold flat shapes, an ink outline), in a box from -50 to 50 each way; icons.ts
// has most of the campaigns' emoji already, and these are the rest.
type Ctx = CanvasRenderingContext2D;
const OUTLINE = '#1B2733', TAU = Math.PI * 2;
function solid(context: Ctx, color: string, path: () => void) {
  context.beginPath(); path(); context.fillStyle = color; context.fill(); context.stroke();
}
function flat(context: Ctx, color: string, path: () => void) {
  context.beginPath(); path(); context.fillStyle = color; context.fill();
}
const dot = ({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number }) => { context.moveTo(x + radius, y); context.arc(x, y, radius, 0, TAU); };

/** A five-pointed star of radius `r`. */
function starPath({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number }) {
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5, factor = i % 2 ? radius * 0.45 : radius;
    if (i) context.lineTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor); else context.moveTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor);
  }
  context.closePath();
}

const OWN: Record<string, (context: Ctx) => void> = {
  /** 🐠 A yellow reef fish with blue stripes and an orange tail. */
  '🐠': context => {
    solid(context, '#F08A24', () => { context.moveTo(-18, 0); context.lineTo(-46, -22); context.lineTo(-38, 0); context.lineTo(-46, 22); context.closePath(); });
    solid(context, '#F08A24', () => { context.moveTo(-14, -18); context.quadraticCurveTo(0, -46, 22, -20); context.closePath(); });
    const body = () => { context.moveTo(42, 0); context.ellipse(6, 0, 36, 26, 0, 0, TAU); };
    solid(context, '#F7D038', body);
    context.save(); context.beginPath(); body(); context.clip();
    flat(context, '#2F6FD0', () => { context.rect(-10, -30, 9, 60); context.rect(14, -30, 7, 60); });
    context.restore();
    context.beginPath(); body(); context.stroke();
    solid(context, '#FFFFFF', () => dot({ context, x: 26, y: -6, radius: 6.5 }));
    flat(context, OUTLINE, () => dot({ context, x: 28, y: -6, radius: 3.2 }));
  },
  /** 💗 A pink heart with a shine. */
  '💗': context => {
    solid(context, '#FF5C8A', () => {
      context.moveTo(0, 38);
      context.bezierCurveTo(-30, 18, -46, 2, -46, -16); context.bezierCurveTo(-46, -34, -30, -42, -21, -42);
      context.bezierCurveTo(-9, -42, -2, -34, 0, -26); context.bezierCurveTo(2, -34, 9, -42, 21, -42);
      context.bezierCurveTo(30, -42, 46, -34, 46, -16); context.bezierCurveTo(46, 2, 30, 18, 0, 38);
      context.closePath();
    });
    flat(context, 'rgba(255,255,255,.7)', () => context.ellipse(-24, -20, 8, 12, -0.6, 0, TAU));
  },
  /** 🎵 A quaver: a round head, its stem and flag, outlined in white so it reads over anything. */
  '🎵': context => {
    const note = () => {
      context.moveTo(-6, 26); context.ellipse(-18, 26, 16, 11, -0.4, 0, TAU);
      context.moveTo(-6, 24); context.lineTo(-6, -40);
      context.moveTo(-6, -40); context.bezierCurveTo(6, -30, 30, -22, 20, 6);
    };
    context.strokeStyle = '#FFFFFF'; context.lineWidth = 16; context.beginPath(); note(); context.stroke();
    context.fillStyle = '#FFFFFF'; context.beginPath(); context.ellipse(-18, 26, 16, 11, -0.4, 0, TAU); context.fill();
    context.strokeStyle = '#23384A'; context.lineWidth = 8; context.beginPath(); context.moveTo(-6, 24); context.lineTo(-6, -40); context.bezierCurveTo(6, -30, 30, -22, 20, 6); context.stroke();
    context.fillStyle = '#23384A'; context.beginPath(); context.ellipse(-18, 26, 14, 10, -0.4, 0, TAU); context.fill();
    context.strokeStyle = OUTLINE; context.lineWidth = 4;
  },
  /** 😋 A happy face licking its lips. */
  '😋': context => {
    solid(context, '#FFD24A', () => dot({ context, x: 0, y: 0, radius: 44 }));
    context.lineWidth = 6;
    context.beginPath(); context.arc(-16, -8, 8, Math.PI * 1.1, Math.PI * 1.9); context.moveTo(24, -11); context.arc(16, -8, 8, Math.PI * 1.1, Math.PI * 1.9); context.stroke();
    context.beginPath(); context.arc(0, 6, 22, 0.15 * Math.PI, 0.85 * Math.PI); context.stroke();
    context.lineWidth = 4;
    solid(context, '#E85D75', () => { context.moveTo(18, 24); context.ellipse(10, 24, 9, 8, 0.3, 0, TAU); });
    flat(context, 'rgba(242,120,90,.45)', () => { dot({ context, x: -28, y: 10, radius: 7 }); dot({ context, x: 28, y: 8, radius: 7 }); });
  },
  /** 🍣 A piece of nigiri: rice under a slice of salmon. */
  '🍣': context => {
    solid(context, '#FFFDF5', () => { context.moveTo(-34, 4); context.roundRect(-34, -2, 68, 30, 12); });
    solid(context, '#FF8A5C', () => { context.moveTo(-40, -20); context.roundRect(-40, -22, 80, 26, 13); });
    context.lineWidth = 5; context.strokeStyle = '#FFD2BC';
    context.beginPath(); context.moveTo(-16, -18); context.lineTo(-8, 0); context.moveTo(2, -18); context.lineTo(10, 0); context.moveTo(20, -18); context.lineTo(26, -4); context.stroke();
    context.lineWidth = 4; context.strokeStyle = OUTLINE;
  },
};

/** Draws the picture for `icon` (an emoji) centred on (x, y), `size` across, as icons.ts does for the rest. */
export function adIcon({ context, icon, x, y, size }: { context: Ctx; icon: string; x: number; y: number; size: number }) {
  const own = OWN[icon];
  if (!own) { drawIcon({ context, icon, x, y, size }); return; }
  context.save();
  context.translate(x, y); context.scale(size / 100, size / 100);
  context.lineJoin = 'round'; context.lineCap = 'round'; context.lineWidth = 4; context.strokeStyle = OUTLINE;
  own(context);
  context.restore();
}

/** A row of `n` gold stars, centred on (x, y), each `size` across: the five-star ratings. */
export function starRow({ context, x, y, size, count: count2 = 5, color = '#F2A81D' }: { context: Ctx; x: number; y: number; size: number; count?: number; color?: string }) {
  context.save();
  context.fillStyle = color; context.strokeStyle = shadeCss(color); context.lineWidth = Math.max(1, size / 14); context.lineJoin = 'round';
  for (let i = 0; i < count2; i++) {
    context.beginPath(); starPath({ context, x: x + (i - (count2 - 1) / 2) * size * 0.95, y, radius: size / 2 }); context.fill(); context.stroke();
  }
  context.restore();
}
/** A darker edge for the stars. */
const shadeCss = (hex: string) => '#' + shade(parseInt(hex.slice(1), 16), 0.72).toString(16).padStart(6, '0');

function positionAt([x, y, z]: number[]) { return { x, y, z }; }
