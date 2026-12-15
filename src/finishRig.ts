// The finishers' rig (stage 3): what every finisher (finishers/*.ts) is made of, and how one is played on the two
// wrestlers (dohyo.ts, and the tests). A finisher says, for each moment of the fight's result, where each man stands
// (or where his hips are, for a man in the air), how he holds himself, and whose hands are on whose belt; the rig
// puts the models there, reaches their arms to the belt they grip (so a hand on a belt is on it), and once the move is
// done it plays the same aftermath for all of them: the loser gets up, the winner raises a fist, the bow, the corners.
//
// Positions are metres from the ring's middle: x east, z south (towards the camera), y up from the cellar's floor
// (the ring's top is `ring.top` up). The champion (0) starts east facing west; his opponent (1) west facing east.
import { type Object3D, Vector3 } from 'three';
import type { Kind } from './creatures';
import { BOW, FIST, GETUP, LIE, SIT, SQUAT, STAND, sideways, walk } from './poses';
import { ANKLE, mixPose, type Pose, type RikishiModel, SHIN, THIGH } from './rikishi';

export type V3 = [number, number, number];
/** Where a wrestler stands (x, z), which way he faces (yaw: atan2 of the way he faces, x over z), how he holds
 *  himself, and how far his feet are off the ground under him. */
export interface At { x: number; z: number; yaw: number; p: Pose; air: number }

// ---------- the numbers ----------
/** The wrestlers' size, against the game's people (every model's scale). */
export const SIZE = 0.92;
/** Their marks either side of the white lines; where they crouch. */
export const MARK = 1.5, CROUCH_AT = 1.15;
/** Gravity, m/s². (An anime moment may bend it; a believable one doesn't.) */
const gravity = 9.8;
/** A result's length (fight.ts's payLen): a push-out's, a finisher's, an epic's (a perfect slam's). */
export const PAY = 7, FINISHER_PAY = 8.5, EPIC_PAY = 11;
/** The aftermath needs this long at least, after a move's `done`: so a push-out's done by 2.6 s, a finisher by 4.1 s,
 *  an epic by 6.6 s. */
export const AFTER_MIN = 4.4;

// ---------- small maths ----------
export const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
export const lerp = (first: number, second: number, factor: number) => first + (second - first) * factor;
export const lerpV = (first: V3, second: V3, factor: number): V3 => [lerp(first[0], second[0], factor), lerp(first[1], second[1], factor), lerp(first[2], second[2], factor)];
/** Smooth in and out; in (accelerating); out (decelerating). */
export const ease = (factor: number) => factor * factor * (3 - 2 * factor);
export const easeIn = (factor: number) => factor * factor;
export const easeOut = (factor: number) => 1 - (1 - factor) * (1 - factor);
/** How far `t` is from `a` to `b`, 0 to 1. */
export const seg = (time: number, first: number, second: number) => clamp01((time - first) / (second - first));
/** Whether a beat at `x` falls between the last frame's time and this one's. */
export const crossed = (t0: number, t1: number, x: number) => t0 < x && t1 >= x;
/** Facing the other man at the start: the champion (0) west, his opponent (1) east. */
export const face = (who: number) => (who ? Math.PI / 2 : -Math.PI / 2);
/** The yaw that faces from `a` towards `b`. */
export const yawTo = (first: { x: number; z: number }, second: { x: number; z: number }) => Math.atan2(second.x - first.x, second.z - first.z);
/** A wrestler at `x`, facing the other man, standing as `p`. */
export const at = ({ who, x, pose = STAND, partial = {} }: { who: number; x: number; pose?: Pose; partial?: Partial<At> }): At => ({ x, z: 0, yaw: face(who), p: pose, air: 0, ...partial });
/** A flight under gravity from `p0` that comes down on `p1` after `T` seconds: where it is `tau` seconds in. */
export function fly({ p0, p1, time, tau, group = gravity }: { p0: V3; p1: V3; time: number; tau: number; group?: number }): V3 {
  const factor = tau / time;
  return [lerp(p0[0], p1[0], factor), lerp(p0[1], p1[1], factor) + 0.5 * group * tau * (time - tau), lerp(p0[2], p1[2], factor)];
}
/** The same flight's velocity at `tau` (for following through, or a bounce). */
export function flyV({ p0, p1, time, tau, group = gravity }: { p0: V3; p1: V3; time: number; tau: number; group?: number }): V3 {
  return [(p1[0] - p0[0]) / time, (p1[1] - p0[1]) / time + 0.5 * group * (time - 2 * tau), (p1[2] - p0[2]) / time];
}
/** A thrown body's flight from `p0` with velocity `v`: where it is `tau` seconds in. */
export const toss = ({ p0, v32, tau, group = gravity }: { p0: V3; v32: V3; tau: number; group?: number }): V3 => [p0[0] + v32[0] * tau, p0[1] + v32[1] * tau - 0.5 * group * tau * tau, p0[2] + v32[2] * tau];
/**
 * Time bent: slow motion and hit-stop. `keys` are [time, rate] from when the clock runs at that rate (1 normal, 0.3
 * slow, 0 frozen); before the first key it runs at 1. Returns the move's own clock at real time `t`.
 */
