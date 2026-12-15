// The bouts (stage 3), drawn from fight.ts's clock. Between boss nights, the champion takes on a nameless local about
// every 45 seconds, the free show that keeps the arena alive; ring the gong and the boss steps up instead.
//
// While the fans buy their soup, the pair go through the ritual: up the pallets to their marks, a handful of salt
// over the ring, then over and over until the stall shuts: stamping (shiko) facing the crowd, slapping their bellies
// and glaring, and the squat with the clap and the open arms. While the fans sit down they crouch behind the white
// lines, one fist down, then both. The fight is the mix the player picked: the charge (the big hit, the flash, the
// camera punching in on the watch spot), three seconds of slapping, then they lock on to each other's belts and circle
// as the push goes back and forth, a heave and a puff of dust each time it turns; halfway they break, slap again and
// bump bellies, and lock on again for the drive to the straw. The tug (fight.ts) says where they are all along: the
// side the crowd's with is the one driving. The finish has weight: the loser's heels dig in at the straw, he's lifted
// by the belt, tipped back over it (in slow motion), and falls off the mound with all of it, landing on his back with a
// bounce; the winner, carried on by his own shove, teeters at the edge, catches himself and raises a fist. The referee
// calls the bout and points his fan at the winner; they bow, the winner squats for his prize, and back to the corners.
// The fans watch from the stands (swarm.ts), and the crowd's sound follows the bout (ringSound.ts). The sparring
// partner slaps the teppo post in the corner all the while.
//
// The bosses are sea creatures (creatures.ts), and each brings something of his own to the bout: Hakkaku's tentacles
// thrash in the fight and he squirts ink at the straw and when he lands; Yokobashiri walks in and off sideways and
// snaps his claws; Dobu's stamps shake the ring; Samehada grins (CHOMP!); and Fukure blows up for the glare, the charge
// and whenever he's winning, and goes down like a balloon when he's beaten.
import { CanvasTexture, type Object3D, Sprite, SpriteMaterial, Vector3 } from 'three';
import { boss, CY, DRUMS, parts, PIT_STEPS, RING, RING_HALF, RING_R, RING_TOP } from './cellar';
import { TEPPO } from './cellarPlan';
import { belowGround, Person } from './characters';
import { gyojiModel } from './gyoji';
import { headless } from './headless';
import { bossOf, BOUT, epic, currentFight, FINISH, finish, payLen, slamLanded, slamOn } from './fight';
import { animOf, moveOf } from './finishers';
import { aftermath, UP, type Ctx, drive as driveRig, type FinishMove, type Frame, type Fx, makeRing, type V3 } from './finishRig';
import { epicOff, epicScreen, updEpic } from './epicFx';
import { LOOKS, SLAPS } from './creatures';
import { dustFx, inkFx, saltFx, slimeFx } from './fx';
import { isHigh } from './graphics';
import { apart, dice, quietly } from './kit';
import { camera, ctx2d, FONT, rr, scene } from './render';
import { crowd, react } from './ringSound';
import { CHAMP, CHAMP_BELT, LOCAL_BELTS, mixPose, type Pose, pose, RikishiModel } from './rikishi';
import { BRACE, CHARGE, CROUCH, CROUCH1, DRIVE, GRIP, RISE, SHIKO_LOW, SQUAT, STAND, STANDOFF, shikoUp, sideways, slap, steps, walk } from './poses';

/** The wrestlers' size, against the game's people. */
const SIZE = 0.92;
/** Their marks either side of the white lines, along the ring's x axis (the champion east, facing west), and where
 *  they crouch. */
const MARK = 1.5, CROUCH_AT = 1.15;
/** How far the bout drives the pair from the middle (to the straw). */
const PUSH = RING_R - 0.6;
/** Where each waits off the ring: by the pallets up to it, the champion east, the opponent west. */
const CORNER = RING_HALF + 1.15;

const ease = (factor: number) => factor * factor * (3 - 2 * factor);
const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
const lerp = (first: number, second: number, factor: number) => first + (second - first) * factor;

/** The sparring partner's belt (his, in the ring for his practice fight, too). */
const PARTNER_BELT = 0x6B4A2C;
const [champ, rival, partner] = quietly(() => [new RikishiModel(CHAMP_BELT), new RikishiModel(LOCAL_BELTS[0]), new RikishiModel(PARTNER_BELT)]);
champ.setWeight(170);
partner.setWeight(140);
for (const rikishiModel of [champ, rival, partner]) { rikishiModel.visible = false; rikishiModel.scale.setScalar(SIZE); scene.add(rikishiModel); }
// (the wrestlers and the referee these replaced were built with the game's luck: the dice they took, so the luck after
// them stays the same)
for (let i = 0; i < 324; i++) Math.random();

/** How high the ground is `x` east and `z` south of the ring's middle: its top, down the pallets east and west (where
 *  a man goes off it), or the floor. */
const SLOPE = [[0.05, RING_TOP], ...PIT_STEPS.map(scale2 => [scale2.out, scale2.top]), [PIT_STEPS[PIT_STEPS.length - 1].out + 0.3, 0]];
function ground(x: number, z = 0) {
  const out = Math.max(Math.abs(x), Math.abs(z)) - RING_HALF;
  if (out <= SLOPE[0][0]) return RING_TOP;
  for (let i = 1; i < SLOPE.length; i++) {
    const [o0, h0] = SLOPE[i - 1], [o1, h1] = SLOPE[i];
    if (out <= o1) return h0 + (h1 - h0) * ((out - o0) / (o1 - o0));
  }
  return 0;
}

/** Whether `who` is the crab, who goes everywhere sideways. */
const crab = (who: number) => who === 1 && rival.kind === 'crab';

// ---------- where they are ----------
/** Where a wrestler stands (x east and z south of the ring's middle), which way he faces, how he stands, and how far
 *  off the ground he's lifted. */
interface At { x: number; z: number; yaw: number; p: Pose; air: number }
/** Facing the other man: the champion (0) west, his opponent (1) east. */
const face = (who: number) => (who ? Math.PI / 2 : -Math.PI / 2);
const at = ({ who, x, point = STAND, partial = {} }: { who: number; x: number; point?: Pose; partial?: Partial<At> }): At => ({ x, z: 0, yaw: face(who), p: point, air: 0, ...partial });
/** How far apart they stand locked chest to chest (a puffer blown up stands further off). */
const contact = () => 0.5 * (champ.girth + rival.girth) * 1.08 * SIZE;

