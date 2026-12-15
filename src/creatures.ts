// The bosses (stage 3) are sea creatures, each taken from his name, built on the same jointed wrestler as the champion
// (rikishi.ts), so every one of them still stamps, slaps, grips and falls through the whole bout. A creature's parts
// hang on the wrestler's bones and move with them: a head on the neck, claws on the elbows, fins on the spine,
// tentacles and legs on the hips. The long soft ones (tentacles, whiskers, tails) are short chains of joints that sway.
// Each part is baked into one mesh per bone (kit.ts), like the wrestler's own.
import { BoxGeometry, CircleGeometry, ConeGeometry, Euler, ExtrudeGeometry, type Group, Matrix4, type Object3D, Quaternion, Shape, SphereGeometry, Vector3 } from 'three';
import { slimeFx } from './fx';
import { Build, K, quietly, shade } from './kit';
import type { Pose, RikishiModel } from './rikishi';

/** What each boss is. */
export type Kind = 'octopus' | 'crab' | 'catfish' | 'shark' | 'puffer';
/** How a wrestler looks: his skin and belt, and, for a boss, the creature he is, the pale of his belly, a crab's shell
 *  and a puffer's tan back. */
export interface Look { skin: number; belt: number; kind?: Kind; under?: number; shell?: number; back?: number }
/** Each creature's colours. */
export const LOOKS: Record<Kind, Look> = {
  octopus: { kind: 'octopus', skin: 0xC9739F, under: 0xE7B7CF, belt: 0x5B2A4A },
  crab: { kind: 'crab', skin: 0xE58A62, shell: 0xC2452B, under: 0xF2C9A0, belt: 0x5A2416 },
  catfish: { kind: 'catfish', skin: 0x6B6748, under: 0xCFC29C, belt: 0x3B342E },
  shark: { kind: 'shark', skin: 0x6F88A0, under: 0xEEF0F0, belt: 0x2B3440 },
  puffer: { kind: 'puffer', skin: 0x8E8358, back: 0x6E6542, under: 0xF2EEE2, belt: 0x2B2238 },
};
/** What each one shouts when his slap lands (on High, as the other words). */
export const SLAPS: Record<Kind, string[]> = {
  octopus: ['SPLAT!', 'SLAP!', 'THWAP!'], crab: ['SNIP!', 'CLACK!', 'SNAP!'], catfish: ['SPLOP!', 'SLAP!', 'GLORP!'],
  shark: ['CHOMP!', 'SLAP!', 'CHOMP!'], puffer: ['PAF!', 'POMF!', 'WHAP!'],
};

/** What building a creature hands back: whether he keeps the wrestler's hands, and what moves every frame. */
export interface Beast { hands: boolean; anim?: (time: number, dt: number, pose: Pose) => void }
/** What a creature is built with: the wrestler, a new bone (gone when he changes), a mesh baked onto a bone, and a
 *  chain of joints. */
export interface Kit {
  r: RikishiModel;
  bone(object: Object3D, x: number, y: number, z: number, rot?: V3 | null, scale?: number): Group;
  part(at: Object3D, make: (build: Build) => void): void;
}
type V3 = [number, number, number];

const SPH = quietly(() => new SphereGeometry(1, 12, 9)), CONE = quietly(() => new ConeGeometry(1, 1, 8)), BOX = quietly(() => new BoxGeometry(1, 1, 1));
/** A flat fin, swept back like a shark's: its base along x (-0.5 to 0.5, the front at -0.5), its tip 1 up and back
 *  past the base's end, 1 thick (z, centred). */