export function warp(time: number, keys: [number, number][]) {
  let out = 0, at0 = 0, rate = 1;
  for (const [factor, radius] of keys) {
    if (time <= factor) break;
    out += (factor - at0) * rate; at0 = factor; rate = radius;
  }
  return out + (time - at0) * rate;
}

// ---------- the ring ----------
/** The ring: its top's height, half its width (the square mound), the straw's radius, and the ground anywhere: the
 *  top, down the pallets east and west, or the floor. */
export interface Ring { top: number; half: number; r: number; corner: number; ground: (x: number, z?: number) => number }
export function makeRing({ top, half, radius, steps }: { top: number; half: number; radius: number; steps: { out: number; top: number }[] }): Ring {
  const SLOPE = [[0.05, top], ...steps.map(step => [step.out, step.top]), [steps[steps.length - 1].out + 0.3, 0]];
  const ground = (x: number, z = 0) => {
    const out = Math.max(Math.abs(x), Math.abs(z)) - half;
    if (out <= SLOPE[0][0]) return top;
    for (let i = 1; i < SLOPE.length; i++) {
      const [o0, h0] = SLOPE[i - 1], [o1, h1] = SLOPE[i];
      if (out <= o1) return h0 + (h1 - h0) * ((out - o0) / (o1 - o0));
    }
    return 0;
  };
  return { top, half, r: radius, corner: half + 1.15, ground };
}