// the ritual, over and over while the fans buy soup: stamping, sizing each other up, and the squat
const BLOCK = 13.5, SHIKO = 2.15;
function ritual(time: number, who: number): At {
  const scale2 = who ? -1 : 1, mark = scale2 * MARK, tt = time - who * 0.4;
  if (tt < 1) return at({ who, x: scale2 * CORNER });
  if (tt < 4) {
    const x = lerp(scale2 * CORNER, mark, ease((tt - 1) / 3));
    return crab(who) ? at({ who, x, point: sideways(tt * 9), partial: { yaw: 0 } }) : at({ who, x, point: walk(tt * 7.5) });
  }
  if (tt < 6.5) {
    // salt: reach back, throw it over the ring, and back
    const factor = (tt - 4) / 2.5;
    const first = factor < 0.3 ? lerp(0, -0.9, ease(factor / 0.3)) : factor < 0.42 ? lerp(-0.9, 2.1, ease((factor - 0.3) / 0.12)) : lerp(2.1, 0, ease(clamp01((factor - 0.42) / 0.4)));
    const tw = factor < 0.3 ? 0.35 * ease(factor / 0.3) : factor < 0.42 ? -0.25 : -0.25 * (1 - ease(clamp01((factor - 0.42) / 0.4)));
    return at({ who, x: mark, point: pose({ a0x: first, a0e: 0.25, a0z: 0.15, bend: factor < 0.3 ? 0.12 : 0, twist: tw }), partial: crab(who) ? { yaw: lerp(0, face(who), ease(clamp01((tt - 4) / 0.5))) } : {} });
  }
  const count = Math.floor((tt - 6.5) / BLOCK), second = (tt - 6.5) % BLOCK;
  if (second < 6.5) {
    // stamping, facing the crowd (and the camera), and turning back to each other after
    const color2 = second % SHIKO, leg = Math.floor(second / SHIKO) % 2, from = second < SHIKO ? (count ? SQUAT : STAND) : RISE;
    let point = color2 < 0.8 ? mixPose(from, shikoUp(leg), ease(color2 / 0.8)) : color2 < 1.08 ? shikoUp(leg) : color2 < 1.22 ? mixPose(shikoUp(leg), SHIKO_LOW, (color2 - 1.08) / 0.14) : mixPose(SHIKO_LOW, RISE, ease(clamp01((color2 - 1.5) / 0.65)));
    if (second > 6.0) point = mixPose(point, STAND, ease((second - 6.0) / 0.5));
    const turn = ease(clamp01(second / 0.5)) * (1 - ease(clamp01((second - 6.0) / 0.5)));
    return at({ who, x: mark, point, partial: { yaw: lerp(face(who), 0, turn) } });
  }
  if (second < 9.5) {
    // slapping the belly, then glaring
    const progress = second - 6.5, sl = progress < 1.6 ? Math.max(0, Math.sin(progress * 7)) : 0;
    let pose3 = pose({ bend: 0.22, head: -0.25, a0x: 0.55, a0z: -0.4 + sl * 0.2, a0e: 1.15 - sl * 0.5, a1x: 0.55, a1z: -0.4 + sl * 0.2, a1e: 1.15 - sl * 0.5 });
    if (progress > 1.6) pose3 = mixPose(pose3, pose({ bend: 0.3, head: -0.4, a0z: 0.35, a1z: 0.35, a0e: 0.3, a1e: 0.3 }), ease(clamp01((progress - 1.6) / 0.5)));
    return at({ who, x: mark, point: pose3 });
  }
  // squat on the toes, clap, arms out wide: the clean-hands greeting
  const progress2 = second - 9.5;
  let pose4 = mixPose(STAND, SQUAT, ease(clamp01(progress2 / 0.8)));
  if (progress2 > 1.1 && progress2 < 1.6) pose4 = mixPose(pose4, { ...SQUAT, a0x: 1.25, a1x: 1.25, a0z: -0.55, a1z: -0.55, a0e: 0.25, a1e: 0.25 }, Math.sin(((progress2 - 1.1) / 0.5) * Math.PI));
  if (progress2 > 1.7 && progress2 < 3.0) pose4 = mixPose(pose4, { ...SQUAT, a0x: 0.25, a1x: 0.25, a0z: 1.45, a1z: 1.45, a0e: 0.05, a1e: 0.05 }, Math.sin(((progress2 - 1.7) / 1.3) * Math.PI));
  return at({ who, x: mark, point: pose4 });
}
/** The ritual's stamps: when each wrestler's foot comes down, from the start of the bout. */
function stamped(t0: number, t1: number, who: number) {
  const tt0 = t0 - who * 0.4 - 6.5, tt1 = t1 - who * 0.4 - 6.5;
  if (tt1 < 0) return false;
  for (let index = Math.max(0, Math.floor(tt0 / BLOCK)); index <= Math.floor(tt1 / BLOCK); index++) {
    for (let index2 = 0; index2 < 3; index2++) { const scale2 = index * BLOCK + index2 * SHIKO + 1.22; if (tt0 < scale2 && tt1 >= scale2) return true; }
  }
  return false;
}
/** The crouch behind the white lines, while the fans sit down: one fist down, then both. */
function crouchAt(time: number, who: number): At {
  const scale2 = who ? -1 : 1, factor = ease(clamp01(time / 1.2));
  let point = mixPose(SQUAT, CROUCH1, factor);
  if (time > 3.4) point = mixPose(CROUCH1, CROUCH, ease(clamp01((time - 3.4 - who * 0.25) / 0.35)));
  return at({ who, x: lerp(scale2 * MARK, scale2 * CROUCH_AT, factor), point: { ...point, up: Math.sin(time * 2.4) * 0.008 } });
}