const FIN = quietly(() => {
  const shape = new Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(0.3, 0.6, 1.1, 1); shape.quadraticCurveTo(0.72, 0.5, 1, 0); shape.lineTo(0, 0);
  return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(-0.5, 0, -0.5);
});
/** A shark's tail fin, its root at the origin and running back along x: the top lobe long, the bottom short. */
const TAIL = quietly(() => {
  const shape = new Shape();
  shape.moveTo(0, 0.1); shape.quadraticCurveTo(0.3, 0.42, 0.78, 1); shape.quadraticCurveTo(0.42, 0.48, 0.38, 0.04);
  shape.quadraticCurveTo(0.5, -0.2, 0.62, -0.48); shape.quadraticCurveTo(0.24, -0.26, 0, -0.1); shape.lineTo(0, 0.1);
  return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.5);
});
/** The turn that lays a fin's x (its base) along `x` and its y (its height) along `y`. */
function lay(x: Vector3, y: Vector3): V3 {
  ee.setFromRotationMatrix(new Matrix4().makeBasis(x.normalize(), y.normalize(), x.clone().cross(y).normalize()));
  return [ee.x, ee.y, ee.z];
}
const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
const lerp = (first: number, second: number, factor: number) => first + (second - first) * factor;
/** The same number for the same `i`, between 0 and 1 (never the luck). */
const hash = (i: number) => { const x = Math.sin(i * 12.9898 + 0.7) * 43758.5453; return x - Math.floor(x); };
/** `c` darkened (`k` under 1) or paled toward white (`k` over 1). */
const tint = (color: number, factor: number) => factor < 1 ? shade(color, factor) : mixWhite(color, factor - 1);
function mixWhite(color: number, factor: number) {
  const ch = (scale2: number) => Math.round(((color >> scale2) & 255) + (255 - ((color >> scale2) & 255)) * factor);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** A soft chain hanging down from `p`: `n` joints `len` long, thinning from `r0` to `r1`; `flat` makes it a fin (thin
 *  side to side), `suck` puts a pale sucker on the front of each. */
function chain(kit: Kit, object: Object3D, count: number, len: number, r0: number, r1: number, color: number, object2: { flat?: boolean; suck?: number } = {}) {
  const js: Group[] = [];
  let at = object;
  for (let i = 0; i < count; i++) {
    const j = kit.bone(at, 0, i ? -len : 0, 0), rad = lerp(r0, r1, i / Math.max(1, count - 1));
    kit.part(j, build => {
      build.add(SPH, color, 0, -len / 2, 0, null, [object2.flat ? 0.022 : rad, len * 0.64, rad]);
      if (object2.suck) build.add(SPH, object2.suck, 0, -len / 2, rad * 0.82, null, [rad * 0.55, rad * 0.55, 0.015]);
    });
    js.push(j); at = j;
  }
  return js;
}
/** Broad shoulders: his arms set `w` further out, a yoke of muscle across the top of his back from one to the other,
 *  and rounder shoulders, in `c`. */
function broad(kit: Kit, width: number, color: number) {
  const rikishiModel = kit.r, x = 0.32 + 0.12 * rikishiModel.item + width;
  rikishiModel.arms.forEach(arm => { arm.sh.position.x = arm.s * x; kit.part(arm.sh, build => build.add(SPH, color, 0, -0.05, 0, null, [0.165, 0.17, 0.16])); });
  kit.part(rikishiModel.spine, build => build.add(SPH, color, 0, 0.6, -0.05, null, [x + 0.05, 0.17, 0.27 * rikishiModel.item]));
}
/** A round shape: its middle, its radii, and how it's turned. */
interface Round { at: V3; r: V3; rot?: V3 }
const qq = new Quaternion(), ee = new Euler(), vector = new Vector3(0, 0, 1), UP = new Vector3(0, 1, 0);

/** Balls for the puffer: a big one for his body, and a small one for the little parts of his face. */
const BALL = quietly(() => new SphereGeometry(1, 16, 12)), SMALL = quietly(() => new SphereGeometry(1, 8, 6));
/** A flat round spot (facing z). */
const DISC = quietly(() => new CircleGeometry(1, 6));
/** A spine: its root at the origin, its point 1 up along y. */
const SPIKE = quietly(() => new ConeGeometry(1, 1, 6, 1, true).translate(0, 0.5, 0));
/** A fan fin: its root at the origin, opening up along y to a scalloped edge 1 up, 1 wide (x), 1 thick (z, centred). */
const FAN = quietly(() => {
  const shape = new Shape();
  shape.moveTo(-0.07, 0); shape.quadraticCurveTo(-0.5, 0.5, -0.46, 0.86);
  const count = 5;
  for (let i = 0; i < count; i++) {
    const x0 = -0.46 + (0.92 * i) / count, x1 = -0.46 + (0.92 * (i + 1)) / count, y = (x: number) => 0.86 + 0.12 * Math.cos(x * 2.2);
    shape.quadraticCurveTo((x0 + x1) / 2, y((x0 + x1) / 2) + 0.07, x1, y(x1) - 0.02);
  }
  shape.quadraticCurveTo(0.5, 0.5, 0.07, 0); shape.lineTo(-0.07, 0);
  return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.5);
});

/** The turn that lays a shape's y along `y`, its x as near `x` as it can be. */
function orient(y: Vector3, x: Vector3): V3 {
  const yy = y.clone().normalize(), zz = x.clone().cross(yy).normalize(), xx = yy.clone().cross(zz).normalize();
  ee.setFromRotationMatrix(new Matrix4().makeBasis(xx, yy, zz));
  return [ee.x, ee.y, ee.z];
}
/** The turn that points a shape's y along `d`. */
function point(vector2: Vector3): V3 { ee.setFromQuaternion(qq.setFromUnitVectors(UP, vector2.clone().normalize())); return [ee.x, ee.y, ee.z]; }
/** Evenly spread directions over a ball (a Fibonacci spiral). */
function spread(count: number) {
  const out: Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, root2 = Math.sqrt(1 - y * y), angle = i * 2.39996;
    out.push(new Vector3(Math.cos(angle) * root2, y, Math.sin(angle) * root2));
  }
  return out;
}
/** Small round spots painted on the round `o` where `keep` says (by the direction out to them), each about `size` across. */
function spots(build: Build, round2: Round, count: number, size: number, color: number, seed: number, keep: (vector2: Vector3) => boolean) {
  const build2 = new Build(), mean = (round2.r[0] + round2.r[1] + round2.r[2]) / 3;
  for (let i = 0, made = 0; made < count && i < count * 10; i++) {
    const vector2 = new Vector3(hash(seed + i) * 2 - 1, hash(seed + i + 0.31) * 2 - 1, hash(seed + i + 0.63) * 2 - 1);
    if (vector2.lengthSq() > 1 || vector2.lengthSq() < 0.05) continue;
    vector2.normalize();
    if (!keep(vector2)) continue;
    made++;
    const sz = (size * (0.7 + hash(seed + i + 0.9) * 0.6)) / mean;
    ee.setFromQuaternion(qq.setFromUnitVectors(vector, vector2));
    build2.add(DISC, color, vector2.x, vector2.y, vector2.z, [ee.x, ee.y, ee.z], [sz, sz, 1]);
  }
  build.addAll(build2, new Matrix4().compose(new Vector3(...round2.at), qq.identity(), new Vector3(...round2.r)));
}
/** A puffer's big round eye bulging out along `d`: its socket, the dark ball, a gold ring round the pupil, a glint, and a heavy
 *  lid over the top of it slanted down to the middle, in a glare. */