// ---------- a finisher ----------
/** What a finisher knows: the time, who's who, where the fight left them, the ring, and the two models. */
export interface Ctx {
  /** Seconds since the result began (the fight's `pay` phase), real time: bend it with `warp` for slow motion. */
  t: number;
  /** Who won and who lost: 0 the champion, 1 his opponent. */
  w: 0 | 1; l: 0 | 1;
  /** The loser's own side of the ring (east +1, west -1): a push-out sends him out over his own straw. */
  lSide: number;
  /** Where the fight left the winner and the loser (in a tight fight the winner's back at his own straw, the loser
   *  driving him; otherwise the loser's at his own straw, the winner driving). */
  W0: At; L0: At;
  /** Their distance apart, chest to chest. */
  D: number;
  /** The opponent's creature (none: the sparring partner, or a local). */
  kind?: Kind;
  /** The champion's slam on a grand win: 2 perfect (the epic plays), 1 good, 0 none. */
  slam: number;
  ring: Ring;
  /** The winner's and the loser's models: read only (girth, the puffer's `puff`). */
  W: RikishiModel; L: RikishiModel;
  /** Something a move keeps from one frame to the next (cleared when the result starts). */
  keep: Map<string, unknown>;
}
/** One moment of a finisher. */
export interface Frame {
  W: At; L: At;
  /** The winner's hands on the loser's belt, 0 (free) to 1 (on it): a number for both, or one for each arm (0 his
   *  left, 1 his right). His arms reach for it, whatever his pose says. */
  grip?: number | [number, number];
  /** The loser's hands on the winner's belt, the same way. */
  hold?: number | [number, number];
  /** Either man's hand put on a point: [who, arm, where, how much]. */
  reach?: ['W' | 'L', 0 | 1, V3, number][];
  /** Put his hips (their middle) here instead of standing him at his At's x, z and air: for a man in the air,
   *  turning about his middle. */
  wHips?: V3; lHips?: V3;
  /** The puffer blown up (0 to 1) and how wild a creature's soft parts are (0 to 1), if he's in it. */
  puff?: number; agitate?: number;
  /** The camera, for an epic: how far up to look (metres over the ring's top), how far to pull back (0 to 1), and to
   *  take it even off the watch spot. */
  cam?: { y?: number; wide?: number; take?: boolean };
  /** A part of him may go into the ground (a head buried in the clay: the test lets it). */
  sink?: boolean;
}
/** The moments: crowd, dust, words, the camera's knocks. */
export interface Fx {
  word(text: string, at: V3, object?: { fill?: string; size?: number; life?: number }): void;
  dust(at: V3, count?: number, big?: number): void;
  burst(at: V3, size?: number): void;
  /** The camera's knock on the watch spot: shake, a white flash, a punch in. */
  hit(shake: number, flash?: number, punch?: number): void;
  ink(at: V3, count?: number): void;
  slime(at: V3): void;
  /** The crowd. */
  react(factor: 'charge' | 'edge' | 'upset' | 'win' | 'stomp' | 'crouch' | 'bow' | 'billing'): void;
  /** A knock to his belly (it wobbles). */
  kick(who: 'W' | 'L', value: number): void;
  /** Where a part of him is now. */
  at(who: 'W' | 'L', part: 'hips' | 'belly' | 'chest' | 'head' | 'hand0' | 'hand1' | 'foot0' | 'foot1'): V3;
  /** The epic's screen: speed lines (0 to 1), a flash ('white' or 'black'), an impact frame (the picture inverted for
   *  a beat), and big words across it, for `for` seconds. */
  screen(object: { lines?: number; flash?: 'white' | 'black'; impact?: boolean; text?: string; for: number }): void;
}
export interface FinishMove {
  /** Seconds into the result the loser's down for good (the card and the strip wait for it). */
  lands: number;
  /** When his big impact is, for a win's slam (fight.ts's FINISH), if it isn't `lands`: the crash before the
   *  skips that bring him to a stop, say. */
  hits?: number;
  /** When the move's done and the aftermath takes over (from wherever the move left them): at least `lands`; at most
   *  its result's length less AFTER_MIN. */
  done: number;
  /** When its name goes up (default 0.6 s): over the ring, or for an epic, across the screen. */
  nameAt?: number;
  /** The loser ends it face down (the aftermath gets him up from there). */
  front?: boolean;
  /** The move, at `c.t` (from 0 to `done`). */
  frame(context: Ctx): Frame;
  /** Its moments, every frame, from the last frame's time `t0` to this one's `t1` (real time). Beside them dohyo.ts
   *  plays the same for every move: the referee's call, the name, and at `lands` the thud (dust, a knock, the camera's
   *  hit). */
  beats?(interval: {context: Ctx; fx: Fx; t0: number; t1: number}): void;
}