// the fight
/** How far into their belts they are (0 apart and slapping, 1 locked on), and the belly bump in the break. */
const gripped = (progress: number) => progress < 3.2 ? 0 : progress < 3.8 ? ease((progress - 3.2) / 0.6) : progress < 8.6 ? 1 : progress < 9.0 ? 1 - ease((progress - 8.6) / 0.4) : progress < 10.1 ? 0 : progress < 10.6 ? ease((progress - 10.1) / 0.5) : 1;
const bump = (progress: number) => (progress > 9.35 && progress < 9.85 ? Math.sin(((progress - 9.35) / 0.5) * Math.PI) : 0);
/** Each side's slapping: how far through a slap, how many so far, the knock back from the other's, his head snapping. */
const sl = [0, 1].map(() => ({ arm: 0, n: 0, recoil: 0, snap: 0 }));
let footPh = 0;
/** The tug last frame, and how fast it's moving (+ the champion driving). */
let lastTug = 0, drive = 0;
function locked(progress: number, cx: number, distance: number): [At, At] {
  // circling as they push: the pair turns about the middle between them
  const sine = Math.sin(progress * 0.75) * 0.32 + Math.sin(progress * 1.9) * 0.08, tug = currentFight().bout.tug;
  const at2 = at({ who: 0, x: cx + Math.cos(sine) * distance / 2, point: GRIP, partial: { z: Math.sin(sine) * distance / 2, yaw: -Math.PI / 2 - sine } });
  const at3 = at({ who: 1, x: cx - Math.cos(sine) * distance / 2, point: GRIP, partial: { z: -Math.sin(sine) * distance / 2, yaw: Math.PI / 2 - sine } });
  const hard = Math.min(1, Math.abs(drive) * 1.6), mine = drive > 0;
  const dr = mixPose(GRIP, DRIVE, hard * 0.7), bk = mixPose(GRIP, BRACE, hard * 0.8), settle = ease(clamp01((progress - 0.36) / 0.5));
  at2.p = steps(mixPose(CHARGE, mine ? dr : bk, settle), footPh, 0.2 * (0.3 + hard));
  at3.p = steps(mixPose(CHARGE, mine ? bk : dr, settle), footPh + 1.5, 0.2 * (0.3 + hard));
  // the man at the straw teeters, his free arm flailing; a hard drive lifts the other off his feet
  const edge = clamp01((Math.abs(tug) - 0.78) / 0.15), def = tug > 0 ? at3 : at2;
  if (edge > 0) def.p = { ...def.p, pitch: -0.12 * edge + Math.sin(progress * 11) * 0.06 * edge, a1x: lerp(def.p.a1x, 2.2 + Math.sin(progress * 14) * 0.6, edge), a1z: lerp(def.p.a1z, 1.0, edge), a1e: lerp(def.p.a1e, 0.2, edge) };
  if (hard > 0.7) (mine ? at3 : at2).air = (hard - 0.7) * 0.25;
  return [at2, at3];
}
function standOff(progress: number, cx: number, distance: number): [At, At] {
  const second = bump(progress), gap = lerp(distance - 0.05, distance + 0.45 * SIZE, ease(clamp01((progress - 0.36) / 0.35))) - second * 0.55 * SIZE;
  const mine = drive > 0, tug = currentFight().bout.tug, hard = Math.min(1, Math.abs(drive) * 1.6);
  const pair = [at({ who: 0, x: cx + gap / 2 + sl[0].recoil }), at({ who: 1, x: cx - gap / 2 - sl[1].recoil })] as [At, At];
  pair.forEach((at2, i) => {
    const ours = (i === 0) === mine, ext = Math.max(0, Math.sin(sl[i].arm * Math.PI));
    at2.p = second > 0 ? { ...STANDOFF, bend: -0.2 * second, a0x: -0.4, a1x: -0.4, a0z: 0.6, a1z: 0.6, sq: 1 + 0.08 * second } : slap(sl[i].n % 2, ext, STANDOFF);
    at2.p.head += sl[i].snap * -0.6;
    at2.air = second * 0.18 + Math.abs(Math.sin(progress * (ours ? 9 : 6))) * 0.02;
    // the one being driven covers up
    if (!ours && hard > 0.3 && second === 0) at2.p = { ...at2.p, a1x: 1.5, a1z: -0.4, a1e: 1.9, bend: 0.25 };
  });
  const edge = clamp01((Math.abs(tug) - 0.78) / 0.15), def = tug > 0 ? pair[1] : pair[0];
  if (edge > 0 && second === 0) def.p = { ...def.p, l1x: lerp(def.p.l1x, 0.9, edge), l1k: lerp(def.p.l1k, 1.2, edge), pitch: -0.15 * edge + Math.sin(progress * 9) * 0.12 * edge, a0x: 2.4 + Math.sin(progress * 18) * 0.8, a0z: 1.2, a1x: 2.4 + Math.cos(progress * 18) * 0.8, a1z: 1.2 };
  return pair;
}
function fightAt(progress: number): [At, At] {
  const distance = contact(), cx = -currentFight().bout.tug * PUSH;
  if (progress < 0.36) {
    // the charge, out of the crouch and into each other
    const factor = ease(progress / 0.36), point = mixPose(CROUCH, CHARGE, Math.min(1, factor * 1.6));
    return [at({ who: 0, x: lerp(CROUCH_AT, cx + distance / 2, factor), point }), at({ who: 1, x: lerp(-CROUCH_AT, cx - distance / 2, factor), point })];
  }
  const group = gripped(progress), start = standOff(progress, cx, distance), end2 = locked(progress, cx, distance);
  return [0, 1].map(i => ({
    x: lerp(start[i].x, end2[i].x, group), z: lerp(start[i].z, end2[i].z, group), yaw: lerp(start[i].yaw, end2[i].yaw, group),
    p: mixPose(start[i].p, end2[i].p, group), air: lerp(start[i].air, end2[i].air, group),
  })) as [At, At];
}

// the result: the finisher (finishers.ts; a push-out most nights), played on the pair by the rig (finishRig.ts), then
// the same aftermath for all: up, the fist, the bow, the prize, the corners
const rig = makeRing({ top: RING_TOP, half: RING_HALF, radius: RING_R, steps: PIT_STEPS });
/** Where the fight left them. */
let end: [At, At] | null = null;
/** The result on: its move, what the move knows, and where the move left the winner and the loser (once it's done). */
let res: { mv: FinishMove; name: string; epic: boolean; c: Ctx; left: [At, At] | null; last: [At, At] } | null = null;
function startResult() {
  const rushNow = currentFight().rush;
const bout2 = currentFight().bout, mv = moveOf(rushNow, bout2.finish), width2: 0 | 1 = bout2.win ? 0 : 1, left2: 0 | 1 = bout2.win ? 1 : 0;
  const [c0, o0] = end ?? fightAt(BOUT.fight), W0 = width2 ? o0 : c0, L0 = width2 ? c0 : o0;
  const context: Ctx = {
    t: 0, w: width2, l: left2, lSide: left2 ? -1 : 1, W0, L0, D: contact(), kind: rival.kind, slam: Math.max(0, rushNow?.slam ?? 0),
    ring: rig, W: width2 ? rival : champ, L: width2 ? champ : rival, keep: new Map(),
  };
  res = { mv: animOf(rushNow, bout2.finish), name: mv?.name ?? '', epic: epic(), c: context, left: null, last: [W0, L0] };
}
/** The result at `t`: the pair placed (their hands on the belts), and where each stands, the champion first. */
function resultAt(time: number, dt: number): [At, At] {
  if (!res) startResult();
  const right = res!, { mv, c } = right;
  let frame2: Frame;
  if (time < mv.done) frame2 = mv.frame({ ...c, t: time });
  else {
    right.left ??= right.last;
    const [at2, at3] = aftermath({ context: c, progress: time - mv.done, len: payLen() - mv.done, We: right.left[0], Le: right.left[1], front: mv.front });
    frame2 = { W: at2, L: at3 };
  }
  // (a result that started from somewhere else, a bout cut short, blends on from where they were)
  if (from && since < blend) {
    const factor = ease(since / blend), mix = (first: At, second: At): At => ({ x: lerp(first.x, second.x, factor), z: lerp(first.z, second.z, factor), yaw: lerp(first.yaw, second.yaw, factor), p: mixPose(first.p, second.p, factor), air: lerp(first.air, second.air, factor) });
    frame2 = { ...frame2, W: mix(from[c.w], frame2.W), L: mix(from[c.l], frame2.L) };
  }
  if (c.kind === 'puffer' && frame2.puff !== undefined) rival.puffTo = rival.puff = frame2.puff;
  if (frame2.agitate !== undefined) rival.agitate = frame2.agitate;
  const cam = frame2.cam ?? {}, ease2 = Math.min(1, dt * 3);
  ringCam.y += ((cam.y ?? 0) - ringCam.y) * ease2; ringCam.wide += ((cam.wide ?? 0) - ringCam.wide) * ease2; ringCam.take = !!cam.take;
  const got = driveRig({ frame2, rikishiModel: c.W, rikishiModel2: c.L, origin: ORIGIN, ring: rig, dt });
  if (time < mv.done) right.last = got;
  return c.w ? [got[1], got[0]] : [got[0], got[1]];
}
const ORIGIN = new Vector3(RING.x, CY, RING.z);