function glare(build: Build, scale2: number, vector2: Vector3, vector3: Vector3, er: number, skin: number, brow: number, iris: number) {
  const vector4 = vector3.clone().normalize(), at = (factor: number) => vector2.clone().addScaledVector(vector4, factor), v3 = point(vector4);
  let vector5 = at(-er * 0.5); build.add(SPH, skin, vector5.x, vector5.y, vector5.z, null, [er * 1.12, er * 1.12, er * 1.12]);
  build.add(SPH, 0x1A1612, vector2.x, vector2.y, vector2.z, null, [er, er, er]);
  vector5 = at(er * 0.5); build.add(SPH, iris, vector5.x, vector5.y, vector5.z, v3, [er * 0.8, er * 0.56, er * 0.8]);
  vector5 = at(er * 0.72); build.add(SPH, 0x070605, vector5.x, vector5.y - er * 0.02, vector5.z, v3, [er * 0.36, er * 0.38, er * 0.36]);
  vector5 = at(er * 0.9); build.add(K.dot, 0xFFFFFF, vector5.x - scale2 * er * 0.22, vector5.y + er * 0.3, vector5.z, v3, [er * 0.14, er * 0.12, er * 0.14]);
  const yaw = Math.atan2(vector4.x, vector4.z);
  const lid = vector2.clone().addScaledVector(vector4, -er * 0.06); lid.y += er * 0.42; lid.x -= scale2 * er * 0.1;
  build.add(SPH, skin, lid.x, lid.y, lid.z, [0, yaw, scale2 * 0.34], [er * 1.04, er * 0.74, er * 1.04]);
  const bw = vector2.clone().addScaledVector(vector4, er * 0.3); bw.y += er * 0.72; bw.x -= scale2 * er * 0.3;
  build.add(SMALL, brow, bw.x, bw.y, bw.z, [0.3, yaw, scale2 * 0.5], [er * 0.85, er * 0.22, er * 0.55]);
}
/** `n` small spots scattered over the round `o` where `keep` says (by the direction out to them), each about `size`
 *  across. */
function dots(build: Build, round2: Round, count: number, size: number, color: number, seed: number, keep: (vector2: Vector3) => boolean, out = 1) {
  const build2 = new Build(), mean = (round2.r[0] + round2.r[1] + round2.r[2]) / 3;
  for (let i = 0, made = 0; made < count && i < count * 6; i++) {
    const vector2 = new Vector3(hash(seed + i) * 2 - 1, hash(seed + i + 0.31) * 2 - 1, hash(seed + i + 0.63) * 2 - 1).normalize();
    if (!keep(vector2)) continue;
    made++;
    const sz = (size * (0.6 + hash(seed + i + 0.9) * 0.7)) / mean;
    ee.setFromQuaternion(qq.setFromUnitVectors(vector, vector2));
    build2.add(K.dot, color, vector2.x * out, vector2.y * out, vector2.z * out, [ee.x, ee.y, ee.z], [sz, sz, sz * 0.3]);
  }
  build.addAll(build2, new Matrix4().compose(new Vector3(...round2.at), qq.setFromEuler(ee.set(...(round2.rot ?? [0, 0, 0]))), new Vector3(...round2.r)));
}
/** Mean, sleepy eyes: a white ball, a pupil (a bar, for the octopus), and a lid of his skin over the top half. */
function eye(build: Build, x: number, y: number, z: number, rad: number, skin: number, bar = false) {
  build.add(SPH, 0xF6EEDA, x, y, z, null, [rad, rad, rad]);
  if (bar) build.add(BOX, 0x15110F, x * 1.04, y, z + rad * 0.92, null, [rad * 1.1, rad * 0.32, 0.01]);
  else build.add(SPH, 0x15110F, x * 1.04, y - rad * 0.05, z + rad * 0.72, null, [rad * 0.52, rad * 0.52, rad * 0.4]);
  build.add(SPH, skin, x, y + rad * 0.42, z + rad * 0.05, null, [rad * 1.12, rad * 0.62, rad * 1.08]);
}