// ---------- where his parts are ----------
/** Where his hips are when he's at `s` (worked out as rikishi.ts's apply sets them, without the model). */
export function hipsAt(at2: At, ring: Ring): V3 {
  const pose = at2.p;
  let drop = 0;
  for (const [x, z, factor] of [[pose.l0x, pose.l0z, pose.l0k], [pose.l1x, pose.l1z, pose.l1k]]) drop = Math.max(drop, (THIGH * Math.cos(x) + SHIN * Math.cos(x - factor)) * Math.cos(z) + ANKLE);
  const height = (drop + (0.21 - drop) * pose.seat) * pose.sq;
  const lx = -height * Math.sin(pose.roll), ly = height * Math.cos(pose.roll) * Math.cos(pose.pitch) + pose.up, lz = height * Math.cos(pose.roll) * Math.sin(pose.pitch);
  const cosine = Math.cos(at2.yaw), sn = Math.sin(at2.yaw);
  return [at2.x + SIZE * (lx * cosine + lz * sn), ring.ground(at2.x, at2.z) + at2.air + SIZE * ly, at2.z + SIZE * (-lx * sn + lz * cosine)];
}
/** Points round his belt, where a man may grip it (in the model's own space, on its hips): its front, sides and back
 *  (round a puffer's swelling, blown up). */
const BELT_N = 72;
const beltRound = (rikishiModel: RikishiModel) => Array.from({ length: BELT_N }, (_, i) => {
  const angle = (i / BELT_N) * Math.PI * 2;
  return new Vector3(Math.sin(angle) * (0.42 * rikishiModel.girth + 0.03), -0.02, Math.cos(angle) * (0.34 * rikishiModel.girth + 0.03));
});
// ---------- putting them there ----------
const v3 = (vector: Vector3, point: V3) => new Vector3(vector.x + point[0], vector.y + point[1], vector.z + point[2]);
/** Stands a wrestler where `s` says, on the ground there (or `air` over it). */
export function place({ rikishiModel, at2, origin, ring, dt }: { rikishiModel: RikishiModel; at2: At; origin: Vector3; ring: Ring; dt: number }) {
  rikishiModel.position.set(origin.x + at2.x, origin.y + ring.ground(at2.x, at2.z) + at2.air, origin.z + at2.z);
  rikishiModel.rotation.set(0, at2.yaw, 0);
  rikishiModel.apply(at2.p, dt);
}
/** Moves him (as he is) so that `part` is at `to`. */
export function pin(rikishiModel: RikishiModel, part: Object3D, to: Vector3) {
  rikishiModel.updateMatrixWorld(true);
  rikishiModel.position.add(to.clone().sub(part.getWorldPosition(new Vector3())));
  rikishiModel.updateMatrixWorld(true);
}
/** How far a man leans in over the other to get hold of his belt, at most (his spine's bend, radians, past the pelvis's
 *  part of it): further, and his head would be in the other's chest. (His arm stretches for the rest.) */
const LEAN = 0.5;
/** How far an arm stretches, at most, to get a hand on a belt out of its reach (the arms are short beside the bellies). */
const STRETCH = 1.8;
/** The arm's two bones: shoulder to elbow, and elbow to the hand (rikishi.ts). */
const UPPER = 0.27, FORE = Math.hypot(0.25, 0.01), FORE_D = Math.atan2(0.01, 0.25);
/**
 * Reaches his arm `i` for `target` (a world point), `k` of the way from where his pose put it: the elbow bends to
 * the distance, the shoulder turns the arm to it (out of reach, the arm points at it, straight).
 */