// ---------- the referee (gyoji) ----------
// Mr. Fugu's own, in indigo with the house's crest, his robe and hakama and his tall black eboshi, his war fan
// (gunbai) in his right hand (gyoji.ts).
// (built on dice of its own; the one he replaced took 40 of the scenery's, so those are still drawn, and what's built
// after him looks the same)
const gyoji = apart(() => {
  const group = { ...gyojiModel(), x: 0 };
  group.root.visible = false;
  scene.add(group.root);
  return group;
}, dice(0x6E0D1));
quietly(() => { for (let i = 0; i < 40; i++) Math.random(); });

// ---------- what you see on the watch spot: the hits ----------
/** The camera's beats, for the watch spot (gong.ts): a shake, a punch in on `at`, and a white flash; and for an epic
 *  (a perfect slam's finisher), how far up to look, how far to pull back, and to take the camera to the ring. */
export const ringCam = { shake: 0, punch: 0, flash: 0, at: { x: RING.x, z: RING.z }, y: 0, wide: 0, take: false };
const hit = (shake: number, flash = 0, punch = 0) => {
  ringCam.shake = Math.max(ringCam.shake, shake); ringCam.flash = Math.max(ringCam.flash, flash); ringCam.punch = Math.max(ringCam.punch, punch);
};
/** Words over a hit (PAF!, BOMP!), and the ring of lines round it; on High only, as the game's other effects. */
const words = quietly(() => Array.from({ length: 6 }, () => {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const tex = new CanvasTexture(canvas), sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.visible = false; sprite.renderOrder = 6; scene.add(sprite);
  return { s: sprite, c: canvas, tex, t: 0, life: 0, size: 1, bubble: false };
}));
let wordAt = 0;
function word(text: string, vector: Vector3, object: { fill?: string; size?: number; bubble?: boolean; life?: number; always?: boolean } = {}) {
  if (!object.bubble && !object.always && !isHigh()) return;
  const width2 = words[wordAt++ % words.length], context = ctx2d(width2.c), width3 = width2.c.width, height2 = width2.c.height;
  context.clearRect(0, 0, width3, height2);
  context.textAlign = 'center'; context.textBaseline = 'middle';
  if (object.bubble) {
    // the referee's call, in a speech bubble like the crowd's (swarm.ts)
    context.font = `800 38px ${FONT}`;
    const bw = Math.min(width3 - 8, context.measureText(text).width + 40), x = (width3 - bw) / 2;
    context.fillStyle = '#fff'; rr({ context, x, y: 8, width: bw, height: 84, radius: 30 }); context.fill();
    context.beginPath(); context.moveTo(width3 / 2 - 12, 90); context.lineTo(width3 / 2, 116); context.lineTo(width3 / 2 + 12, 90); context.fill();
    context.fillStyle = '#173042'; context.fillText(text, width3 / 2, 52, width3 - 30);
  } else {
    context.font = `800 ${text.length > 4 ? 60 : 72}px ${FONT}`; context.lineJoin = 'round'; context.lineWidth = 12;
    context.strokeStyle = '#1B1210'; context.strokeText(text, width3 / 2, height2 / 2 + 6, width3 - 16); context.fillStyle = object.fill ?? '#FFF0A0'; context.fillText(text, width3 / 2, height2 / 2 + 6, width3 - 16);
  }
  width2.tex.needsUpdate = true;
  width2.s.position.copy(vector); width2.s.visible = true; width2.t = 0; width2.life = object.life ?? 0.7; width2.size = object.size ?? 1; width2.bubble = !!object.bubble;
}
const bursts = quietly(() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const x = ctx2d(canvas);
  x.strokeStyle = '#FFF6D0'; x.lineWidth = 9; x.beginPath(); x.arc(64, 64, 50, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 10; i++) { const angle = (i / 10) * Math.PI * 2; x.beginPath(); x.moveTo(64 + Math.cos(angle) * 30, 64 + Math.sin(angle) * 30); x.lineTo(64 + Math.cos(angle) * 62, 64 + Math.sin(angle) * 62); x.stroke(); }
  const tex = new CanvasTexture(canvas);
  return Array.from({ length: 4 }, () => {
    const sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false, transparent: true, opacity: 0.9 }));
    sprite.visible = false; sprite.renderOrder = 6; scene.add(sprite);
    return { s: sprite, t: 0, size: 1 };
  });
});
let burstAt = 0;
function burst(vector: Vector3, size = 1) {
  if (!isHigh()) return;
  const second = bursts[burstAt++ % bursts.length];
  second.s.position.copy(vector); second.s.visible = true; second.t = 0; second.size = size;
}
function updHits(dt: number) {
  for (const word2 of words) {
    if (!word2.s.visible) continue;
    word2.t += dt;
    if (word2.t >= word2.life) { word2.s.visible = false; continue; }
    const factor = word2.t / word2.life, grow = word2.bubble ? Math.min(1, word2.t * 8) : Math.min(1.25, 0.4 + word2.t * 9);
    if (!word2.bubble) word2.s.position.y += 0.7 * dt;
    word2.s.scale.set(word2.size * grow * 1.9, word2.size * grow * 0.95, 1);
    word2.s.material.opacity = factor > 0.75 ? (1 - factor) * 4 : 1;
  }
  for (const second of bursts) {
    if (!second.s.visible) continue;
    second.t += dt;
    if (second.t > 0.3) { second.s.visible = false; continue; }
    const factor2 = second.t / 0.3; second.s.scale.setScalar(second.size * (0.4 + factor2 * 1.1)); second.s.material.opacity = 0.9 * (1 - factor2);
  }
  ringCam.shake = Math.max(0, ringCam.shake - dt * 1.6);
  ringCam.punch = Math.max(0, ringCam.punch - dt * 0.9);
  ringCam.flash = Math.max(0, ringCam.flash - dt * 3);
}
const v3 = new Vector3();
/** Where a wrestler's `o` is in the world. */
const where = (object: Object3D) => object.getWorldPosition(new Vector3());
const mid = () => where(champ).lerp(where(rival), 0.5);
const dust = (vector: Vector3, count: number, big = 1) => dustFx({ at: v3.set(vector.x, vector.y + 0.05, vector.z), count, big });