export const BEASTS: Record<Kind, (kit: Kit, look: Look) => Beast> = {
  // Hakkaku 八角, "eight corners": the octopus. A mantle swelling up behind his head, big barred eyes under heavy
  // lids, arms that end in curling tentacles with suckers, and four more tentacles hanging from under his belt: eight
  // limbs, swaying while he waits and thrashing in the fight. (He squirts ink: dohyo.ts.)
  octopus(kit, look) {
    const rikishiModel = kit.r, sk = look.skin, dk = tint(sk, 0.72), pale = tint(sk, 1.55), item = rikishiModel.item;
    kit.part(rikishiModel.neck, build => {
      build.add(SPH, sk, 0, 0.12, 0.02, null, [0.23, 0.21, 0.22]);
      const mantle: Round = { at: [0, 0.37, -0.15], r: [0.25, 0.34, 0.27], rot: [-0.55, 0, 0] };
      build.add(SPH, sk, ...mantle.at, mantle.rot, mantle.r);
      dots(build, mantle, 12, 0.05, dk, 3, vector2 => vector2.y > -0.4);
      for (const scale2 of [-1, 1]) eye(build, scale2 * 0.125, 0.16, 0.13, 0.072, sk, true);
      build.add(K.post, sk, 0.2, 0.06, 0.05, [0, 0, -1.15], [0.035, 0.11, 0.035]);
    });
    const arms = rikishiModel.arms.map(arm => chain(kit, kit.bone(arm.el, 0, -0.2, 0.01), 4, 0.1, 0.07, 0.028, sk, { suck: pale }));
    const skirt = [-150, -100, 100, 150].map((deg, i) => {
      const angle = (deg * Math.PI) / 180, base = kit.bone(rikishiModel.hips, Math.sin(angle) * 0.3 * item, -0.1, Math.cos(angle) * 0.28 * item, [0, angle, 0]);
      return { js: chain(kit, base, 5, 0.12, 0.08, 0.026, sk, { suck: pale }), ph: i * 1.7 };
    });
    return {
      hands: false,
      anim(time) {
        const low = clamp01((0.57 - rikishiModel.hips.position.y) * 2.4), wild = 1 + rikishiModel.agitate * 1.5;
        skirt.forEach(time2 => time2.js.forEach((j, index) => { j.rotation.set(-((index ? 0.25 : 0.3) + low * 0.22 + 0.13 * wild * Math.sin(time * 2.6 * wild + index * 0.9 + time2.ph)), 0, 0.08 * Math.sin(time * 1.7 + index + time2.ph)); }));
        arms.forEach((js, i) => js.forEach((j, index) => { j.rotation.set(-(0.32 + 0.14 * Math.sin(time * 3.1 + index * 0.8 + i * 2)), 0, (i ? 1 : -1) * 0.12 * Math.sin(time * 2.2 + index)); }));
      },
    };
  },

  // Yokobashiri 横走り, "running sideways": the crab. A red shell over his back and shoulders with spikes round its
  // rim, eyes on stalks, mouthparts that never stop, one claw and one huge one (a fiddler crab's) that open as he winds
  // up and snap shut on the slap, armoured shins and forearms, and two thin legs a side out from his belt. (He walks in
  // sideways: dohyo.ts.)
  crab(kit, look) {
    const rikishiModel = kit.r, SH = look.shell!, TIP = 0xF4E2C8, item = rikishiModel.item;
    kit.part(rikishiModel.spine, build => {
      const shell: Round = { at: [0, 0.52, -0.13 * item], r: [0.5 * item + 0.14, 0.34, 0.3 * item] };
      build.add(SPH, SH, ...shell.at, null, shell.r);
      dots(build, shell, 8, 0.05, tint(SH, 0.8), 11, vector2 => vector2.z < 0.2);
      for (let i = -3; i <= 3; i++) build.add(CONE, tint(SH, 1.15), i * (0.13 * item + 0.045), 0.84 - Math.abs(i) * 0.045 - (Math.abs(i) > 2 ? 0.06 : 0), -0.1 * item, [0, 0, -i * 0.32], [0.035, 0.11, 0.035]);
    });
    kit.part(rikishiModel.neck, build => {
      build.add(SPH, SH, 0, 0.09, 0.06, null, [0.22, 0.13, 0.19]);
      for (const scale2 of [-1, 1]) {
        build.add(K.post, SH, scale2 * 0.075, 0.24, 0.12, [0, 0, -scale2 * 0.28], [0.02, 0.16, 0.02]);
        build.add(SPH, 0x15110F, scale2 * 0.098, 0.33, 0.12, null, [0.048, 0.048, 0.048]);
        build.add(SPH, 0xFFFFFF, scale2 * 0.105, 0.345, 0.16, null, [0.012, 0.012, 0.01]);
      }
    });
    const mouth = [-1, 1].map(scale2 => { const group = kit.bone(rikishiModel.neck, scale2 * 0.035, 0.03, 0.235); kit.part(group, build => build.add(BOX, TIP, 0, 0, 0, null, [0.05, 0.06, 0.03])); return group; });
    // armour on the shoulders, forearms, shins and feet
    broad(kit, 0.14, SH);
    rikishiModel.arms.forEach(arm => { kit.part(arm.sh, build => build.add(SPH, SH, 0, -0.01, 0, null, [0.2, 0.15, 0.19])); kit.part(arm.el, build => build.add(SPH, SH, 0, -0.11, 0, null, [0.105, 0.15, 0.105])); });
    rikishiModel.legs.forEach(leg => { kit.part(leg.knee, build => build.add(SPH, SH, 0, -0.11, 0, null, [0.15, 0.165, 0.16])); kit.part(leg.foot, build => build.add(SPH, SH, 0, -0.035, 0.05, null, [0.106, 0.05, 0.156])); });
    // the claws: a palm, a fixed finger, and a jaw that snaps; the right one huge
    const jaws = rikishiModel.arms.map((arm, i) => {
      const group = kit.bone(arm.el, 0, -0.22, 0.01, null, i ? 2.2 : 1.15);
      kit.part(group, build => {
        build.add(SPH, SH, 0, -0.05, 0, null, [0.085, 0.09, 0.075]);
        build.add(SPH, SH, 0, -0.16, 0.03, null, [0.04, 0.11, 0.042]); build.add(SPH, TIP, 0, -0.255, 0.035, null, [0.026, 0.04, 0.026]);
        for (let index = 0; index < 3; index++) build.add(K.dot, TIP, 0, -0.12 - index * 0.04, 0, null, [0.012, 0.012, 0.012]);
      });
      const jaw = kit.bone(group, 0, -0.08, -0.025);
      kit.part(jaw, build => { build.add(SPH, SH, 0, -0.075, 0, null, [0.034, 0.09, 0.036]); build.add(SPH, TIP, 0, -0.155, 0, null, [0.022, 0.034, 0.022]); });
      return jaw;
    });
    // two thin legs a side, out from the belt
    const legs: { root: Group; kn: Group; s: number; ph: number }[] = [];
    for (const scale2 of [-1, 1]) for (const [z, len, ph] of [[0.06, 1, 0], [-0.16, 0.92, 1.3]]) {
      const root = kit.bone(rikishiModel.hips, scale2 * 0.35 * item, 0.03, z * item);
      kit.part(root, build => build.add(SPH, SH, 0, -0.14, 0, null, [0.034, 0.16, 0.034]));
      const kn = kit.bone(root, 0, -0.28, 0);
      kit.part(kn, build => { build.add(SPH, SH, 0, -0.22 * len, 0, null, [0.027, 0.24 * len, 0.027]); build.add(SPH, TIP, 0, -0.44 * len, 0, null, [0.016, 0.03, 0.016]); });
      legs.push({ root, kn, s: scale2, ph: ph + (scale2 > 0 ? 0.6 : 0) });
    }
    return {
      hands: false,
      anim(time, _, pose) {
        const low = clamp01((0.57 - rikishiModel.hips.position.y) * 2.4);
        legs.forEach(leg => { leg.root.rotation.z = leg.s * (1.95 - low * 0.35 + 0.08 * Math.sin(time * 7 + leg.ph)); leg.kn.rotation.z = -leg.s * (1.55 - low * 0.4 + 0.1 * Math.sin(time * 7 + leg.ph + 1)); });
        jaws.forEach((j, i) => { const entry = i ? pose.a1e : pose.a0e, snap = Math.sin(time * 3.3 + i * 2) > 0.92 ? 0 : 1; j.rotation.x = (0.08 + 0.55 * clamp01(entry / 1.4)) * snap + 0.05; });
        mouth.forEach((group, i) => { group.rotation.x = Math.sin(time * 9 + i * Math.PI) * 0.25; });
      },
    };
  },

  // Dobu どぶ, "the gutter": a namazu, the mud catfish of Japanese legend whose thrashing shakes the earth. A wide flat
  // head with a mouth from ear to ear and tiny yellow eyes, long whiskers that sway, a mottled slimy hide that drips, a
  // low fin down his back and a tail behind his belt. (His stamps shake the ring: dohyo.ts.)
  catfish(kit, look) {
    const rikishiModel = kit.r, sk = look.skin, dk = tint(sk, 0.68), item = rikishiModel.item;
    broad(kit, 0.13, sk);
    kit.part(rikishiModel.neck, build => {
      const head: Round = { at: [0, 0.1, 0.06], r: [0.3, 0.16, 0.27] };
      build.add(SPH, sk, ...head.at, null, head.r);
      dots(build, head, 8, 0.06, dk, 21, vector2 => vector2.y > 0);
      build.add(SPH, look.under!, 0, 0.01, 0.12, null, [0.27, 0.08, 0.22]);
      build.add(SPH, tint(look.under!, 1.1), 0, 0.05, 0.2, null, [0.262, 0.036, 0.125]);
      build.add(SPH, 0x2A1E1A, 0, 0.05, 0.205, null, [0.25, 0.02, 0.125]);
      for (const scale2 of [-1, 1]) { build.add(SPH, 0xD8C24A, scale2 * 0.215, 0.16, 0.19, null, [0.042, 0.042, 0.03]); build.add(SPH, 0x0E0B09, scale2 * 0.225, 0.162, 0.205, null, [0.024, 0.026, 0.02]); }
    });
    kit.part(rikishiModel.chestAt, build => dots(build, { at: [0, 0, 0], r: [0.44 * item, 0.3, 0.36 * item] }, 12, 0.08, dk, 31, vector2 => vector2.z < 0.3));
    // whiskers: two long ones from the corners of his mouth, two short under his chin
    const whisk = [-1, 1].flatMap(scale2 => [
      { js: chain(kit, kit.bone(rikishiModel.neck, scale2 * 0.24, 0.055, 0.21, [0, scale2 * 0.3, scale2 * 0.95]), 6, 0.095, 0.026, 0.01, dk), s: scale2, ph: scale2, long: true },
      { js: chain(kit, kit.bone(rikishiModel.neck, scale2 * 0.07, -0.04, 0.22, [0, 0, scale2 * 0.3]), 3, 0.06, 0.013, 0.006, dk), s: scale2, ph: scale2 + 2, long: false },
    ]);
    // the fin down his back, and his tail
    kit.part(rikishiModel.spine, build => build.add(SPH, dk, 0, 0.7, -0.27 * item, [0.5, 0, 0], [0.022, 0.2, 0.2]));
    const tail = chain(kit, kit.bone(rikishiModel.hips, 0, -0.05, -0.34 * item, [0.55, 0, 0]), 3, 0.17, 0.12, 0.17, dk, { flat: true });
    let drip = 0;
    const at = new Vector3();
    return {
      hands: true,
      anim(time, dt) {
        whisk.forEach(winner => winner.js.forEach((j, index) => { j.rotation.set((winner.long ? 0.12 : 0.05) * Math.sin(time * 2 + index * 0.7 + winner.ph) - (winner.long ? 0.12 : 0), 0, winner.s * (winner.long ? 0.06 + 0.06 * Math.sin(time * 1.6 + index + winner.ph) : 0.04)); }));
        tail.forEach((j, index) => { j.rotation.set(0.18, 0, 0.22 * Math.sin(time * 2.4 - index * 0.8) * (1 + rikishiModel.agitate)); });
        // slime: a drip off him now and then
        drip -= dt;
        if (drip < 0 && rikishiModel.visible) { drip = 0.35 + hash(time) * 0.6; slimeFx((hash(time * 3) > 0.5 ? rikishiModel.arms[hash(time * 7) > 0.5 ? 0 : 1].hand : rikishiModel.bellyAt).getWorldPosition(at)); }
      },
    };
  },

  // Samehada 鮫肌, "shark skin": the shark. A shark's head with a snout, a wide grin full of teeth, gill slits and an
  // old scar across one eye, blue-grey over a white belly; a tall fin on his back that reads from the far camera, fins
  // on his forearms, and a tail behind his belt that swishes.
  shark(kit, look) {
    const rikishiModel = kit.r, sk = look.skin, dk = tint(sk, 0.7), item = rikishiModel.item;
    broad(kit, 0.15, sk);
    // his head twice a man's, as a shark's is to its body: sat low on his shoulders, no neck
    const head = kit.bone(rikishiModel.neck, 0, -0.12, 0.02, null, 2);
    kit.part(head, build => {
      // a torpedo of a skull tapering to a pointed snout, white underneath, the mouth slung under the snout
      build.add(SPH, sk, 0, 0.13, 0.04, [0.08, 0, 0], [0.19, 0.16, 0.25]);
      build.add(SPH, sk, 0, 0.14, 0.23, [0.18, 0, 0], [0.1, 0.085, 0.2]);
      build.add(SPH, look.under!, 0, 0.06, 0.11, [0.06, 0, 0], [0.165, 0.07, 0.23]);
      // the grin: a wide open mouth under the snout, rows of teeth top and bottom
      build.add(SPH, 0x3A1418, 0, 0.08, 0.22, [0.1, 0, 0], [0.135, 0.045, 0.11]);
      for (let i = 0; i < 9; i++) {
        const x = -0.11 + i * 0.0275, z = 0.22 + 0.105 * Math.sqrt(Math.max(0, 1 - (x / 0.135) ** 2));
        build.add(CONE, 0xFBF8F0, x, 0.105, z - 0.006, [Math.PI, 0, 0], [0.013, 0.04, 0.013]);
        if (i < 8) build.add(CONE, 0xFBF8F0, x + 0.014, 0.055, z - 0.012, null, [0.012, 0.034, 0.012]);
      }
      for (const scale2 of [-1, 1]) {
        // small black eyes on the sides, a hard ridge over each
        build.add(SPH, 0x0E0B09, scale2 * 0.15, 0.165, 0.16, null, [0.026, 0.028, 0.026]);
        build.add(SPH, sk, scale2 * 0.145, 0.188, 0.165, [0, 0, scale2 * 0.35], [0.045, 0.018, 0.04]);
        // gill slits behind
        for (let index = 0; index < 3; index++) build.add(BOX, dk, scale2 * 0.185, 0.1, -0.06 + index * 0.04, [0, 0, scale2 * 0.12], [0.01, 0.09, 0.012]);
      }
      // an old scar across his left eye
      build.add(BOX, 0xE9D4CC, 0.155, 0.17, 0.165, [0.6, 0, 0.2], [0.01, 0.11, 0.013]);
    });
    // grey all over his back, white only down his front (the chest and belly are pale under it)
    kit.part(rikishiModel.chestAt, build => build.add(SPH, sk, 0, 0.03, -0.08, null, [0.45 * item, 0.29, 0.33 * item]));
    kit.part(rikishiModel.bellyAt, build => build.add(SPH, sk, 0, 0, -0.1, null, [0.43 * item, 0.3, 0.33 * item]));
    // the fin on his back, standing up off the top of it and swept back
    kit.part(rikishiModel.spine, build => build.add(FIN, sk, 0, 0.74, -0.07 - 0.21 * item, lay(new Vector3(0, -0.42, -0.91), new Vector3(0, 0.91, -0.42)), [0.42, 0.5, 0.045]));
    // a fin trailing back off each forearm
    rikishiModel.arms.forEach(arm => kit.part(arm.el, build => build.add(FIN, sk, arm.s * 0.02, -0.12, -0.07, lay(new Vector3(0, -1, 0), new Vector3(arm.s * 0.15, 0, -1)), [0.18, 0.13, 0.03])));
    // and his tail behind the belt: a thick root, the long top lobe and the short bottom one
    const tail = kit.bone(rikishiModel.hips, 0, -0.03, -0.34 * item, [-0.25, 0, 0]);
    kit.part(tail, build => {
      build.add(SPH, sk, 0, 0, -0.08, null, [0.06, 0.08, 0.15]);
      build.add(TAIL, sk, 0, 0, -0.17, lay(new Vector3(0, 0, -1), new Vector3(0, 1, 0)), [0.42, 0.42, 0.035]);
    });
    return {
      hands: true,
      anim(time) { tail.rotation.y = 0.3 * Math.sin(time * 2.2) * (1 + rikishiModel.agitate); },
    };
  },

  // Fukure 膨れ, "swollen": Mr. Fugu's own champion, a porcupine puffer (harisenbon) on the wrestler's body. At rest he's
  // a fat round fish no bigger than a 200 kg wrestler: olive-tan over the back with small dark spots and his spines laid
  // flat, pale down the front, a broad blunt head with no neck, big gold eyes under scowling lids, thick pale lips drawn
  // back off the beak, fan fins fluttering behind his eyes and a tail behind his belt. Angry, he blows up into a ball
  // half as big again, every spine standing out.
  puffer(kit, look) {
    const rikishiModel = kit.r, item = rikishiModel.item, sk = look.skin, bk = look.back ?? shade(sk, 0.85), pale = look.under!, SPOT = 0x2A2116;
    const FINC = 0xD9CC9C, QUILL = 0xF3EEE0, IRIS = 0xE8C640, LIP = 0xEADCC6;

    // ---- his trunk: a fish's body from the belt up, tan over the back and sides, pale down the front ----
    // At rest it's a wrestler's chest and belly and no bigger; blown up it's a ball. Its shape is the bone's scale: the
    // shell is a unit ball.
    const REST = { at: new Vector3(0, 0.38, 0.03), r: new Vector3(0.465 * item, 0.52, 0.425 * item) };
    const PUFF = { at: new Vector3(0, 0.6, 0.06), r: new Vector3(0.6 * item, 0.74, 0.56 * item) };
    const orb = kit.bone(rikishiModel.spine, 0, 0, 0);
    kit.part(orb, build => {
      build.add(BALL, pale, 0, -0.1, 0.16, null, [0.92, 0.9, 0.86]);
      build.add(BALL, sk, 0, 0.03, -0.08, null, [1, 0.97, 0.93]);
      build.add(BALL, bk, 0, 0.13, -0.16, null, [0.95, 0.9, 0.86]);
      const tan = (vector2: Vector3) => vector2.z < 0.25 || vector2.y > 0.55;
      spots(build, { at: [0, 0.06, -0.08], r: [1, 0.95, 0.93] }, 46, 0.055, SPOT, 7, tan);
      // the spines laid flat, pointing down his back as a fish's point to its tail
      for (const vector2 of spread(150)) {
        if (!tan(vector2) || vector2.y < -0.6 || (Math.abs(vector2.x) > 0.75 && Math.abs(vector2.y) < 0.5 && vector2.z > -0.3)) continue;
        const point2 = new Vector3(vector2.x, 0.06 + vector2.y * 0.95, -0.08 + vector2.z * 0.93).multiplyScalar(0.99);
        const down = new Vector3(0, -1, 0).addScaledVector(vector2, vector2.y).normalize().addScaledVector(vector2, 0.28);
        build.add(SPIKE, QUILL, point2.x, point2.y, point2.z, point(down), [0.028, 0.15, 0.028]);
      }
    });
    // and his spines standing out, hidden inside him until he swells
    const PR = PUFF.r, quills = kit.bone(rikishiModel.spine, 0, 0, 0);
    kit.part(quills, build => {
      for (const vector2 of spread(150)) {
        if (vector2.y < -0.5) continue; // the belt
        if (vector2.z > 0.5 && vector2.y > -0.25 && Math.abs(vector2.x) < 0.6) continue; // his face
        if (Math.abs(vector2.x) > 0.8 && Math.abs(vector2.y) < 0.35) continue; // his arms
        const len = 0.24 + 0.07 * hash(vector2.x * 31 + vector2.y * 7);
        const point2 = new Vector3(vector2.x * PR.x, vector2.y * PR.y, vector2.z * PR.z).multiplyScalar(0.9);
        const nrm = new Vector3(vector2.x / PR.x, vector2.y / PR.y, vector2.z / PR.z).normalize();
        build.add(SPIKE, QUILL, point2.x, point2.y, point2.z, point(nrm), [0.032, len, 0.032]);
      }
    });

    // ---- his head: broad and blunt, the top of his body with no neck between; big gold eyes bulging out of its sides
    // under heavy lids, thick lips drawn back off the beak, and a fan fin behind each eye. Blown up, it swells with the
    // ball and rides on its front, so the face stays on him ----
    const head = kit.bone(rikishiModel.neck, 0, -0.06, 0.08);
    const HD: Round = { at: [0, 0.1, 0], r: [0.6, 0.4, 0.52] };
    kit.part(head, build => {
      build.add(BALL, sk, ...HD.at, null, HD.r);
      build.add(BALL, bk, 0, 0.15, -0.07, null, [0.57, 0.36, 0.47]);
      build.add(BALL, pale, 0, -0.06, 0.1, null, [0.55, 0.3, 0.45]);
      spots(build, HD, 22, 0.04, SPOT, 3, vector2 => vector2.y > 0.25 && vector2.z < 0.6);
      for (const vector2 of spread(60)) {
        if (vector2.y < 0.2 || vector2.z > 0.4) continue;
        const point2 = new Vector3(vector2.x * 0.6, 0.1 + vector2.y * 0.4, vector2.z * 0.52).multiplyScalar(0.99);
        const back = new Vector3(0, 0.15, -1).addScaledVector(vector2, 0.35);
        build.add(SPIKE, QUILL, point2.x, point2.y, point2.z, point(back), [0.026, 0.13, 0.026]);
      }
      // the blunt snout, and its thick pale lips in a scowl round the beak, the teeth bared between them
      build.add(SPH, pale, 0, -0.03, 0.42, null, [0.25, 0.15, 0.16]);
      build.add(SMALL, 0x2A1414, 0, -0.02, 0.565, null, [0.12, 0.05, 0.03]);
      for (const scale2 of [-1, 1]) {
        // the lips, thick and drawn back off the teeth, down at the corners
        build.add(SMALL, LIP, scale2 * 0.07, 0.035, 0.555, [0, scale2 * 0.4, -scale2 * 0.32], [0.09, 0.032, 0.045]);
        build.add(SMALL, LIP, scale2 * 0.065, -0.075, 0.55, [0, scale2 * 0.4, -scale2 * 0.1], [0.085, 0.034, 0.045]);
        build.add(SMALL, LIP, scale2 * 0.135, -0.035, 0.515, null, [0.03, 0.045, 0.035]);
        // and the beak bared between them: two teeth over two, fused, a notch between
        build.add(BOX, 0xFFFDF5, scale2 * 0.027, 0.0, 0.585, [0, 0, -scale2 * 0.14], [0.05, 0.034, 0.016]);
        build.add(BOX, 0xFFFDF5, scale2 * 0.025, -0.045, 0.582, [0, 0, scale2 * 0.1], [0.046, 0.03, 0.016]);
      }
      for (const scale3 of [-1, 1]) glare(build, scale3, new Vector3(scale3 * 0.36, 0.19, 0.31), new Vector3(scale3 * 0.55, 0.3, 0.78), 0.165, sk, shade(bk, 0.7), IRIS);
    });
    const pecs = rikishiModel.arms.map(arm => {
      const at = kit.bone(head, arm.s * 0.57, 0.04, -0.08, orient(new Vector3(arm.s * 0.85, 0.15, -0.5), new Vector3(0, 1, 0)));
      const fl = kit.bone(at, 0, 0, 0);
      kit.part(fl, build => { build.add(FAN, FINC, 0, 0, 0, null, [0.34, 0.34, 0.018]); for (const x of [-0.06, 0, 0.06]) build.add(K.post, shade(FINC, 0.85), x, 0.12, 0, [0, 0, -x * 4], [0.006, 0.2, 0.012]); });
      return { at, fl, s: arm.s };
    });
    // thick arms, spotted, set out on the sides of his body
    const SHX = 0.32 + 0.12 * item + 0.06;
    rikishiModel.arms.forEach((arm, i) => {
      kit.part(arm.sh, build => {
        const up: Round = { at: [0, -0.11, 0], r: [0.15, 0.2, 0.15] };
        build.add(SPH, sk, ...up.at, null, up.r);
        spots(build, up, 5, 0.035, SPOT, 40 + i, vector2 => vector2.x * arm.s > -0.3 && vector2.z < 0.5);
      });
      kit.part(arm.el, build => build.add(SPH, sk, 0, -0.1, 0, null, [0.115, 0.15, 0.115]));
    });

    // ---- a small fin low on his back, and his tail behind the belt ----
    const dors = kit.bone(rikishiModel.spine, 0, 0, 0), DD = new Vector3(0, -0.3, -1).normalize();
    kit.part(dors, build => build.add(FAN, FINC, 0, 0, 0, orient(new Vector3(0, 0.3, -1), new Vector3(0, 1, 0)), [0.2, 0.16, 0.02]));
    const tail = kit.bone(rikishiModel.hips, 0, -0.02, -0.33 * item, [-0.15, 0, 0]);
    kit.part(tail, build => {
      build.add(SPH, sk, 0, 0, -0.05, null, [0.08, 0.1, 0.12]);
      build.add(FAN, FINC, 0, 0, -0.1, orient(new Vector3(0, 0.1, -1), new Vector3(0, 1, 0)), [0.36, 0.3, 0.025]);
    });

    const cur = new Vector3(), at = new Vector3();
    return {
      hands: true,
      anim(time, dt) {
        rikishiModel.puff += (rikishiModel.puffTo - rikishiModel.puff) * Math.min(1, dt * (rikishiModel.puffTo > rikishiModel.puff ? 7 : 2.5));
        const puff2 = rikishiModel.puff, br = Math.sin(time * 1.7);
        // the trunk: breathing at rest, a ball blown up
        cur.lerpVectors(REST.r, PUFF.r, puff2).multiplyScalar(1 + 0.012 * br);
        at.lerpVectors(REST.at, PUFF.at, puff2);
        orb.position.copy(at); orb.scale.copy(cur);
        // (and bristling a little while he fights)
        const group = 0.74 + 0.26 * puff2 + 0.09 * rikishiModel.agitate * (1 - puff2);
        quills.position.copy(at); quills.scale.set((cur.x / PR.x) * group, (cur.y / PR.y) * group, (cur.z / PR.z) * group);
        quills.visible = puff2 > 0.02 || rikishiModel.agitate > 0.05;
        rikishiModel.chestAt.scale.set(1 + 0.28 * puff2, 1 + 0.6 * puff2, 1 + 0.2 * puff2);
        rikishiModel.bellyAt.scale.x *= 0.92 + 0.3 * puff2; rikishiModel.bellyAt.scale.z *= 0.9 + 0.3 * puff2;
        // the head pushed out onto the front of the ball, its fins and his arms out to its sides
        rikishiModel.neck.position.set(0, 0.74 - 0.12 * puff2 + 0.008 * br, 0.03 + 0.07 * puff2);
        head.scale.setScalar(1 + 0.4 * puff2);
        rikishiModel.neck.rotation.x += 0.12 * (1 - puff2); // chin down, glaring up from under his lids
        rikishiModel.arms.forEach(arm => { arm.sh.position.x = arm.s * (SHX + 0.26 * puff2); });
        dors.position.set(at.x + cur.x * DD.x, at.y + cur.y * DD.y, at.z + cur.z * DD.z);
        // the fins never stop
        pecs.forEach((pec, i) => { pec.fl.rotation.x = 0.35 * Math.sin(time * 11 + i * 1.3) + 0.1; });
        tail.rotation.y = 0.28 * Math.sin(time * 2.3) * (1 + rikishiModel.agitate);
      },
    };
  },
};