export function reach({ rikishiModel, index: i, target, factor }: { rikishiModel: RikishiModel; index: number; target: Vector3; factor: number }) {
  if (factor <= 0) return;
  const start = rikishiModel.arms[i];
  rikishiModel.updateMatrixWorld(true);
  const vector = start.sh.parent!.worldToLocal(target.clone()).sub(start.sh.position);
  const want = Math.max(Math.abs(UPPER - FORE) + 0.03, vector.length());
  let entry: number, wy: number, wz: number, stretch = 1;
  if (want <= UPPER + FORE - 0.02) {
    // in reach: the elbow from the distance, |w|² = UPPER² + FORE² + 2·UPPER·FORE·cos(e + FORE_D)
    const ce = (want * want - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE);
    entry = Math.max(0, Math.min(Math.PI - 0.05, Math.acos(Math.max(-1, Math.min(1, ce))) - FORE_D));
    wy = -UPPER - 0.25 * Math.cos(entry) + 0.01 * Math.sin(entry); wz = 0.25 * Math.sin(entry) + 0.01 * Math.cos(entry);
  } else {
    // out of reach: the arm nearly straight, and longer (the shoulder's bone stretched along its length, and all of
    // the arm with it), as far as STRETCH: a cartoon arm reaching round a belly
    entry = 0.12;
    const y0 = -UPPER - 0.25 * Math.cos(entry) + 0.01 * Math.sin(entry);
    wz = 0.25 * Math.sin(entry) + 0.01 * Math.cos(entry);
    stretch = Math.min(STRETCH, Math.sqrt(Math.max(0, want * want - wz * wz)) / -y0);
    wy = y0 * stretch;
  }
  vector.setLength(Math.hypot(wy, wz));
  // the shoulder: out to the side (z), then forward (x)
  const z = Math.asin(Math.max(-1, Math.min(1, -vector.x / wy)));
  const ax = Math.atan2(wz, wy * Math.cos(z)) - Math.atan2(vector.z, vector.y);
  const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const x0 = start.sh.rotation.x, z0 = start.sh.rotation.z, e0 = start.el.rotation.x;
  start.sh.rotation.set(x0 + wrap(-ax - x0) * factor, 0, z0 + wrap(z - z0) * factor);
  start.el.rotation.x = e0 + (-entry - e0) * factor;
  start.sh.scale.set(1, 1 + (stretch - 1) * factor, 1);
}
/** Where his belt's grip points are now (the test checks a gripping hand is on one). */
export const beltPoints = (rikishiModel: RikishiModel) => { rikishiModel.updateMatrixWorld(true); return beltRound(rikishiModel).map(vector => rikishiModel.hips.localToWorld(vector)); };
/**
 * `by`'s hands on `of`'s belt, `k` of the way (a number, or one for each arm): each hand takes the hold on it nearest
 * his shoulder, on his own side of the other's middle (round the side or the back, if the move has them close enough;
 * the front of it, if not).
 */