// ---------- a win's finish (fight.ts's FINISH) ----------
// A scene of its own. The push: the camera cuts in low and close on the pair at his straw and creeps in as it goes;
// each shove lands with weight (a jolt, a kick of the camera, dust at his heels, the crowd); between them he leans
// back into it. Then his finisher, the camera going with them (an epic's own camera for his flight), slowing to a crawl
// just before his big impact, the camera on him alone and a white ring closing on him, and holding there with him in
// the air: slammed (a whoosh), he's driven down and hits with a boom, a flash, a shake and a roar; left, he falls on his
// own.
const mark = quietly(() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const x = ctx2d(canvas);
  if (x) { x.lineWidth = 34; x.strokeStyle = '#2A0F16'; x.beginPath(); x.arc(128, 128, 92, 0, Math.PI * 2); x.stroke(); x.lineWidth = 20; x.strokeStyle = '#fff'; x.stroke(); }
  const sprite = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), depthTest: false, transparent: true }));
  sprite.visible = false; sprite.renderOrder = 7; scene.add(sprite);
  return sprite;
});
/** The finish's own camera (main.ts blends it in by `k`): where it is and what it looks at. */
export const finishCam = { k: 0, pos: new Vector3(), look: new Vector3() };
/** The presses as last seen, and whether the slam had come down. */
let nWas = 0, landWas = false;
const GOLD = 0xFFD34A;
function finishFx(dt: number) {
  const fin = finish(), pushing = fin?.step === 'push';
  // (the slow motion, the hold and the slam's fall: on him alone)
  const onHim = !!fin && (slamOn(fin) || fin.step === 'slammed');
  // (an epic's own camera, looking up after him, has his flight till then)
  const want = !fin ? 0 : pushing || onHim || !ringCam.take ? 1 : 0;
  finishCam.k = Math.max(0, Math.min(1, finishCam.k + (finishCam.k < want ? dt * 4 : -dt * 1.5)));
  mark.visible = false;
  if (!fin) { nWas = 0; landWas = false; return; }
  if (!pushing) {
    // his finisher: the camera stays in close and goes with him as he's thrown, both of them in it, his side nearer the
    // middle; in the slow motion it comes round onto him alone, and creeps in
    const vector = where(champ.chestAt), second = where(rival.chestAt), vector2 = onHim ? second.clone() : vector.clone().lerp(second, 0.65);
    const slow = slamOn(fin) ? 1 - Math.max(0, fin.holdAt - currentFight().bout.t) / FINISH.slowFor : onHim ? 1 : 0;
    const base = camera.aspect < 1 ? 6.2 : 4.6;
    const far = (onHim ? base * (1 - 0.2 * slow) : Math.max(base, vector.distanceTo(second) * (camera.aspect < 1 ? 1.5 : 1.1) + 2));
    // (on him, from higher up and looking down on him: thrown out among the crowd, the front rows aren't in the way)
    const look = new Vector3(vector2.x, vector2.y - 0.1, vector2.z);
    const pos = onHim ? new Vector3(vector2.x, vector2.y + far * 0.8, vector2.z + far * 0.65) : new Vector3(vector2.x + (vector.x - second.x) * 0.2, vector2.y + far * 0.4, vector2.z + far);
    // (coming back from an epic's own camera: from where that one is)
    if (finishCam.k < 0.05) { finishCam.pos.copy(camera.position); finishCam.look.copy(look); }
    const factor = 1 - Math.exp(-dt * (onHim ? 9 : 6));
    finishCam.look.lerp(look, factor);
    finishCam.pos.lerp(pos, factor);
  }
  if (pushing) {
    // the camera, low and close, from the front of the ring a little round on the champion's side, creeping in
    // (further back on a phone held upright, so both of them fit across it)
    const vector3 = where(champ.chestAt), vector4 = where(rival.chestAt), vector5 = vector3.clone().lerp(vector4, 0.5);
    const far = (camera.aspect < 1 ? 6.2 : 4.6) * (1 - 0.25 * fin.n / FINISH.need);
    finishCam.look.set(vector5.x, vector5.y - 0.1, vector5.z);
    finishCam.pos.set(vector5.x + (vector3.x - vector4.x) * 0.3, vector5.y + far * 0.36, vector5.z + far);
    if (fin.n > nWas + 0.5) {
      champ.kick(5); rival.kick(4); dust(where(rival.legs[0].foot), 10, 1.2); burst(vector5, 0.8); hit(0.2, 0.06, 0.35);
      if (Math.floor(fin.n) % 3 === 0) react('edge');
    }
    nWas = fin.n;
    return;
  }
  // his finisher's last moment: a ring closing on him in the slow motion, white as it holds
  if (slamOn(fin)) {
    const left = Math.max(0, fin.holdAt - currentFight().bout.t) / FINISH.slowFor;
    mark.visible = true;
    mark.position.copy(where(rival.bellyAt));
    mark.scale.setScalar(1 + 1.6 * left);
    mark.material.color.setHex(left <= 0 ? 0xFFFFFF : GOLD);
  }
  // the slam, as he hits: the boom, the dust, the shake, the word
  const land = slamLanded(fin);
  if (land && !landWas) {
    const point = where(rival.chestAt);
    burst(point, fin.slam > 1 ? 2.2 : 1.6); dust(point.clone().setY(CY + RING_TOP), 24, 1.8);
    hit(fin.slam > 1 ? 0.7 : 0.45, fin.slam > 1 ? 0.9 : 0.5, 1.3); react('edge');
    word(fin.slam > 1 ? 'SLAM!!' : 'SLAM!', point.setY(point.y + 0.6), { size: fin.slam > 1 ? 1.7 : 1.3, fill: '#FFD34A', life: 1.1, always: true });
  }
  landWas = land;
}
/** The push's poses: the champion driving him at the straw, him bracing against it. */
function finishPose(pair: [At, At]) {
  if (finish()?.step !== 'push') return;
  pair[0].p = mixPose(pair[0].p, DRIVE, 0.8); pair[1].p = mixPose(pair[1].p, BRACE, 0.8);
}
// ---------- the drummers (the Underground Arena's) ----------
const drummers: Person[] = [];
function drums() {
  if (!parts.drums.visible) return;
  if (!drummers.length) {
    for (const vector of DRUMS) {
      const person = belowGround(new Person(0xF4F1EA)); person.headband(0xC0392B);
      person.position.set(vector.x + 0.8, CY, vector.z); person.rotation.y = -Math.PI / 2;
      scene.add(person); drummers.push(person);
    }
  }
  const loud = crowd.excite > 0.5;
  drummers.forEach((person2, i) => { person2.arms.forEach((group, j) => { group.rotation.x = loud ? -1.4 + Math.sin(currentFight().t * 11 + i + j * Math.PI) * 0.6 : -0.4; }); });
}

// ---------- the bout ----------
/** Who the champion's up against: the boss whose rush it is, or tonight's local. */
const bossOn = () => { const rushNow = currentFight().rush;
return (rushNow ? bossOf(rushNow.boss) : null); };
/** The sparring partner's in the ring for his practice fight (and so not at the teppo post). */
const sparring = () => { const rushNow = currentFight().rush;
return !!rushNow && rushNow.boss < 0; };
let dressedAs = '';
function dressRival() {
  const second = bossOn(), key = second ? second.name : 'local' + (currentFight().bout.n % LOCAL_BELTS.length);
  if (key === dressedAs) return;
  dressedAs = key;
  // (the three last bosses at full weight, the first two a little lighter)
  const rushNow = currentFight().rush;
if (second?.kind) rival.dressAs(LOOKS[second.kind], rushNow!.boss >= 2 ? 200 : 160 + rushNow!.boss * 8);
  else if (second) { rival.dress(PARTNER_BELT); rival.setWeight(140); }
  else { rival.dress(LOCAL_BELTS[currentFight().bout.n % LOCAL_BELTS.length]); rival.setWeight(130 + (currentFight().bout.n * 13) % 30); }
}
/** What was happening last frame, to catch the moments as the clock passes them; and where each wrestler was shown
 *  as the phase changed (they go on from there, so a bout cut short never jumps). */
let was = { phase: '', t: 0 }, since = 0, edged = false, from: [At, At] | null = null, blend = 0.5;
const shown: [At, At] = [at({ who: 0, x: CORNER }), at({ who: 1, x: -CORNER })];
const BLEND = 0.5;
/** The referee's calls, over his head. */
const call = (text: string, life = 1.1) => word(text, v3.set(gyoji.root.position.x, CY + RING_TOP + 1.9, gyoji.root.position.z).clone(), { bubble: true, life, size: 1.05 });

function moments(ph: string, time: number) {
  const crossed = (first: number) => ph === was.phase && was.t < first && time >= first;
  const bout2 = currentFight().bout;
  if (ph !== was.phase) {
    if (ph === 'prep') dressRival();
    if (ph === 'sit') react('crouch');
    if (ph === 'fight') { react('charge'); edged = false; dressRival(); sl.forEach(scale2 => { scale2.arm = 0; scale2.n = 0; scale2.recoil = 0; scale2.snap = 0; }); }
    if (ph === 'pay') { react(currentFight().rush ? (bout2.win ? 'upset' : 'win') : 'win'); startResult(); }
    else { res = null; epicOff(); }
  }
  if (ph === 'prep') {
    if (crossed(2)) react('billing');
    for (const who of [0, 1]) {
      const rikishiModel2 = who ? rival : champ;
      if (crossed(4 + who * 0.4 + 1.0) && isHigh()) saltFx(where(rikishiModel2.arms[0].hand), v3.set(RING.x, CY + RING_TOP, RING.z));
      if (ph === was.phase && stamped(was.t, time, who)) {
        const foot = where(rikishiModel2.legs[0].foot).lerp(where(rikishiModel2.legs[1].foot), 0.5), quake = rikishiModel2.kind === 'catfish';
        dust(foot, quake ? 16 : 6, quake ? 1.5 : 0.8);
        rikishiModel2.kick(3); hit(quake ? 0.3 : 0.05); react('stomp');
        // the earthquake catfish: the ring shakes, and the champion with it
        if (quake) { champ.kick(2.5); word('ゴゴゴ', foot.setY(foot.y + 1.6), { size: 1.1, fill: '#C9D28A', life: 0.9 }); }
      }
    }
  }
  if (ph === 'sit' && crossed(4.85)) call('Hakkeyoi!');
  if (ph === 'fight') {
    if (crossed(0.34)) {
      const vector = mid();
      dust(vector, 14, 1.4); burst(vector.setY(vector.y + 1.0), 1.3); champ.kick(6); rival.kick(6);
      hit(0.3, 0.55, 1);
    }
    for (const first of [2.5, 5.5, 8.5, 11.5]) if (crossed(first)) call('Nokotta!', 1.0);
    if (!edged && Math.abs(bout2.tug) > 0.82) {
      edged = true; react('edge'); ringCam.punch = Math.max(ringCam.punch, 0.7);
      const def = bout2.tug > 0 ? rival : champ;
      word('!!', where(def.neck).setY(CY + 2.6), { size: 0.8, fill: '#FFFFFF' });
      // the octopus, driven to the straw, squirts a little ink
      if (def.kind === 'octopus') inkFx(where(def.bellyAt), 10);
    }
    if (Math.abs(bout2.tug) < 0.5) edged = false;
    if (crossed(9.6)) { const vector2 = mid().setY(CY + 1.6); word('BOMP!', vector2, { size: 1.3, fill: '#FF8A5A' }); burst(vector2, 1.4); champ.kick(5); rival.kick(5); hit(0.12); }
  }
  if (ph === 'pay') {
    if (!res) startResult();
    const right = res!, mv = right.mv, rikishiModel3 = bout2.win ? rival : champ, rikishiModel4 = bout2.win ? champ : rival, len = payLen();
    if (crossed(0.3)) call(bout2.win ? `${CHAMP}!` : `${bossOn()?.name ?? 'The local'}!`, 1.4);
    // the finisher's name: over the ring, or for the epic across the screen
    if (right.name && crossed(mv.nameAt ?? 0.6)) {
      if (right.epic) epicScreen({ text: right.name, for: 1.8 });
      else word(right.name, v3.set(RING.x, CY + RING_TOP + 3.2, RING.z).clone(), { size: 1.4, fill: '#FFD34A', life: 1.6 });
    }
    // its moments, and the thud as he lands
    if (ph === was.phase && was.t < mv.done) mv.beats?.({ context: { ...right.c, t: time }, fx: FX, t0: was.t, t1: Math.min(time, mv.done) });
    if (crossed(mv.lands)) { dust(where(rikishiModel3), 24, 1.8); rikishiModel3.kick(9); rikishiModel4.kick(2); hit(0.55, 0.3, 1.2); if (rikishiModel3.kind === 'octopus') inkFx(where(rikishiModel3.bellyAt), 34); }
    // the puffer, pushed out, goes down like a balloon
    if (rikishiModel3.kind === 'puffer' && !right.name && crossed(1.4)) word('PFFFT', where(rikishiModel3.neck).setY(CY + 2.4), { size: 1.0, fill: '#F7EFD6', life: 1.0 });
    // (the bow, in the aftermath)
    if (crossed(mv.done + UP + 1.5 * ((len - mv.done - UP) / 5.3))) react('bow');
  }
}
/** What a finisher's moments (finishRig.ts's Fx) do here: its points are the ring's (x, z from its middle, y up from
 *  the cellar's floor). */