export function grip(by: RikishiModel, of: RikishiModel, factor: number | [number, number]) {
  const ks = by.arms.map((_, i) => (typeof factor === 'number' ? factor : factor[i]));
  if (Math.max(...ks) <= 0) return;
  of.updateMatrixWorld(true); by.updateMatrixWorld(true);
  const pts = beltPoints(of);
  /** Each hand's hold, and how far it is from his shoulder. */
  const holds = () => {
    by.updateMatrixWorld(true);
    const mid = by.worldToLocal(of.hips.getWorldPosition(new Vector3())).x;
    return by.arms.map(arm2 => {
      const sh = arm2.sh.getWorldPosition(new Vector3());
      let best = pts[0], bd = Infinity;
      for (const pt of pts) {
        // (his own side: the arm on his +x side holds on to the other's middle's +x side)
        if ((by.worldToLocal(pt.clone()).x - mid) * arm2.s < -0.05) continue;
        const distance = pt.distanceTo(sh);
        if (distance < bd) { bd = distance; best = pt; }
      }
      return { at: best, d: bd, sh };
    });
  };
  // he leans in over the other to get his hands on it (a hold below his reach, as he stands: he bends to it)
  let height = holds();
  const arm = (UPPER + FORE) * STRETCH * by.scale.x * 0.96, base = by.spine.rotation.x;
  const below = (object: { at: Vector3; sh: Vector3 }) => by.worldToLocal(object.at.clone()).y < by.worldToLocal(object.sh.clone()).y;
  for (let index = 0; index < 8; index++) {
    const short = Math.max(...height.map((object, i) => (ks[i] > 0 && below(object) ? object.d - arm : 0)));
    if (short <= 0) break;
    const was = by.spine.rotation.x;
    by.spine.rotation.x = Math.min(was + Math.min(0.15, short * 1.5) * Math.max(...ks), Math.max(was, LEAN));
    const h2 = holds();
    if (Math.max(...h2.map(object => object.d)) >= Math.max(...height.map(object => object.d))) { by.spine.rotation.x = was; break; }
    height = h2;
  }
  // (and he doesn't straighten in a blink when he needn't lean any more: he comes up over a few frames)
  const lean = by.spine.rotation.x - base, was = leanWas.get(by) ?? 0;
  if (lean < was - 0.06) { by.spine.rotation.x = base + was - 0.06; height = holds(); }
  leanWas.set(by, by.spine.rotation.x - base);
  by.arms.forEach((_, i) => reach({ rikishiModel: by, index: i, target: height[i].at, factor: ks[i] }));
}
/** How far each man was leaning in last frame (to come up from it smoothly). */
const leanWas = new WeakMap<RikishiModel, number>();
/** The two men as a frame has them: placed, pinned, their hands reaching. Returns where each actually stands. */
export function drive({ frame2, rikishiModel, rikishiModel2, origin, ring, dt }: { frame2: Frame; rikishiModel: RikishiModel; rikishiModel2: RikishiModel; origin: Vector3; ring: Ring; dt: number }): [At, At] {
  place({ rikishiModel, at2: frame2.W, origin, ring, dt });
  if (frame2.wHips) pin(rikishiModel, rikishiModel.hips, v3(origin, frame2.wHips));
  place({ rikishiModel: rikishiModel2, at2: frame2.L, origin, ring, dt });
  if (frame2.lHips) pin(rikishiModel2, rikishiModel2.hips, v3(origin, frame2.lHips));
  if (frame2.grip) grip(rikishiModel, rikishiModel2, frame2.grip); else leanWas.delete(rikishiModel);
  if (frame2.hold) grip(rikishiModel2, rikishiModel, frame2.hold); else leanWas.delete(rikishiModel2);
  for (const [who, i, point, factor] of frame2.reach ?? []) reach({ rikishiModel: who === 'W' ? rikishiModel : rikishiModel2, index: i, target: v3(origin, point), factor });
  const actual = (rikishiModel3: RikishiModel, at2: At): At => {
    const x = rikishiModel3.position.x - origin.x, z = rikishiModel3.position.z - origin.z;
    return { ...at2, x, z, air: rikishiModel3.position.y - origin.y - ring.ground(x, z) };
  };
  return [actual(rikishiModel, frame2.W), actual(rikishiModel2, frame2.L)];
}

// ---------- after the move ----------
/** Lying on his back (the game's), or face down. */
export const DOWN = LIE, DOWN_FRONT = { ...LIE, pitch: 1.35, seat: 0, l0x: -0.05, l0k: 0.1, l1x: 0.15, l1k: 0.25, a0x: -0.4, a1x: -0.6, head: -0.4 };
/** How long the aftermath's getting up takes (then the walk to the marks, the bow, the prize, the corners). */
export const UP = 1.5;
/** Walks him from where he is to (x, z), `k` of the way (the crab sideways). */
function walkTo({ at2, from, x, z, factor, crab }: { at2: At; from: At; x: number; z: number; factor: number; crab: boolean }) {
  at2.x = lerp(from.x, x, ease(factor)); at2.z = lerp(from.z, z, ease(factor));
  at2.p = factor > 0 && factor < 1 ? walk(factor * 18) : STAND;
  if (factor > 0 && factor < 1) at2.yaw = yawTo(from, { x, z });
  if (crab && factor > 0 && factor < 1) { at2.p = sideways(factor * 22); at2.yaw = 0; }
}
/**
 * After a move, `u` seconds after its `done`, with `len` seconds left of the result: the loser, from how the move left
 * him (`Le`, down), lies a moment, sits up and gets to his feet; the winner (`We`) finds his feet and raises a fist;
 * then back to their marks, the bow, the winner squatting for his prize (three chops of the hand), and back to the
 * corners. Returns [winner, loser].
 */