const toW = (point: V3) => new Vector3(RING.x + point[0], CY + point[1], RING.z + point[2]);
const PART = { hips: (rikishiModel2: RikishiModel) => rikishiModel2.hips, belly: (rikishiModel2: RikishiModel) => rikishiModel2.bellyAt, chest: (rikishiModel2: RikishiModel) => rikishiModel2.chestAt, head: (rikishiModel2: RikishiModel) => rikishiModel2.neck, hand0: (rikishiModel2: RikishiModel) => rikishiModel2.arms[0].hand, hand1: (rikishiModel2: RikishiModel) => rikishiModel2.arms[1].hand, foot0: (rikishiModel2: RikishiModel) => rikishiModel2.legs[0].foot, foot1: (rikishiModel2: RikishiModel) => rikishiModel2.legs[1].foot };
const who = (width2: 'W' | 'L') => (res ? (width2 === 'W' ? res.c.W : res.c.L) : champ);
const FX: Fx = {
  word: (text, point, object) => word(text, toW(point), object),
  dust: (point, count = 8, big = 1) => dust(toW(point), count, big),
  burst: (point, size) => burst(toW(point), size),
  hit,
  ink: (point, count = 24) => inkFx(toW(point), count),
  slime: point => slimeFx(toW(point)),
  react,
  kick: (width2, value) => who(width2).kick(value),
  at: (width2, part) => { const vector = where(PART[part](who(width2))); return [vector.x - RING.x, vector.y - CY, vector.z - RING.z]; },
  screen: object => epicScreen(object),
};
/** The slapping and the heaves, as the fight goes. */
function fightBeats(progress: number, dt: number) {
  const tug = currentFight().bout.tug;
  // how fast the push is going, and which way (smoothed): a turn of it is a heave, while they're locked on
  const before = drive;
  drive += ((tug - lastTug) / Math.max(dt, 1e-3) - drive) * Math.min(1, dt * 8);
  lastTug = tug;
  footPh += dt * (2.5 + 10 * Math.min(1, Math.abs(drive) * 1.6));
  const group = gripped(progress);
  if (progress > 1.2 && group > 0.6 && Math.sign(before) !== Math.sign(drive) && Math.abs(drive) > 0.01) {
    dust(mid(), 8, 1.1); champ.kick(3); rival.kick(3); hit(0.14, 0, 0.45);
  }
  if (progress < 0.36 || group > 0.25 || bump(progress)) { sl.forEach(scale2 => { scale2.snap = Math.max(0, scale2.snap - dt * 7); scale2.recoil *= Math.exp(-dt * 4); }); return; }
  sl.forEach((scale2, i) => {
    const ours = (i === 0) === (drive > 0), was = scale2.arm;
    scale2.arm = (scale2.arm + dt * (ours ? 5.2 : 2.4)) % 1;
    if (scale2.arm < was) scale2.n++;
    if (was < 0.5 && scale2.arm >= 0.5) {
      const me = i ? rival : champ, them = i ? champ : rival, vector = where(them.neck).lerp(where(me.neck), 0.35);
      burst(vector, 0.7); them.kick(ours ? 2.5 : 1.2); sl[1 - i].snap = 1; sl[1 - i].recoil += ours ? 0.05 : 0.02;
      const say = i && rival.kind ? SLAPS[rival.kind] : ['PAF!', 'SLAP!', 'WHAP!'];
      if (ours && scale2.n % 3 === 0) word(say[(scale2.n / 3) % 3], vector.setY(vector.y + 0.4), { size: 0.9 });
    }
    scale2.snap = Math.max(0, scale2.snap - dt * 7); scale2.recoil *= Math.exp(-dt * 4);
  });
}

/** Stands a wrestler where `s` says, on the ground there (the ring's top, the pallets or the floor). */
function place(rikishiModel2: RikishiModel, at2: At, dt: number) {
  rikishiModel2.position.set(RING.x + at2.x, CY + ground(at2.x, at2.z) + at2.air, RING.z + at2.z);
  rikishiModel2.rotation.set(0, at2.yaw, 0);
  rikishiModel2.apply(at2.p, dt);
}

/** Fukure's temper: blown up for the glare, the charge, while he's winning and for his win; down when he's beaten. */
function temper(ph: string, time: number) {
  if (ph === 'prep') { const second = (time - 0.4 - 6.5) % BLOCK; return time > 6.9 && second > 6.8 && second < 9.6 ? 1 : 0; }
  if (ph === 'sit') return time > 4.2 ? 0.7 : 0;
  if (ph === 'fight') return time < 1.2 || currentFight().bout.tug < -0.25 ? 1 : 0.3;
  return !currentFight().bout.win ? (time < 4 ? 1 : 0) : time < 1.6 ? 0.8 : 0;
}
let puffed = false;
/** Where the champion trains while the doors are shut: by the teppo post, on the open floor just west of his sparring
 *  partner (clear of the fence south of the post), facing out. */
const WARM_UP = { x: TEPPO.x - 1.95 - RING.x, z: TEPPO.z + 0.25 - RING.z };
/** The champion's stamps, over and over, while he waits for the doors to open. */
function warmUp(time: number): At {
  const color2 = time % SHIKO, leg = Math.floor(time / SHIKO) % 2;
  const point = color2 < 0.8 ? mixPose(RISE, shikoUp(leg), ease(color2 / 0.8)) : color2 < 1.08 ? shikoUp(leg)
    : color2 < 1.22 ? mixPose(shikoUp(leg), SHIKO_LOW, (color2 - 1.08) / 0.14) : mixPose(SHIKO_LOW, RISE, ease(clamp01((color2 - 1.5) / 0.65)));
  return { ...WARM_UP, yaw: 0, p: point, air: 0 };
}
function pose2(dt: number) {
  const bout2 = currentFight().bout, time = bout2.t;
  // the doors still shut (a player who's just come down, before their first soup): no fight yet, nobody in the ring,
  // and the champion training by the teppo post
  rival.visible = !currentFight().quiet || !!currentFight().rush;
  if (!rival.visible) {
    const at2 = warmUp(currentFight().t);
    place(champ, at2, dt);
    shown[0] = at2;
    return;
  }
  dressRival();
  rival.agitate = bout2.phase === 'fight' ? 1 : 0;
  if (rival.kind === 'puffer') {
    rival.puffTo = temper(bout2.phase, time);
    if (rival.puffTo > 0.9 && !puffed) word('PUFF!', where(rival.neck).setY(CY + 2.5), { size: 1.0, fill: '#FFE07A' });
    puffed = rival.puffTo > 0.5;
  }
  let pair: [At, At];
  if (bout2.phase === 'prep') pair = [ritual(time, 0), ritual(time, 1)];
  else if (bout2.phase === 'sit') pair = [crouchAt(time, 0), crouchAt(time, 1)];
  else if (bout2.phase === 'fight') {
    fightBeats(time, dt); pair = fightAt(time);
    finishPose(pair);
    end = pair;
  }
  else pair = resultAt(time, dt);
  // a phase that started from somewhere else (a bout cut short, a rush rung mid-ritual) blends on from where they were
  if (bout2.phase !== 'pay' && from && since < blend) {
    const factor = ease(since / blend);
    pair = pair.map((at3, i) => ({ x: lerp(from![i].x, at3.x, factor), z: lerp(from![i].z, at3.z, factor), yaw: lerp(from![i].yaw, at3.yaw, factor), p: mixPose(from![i].p, at3.p, factor), air: lerp(from![i].air, at3.air, factor) })) as [At, At];
  }
  if (bout2.phase !== 'pay') { place(champ, pair[0], dt); place(rival, pair[1], dt); ringCam.y = ringCam.wide = 0; ringCam.take = false; }
  shown[0] = pair[0]; shown[1] = pair[1];
  ringCam.at.x = RING.x + (pair[0].x + pair[1].x) / 2; ringCam.at.z = RING.z + (pair[0].z + pair[1].z) / 2;

  // the referee follows the pair from behind, crouches with them, and points his fan at the winner
  const ph = bout2.phase, middle = (pair[0].x + pair[1].x) / 2;
  const want = ph === 'fight' ? middle * 0.7 : ph === 'pay' && time < 2 ? middle * 0.4 : 0;
  gyoji.x += (want - gyoji.x) * Math.min(1, dt * 3);
  gyoji.root.position.set(RING.x + gyoji.x, CY + ground(gyoji.x, -1.75), RING.z - 1.75);
  const crouching = (ph === 'sit' && time > 0.6) || (ph === 'fight' && time < 0.4) ? 1 : 0, pointing = ph === 'pay' && time > 0.25 && time < 3.5;
  gyoji.body.position.y = -0.18 * crouching; gyoji.body.rotation.x = 0.25 * crouching;
  gyoji.hakama.scale.set(1 + 0.12 * crouching, 1 - 0.3 * crouching, 1 + 0.12 * crouching);
  gyoji.root.rotation.y = pointing ? (bout2.win ? 0.9 : -0.9) : ph === 'fight' ? Math.sin(currentFight().t * 0.8) * 0.2 : 0;
  gyoji.arms[1].rotation.set(pointing ? -1.4 : crouching ? -1.5 : ph === 'fight' ? -1.2 + Math.sin(currentFight().t * 4) * 0.25 : -0.9, 0, pointing ? (bout2.win ? -0.6 : 0.6) : 0);
  gyoji.arms[0].rotation.x = crouching ? -0.6 : -0.15;
  if (ph === 'fight') gyoji.root.position.y += Math.abs(Math.sin(currentFight().t * 6)) * 0.03;
}

/** The sparring partner, slapping the teppo post with one hand and the other. */
const TEPPO_SLAP = pose({ bend: 0.25, l0x: 0.3, l0z: 0.35, l0k: 0.45, l1x: -0.2, l1z: 0.3, l1k: 0.15, head: -0.2 });
function spar(dt: number) {
  // (off to the ring for his practice fight)
  partner.visible = !sparring();
  partner.position.set(TEPPO.x - 0.75, CY, TEPPO.z);
  partner.rotation.y = Math.PI / 2;
  const sine = Math.sin(currentFight().t * 5);
  partner.apply({ ...TEPPO_SLAP, a0x: 1.45 - Math.max(0, sine) * 0.5, a0e: 0.2 + Math.max(0, sine) * 0.9, a1x: 1.45 - Math.max(0, -sine) * 0.5, a1e: 0.2 + Math.max(0, -sine) * 0.9 }, dt);
}

// ---------- every frame ----------
/** The 'dohyo' stage-up, or a stage 3 save: the referee in the ring, and the wrestlers. They're put where they stand
 *  now at once: only the cellar's frames move them, and a save loaded upstairs has none till the player goes down
 *  (ring.ts), which left them standing where they were made, in the middle of the restaurant. (The balance sims, which
 *  never draw them, leave them be: headless.ts.) */
export function openRing() {
  gyoji.root.visible = champ.visible = rival.visible = partner.visible = true;
  gyoji.root.position.set(RING.x, CY + RING_TOP, RING.z - 1.75);
  if (headless.on) return;
  pose2(0);
  spar(0);
}

/** Whether the doors were shut last frame: opening, the champion walks over from the teppo post to his corner. */
let shut = false;
export function updDohyo(dt: number) {
  if (!gyoji.root.visible) return;
  const ph = currentFight().bout.phase, fight2 = currentFight().bout.t, quiet = currentFight().quiet && !currentFight().rush;
  if (ph !== was.phase || (shut && !quiet)) {
    from = was.phase ? [{ ...shown[0] }, { ...shown[1] }] : null; since = 0;
    blend = shut && !quiet ? 1.8 : BLEND;
  } else since += dt;
  shut = quiet;
  moments(ph, fight2);
  pose2(dt);
  was = { phase: ph, t: fight2 };
  spar(dt);
  drums();
  updHits(dt);
  finishFx(dt);
  updEpic(dt);
  // Mr. Fugu puffs up when the house roars
  boss.puffTo = crowd.excite > 1 ? 1 : 0;
  boss.update(dt);
}
/** The champion and his opponent, the sparring partner and the referee, for tests. */
export const ring = { champ, rival, partner, gyoji: gyoji.root };