export function aftermath({ context, progress, len, We, Le, front = false }: { context: Ctx; progress: number; len: number; We: At; Le: At; front?: boolean }): [At, At] {
  const at2: At = { ...We }, at3: At = { ...Le };
  // (down as the move left him: on his back, his front, or a crab on his shell, at his own height off the clay)
  const down = Le.p, crabW = context.kind === 'crab' && context.w === 1, crabL = context.kind === 'crab' && context.l === 1;
  // the loser: down a moment, then sits up, gets his feet under him and pushes himself up
  at3.air = Le.air * (1 - ease(seg(progress, 0.6, 1.0)));
  // (face down, he pushes himself up straight onto his feet; on his back, he sits up first)
  at3.p = progress < 0.6 ? down
    : front ? (progress < 1.25 ? mixPose(down, GETUP, ease(seg(progress, 0.6, 1.25))) : mixPose(GETUP, STAND, ease(seg(progress, 1.25, UP))))
    : progress < 1.0 ? mixPose(down, SIT, ease(seg(progress, 0.6, 1.0))) : progress < 1.25 ? mixPose(SIT, GETUP, ease(seg(progress, 1.0, 1.25))) : mixPose(GETUP, STAND, ease(seg(progress, 1.25, UP)));
  // the winner: finds his feet, and raises a fist
  at2.air = We.air * (1 - ease(seg(progress, 0, 0.3)));
  at2.p = progress < 0.4 ? mixPose(We.p, STAND, ease(seg(progress, 0, 0.4))) : progress < 1.2 ? mixPose(STAND, FIST, ease(seg(progress, 0.45, 0.7))) : mixPose(FIST, STAND, ease(seg(progress, 1.2, UP)));
  if (progress <= UP) return [at2, at3];
  // then back to their marks, the bow, the prize, the corners
  const value = 1.7 + (progress - UP) * (5.3 / Math.max(0.6, len - UP));
  const W1 = { ...at2, p: STAND }, L1 = { ...at3, p: STAND };
  const wm = (context.w ? -1 : 1) * MARK, lm = (context.l ? -1 : 1) * MARK, wc = (context.w ? -1 : 1) * context.ring.corner, lc = (context.l ? -1 : 1) * context.ring.corner;
  at2.p = STAND; at3.p = STAND;
  if (value < 3.2) {
    walkTo({ at2, from: W1, x: wm, z: 0, factor: seg(value, 1.7, 2.9), crab: crabW });
    walkTo({ at2: at3, from: L1, x: lm, z: 0, factor: seg(value, 2.0, 3.2), crab: crabL });
    if (value > 2.9) at2.yaw = face(context.w);
    if (value >= 3.2) at3.yaw = face(context.l);
  } else if (value < 4.1) {
    at2.x = wm; at3.x = lm; at2.z = at3.z = 0; at2.yaw = face(context.w); at3.yaw = face(context.l);
    const sine = Math.sin(((value - 3.2) / 0.9) * Math.PI); at2.p = mixPose(STAND, BOW, sine); at3.p = mixPose(STAND, BOW, sine);
  } else {
    at2.x = wm; at2.z = at3.z = 0; at2.yaw = face(context.w);
    const u2 = value - 4.1, count = Math.min(2, Math.max(0, Math.floor((u2 - 0.6) / 0.4))), chop = Math.max(0, Math.sin(((u2 - 0.6 - count * 0.4) / 0.35) * Math.PI));
    at2.p = u2 < 1.9 ? { ...mixPose(STAND, SQUAT, ease(clamp01(u2 / 0.5))), ...(u2 > 0.6 && u2 < 1.8 ? { a0x: 1.25 + chop * 0.2, a0z: [0.45, 0, -0.45][count], a0e: 0.1 } : {}) } : mixPose(SQUAT, STAND, ease(clamp01((u2 - 1.9) / 0.4)));
    if (u2 > 2.3) walkTo({ at2, from: { ...at2, x: wm, z: 0 }, x: wc, z: 0, factor: clamp01((u2 - 2.3) / 0.6), crab: crabW });
    walkTo({ at2: at3, from: { ...at3, x: lm, z: 0 }, x: lc, z: 0, factor: clamp01(u2 / 1.4), crab: crabL });
  }
  return [at2, at3];
}

export { gravity as G };
