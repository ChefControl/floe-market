// Fish swimming in the water, hooking them, and chopping them into slices.
import { type BufferGeometry, type Group, type Material, type Mesh, Plane, Vector3 } from 'three';
import { boost } from './economy';
import { bodyMat, newFish } from './fishModel';
import { newFillet } from './items';
import { chipsFx, dripFx, pourFx, splashFx } from './fx';
import { apart, dice } from './kit';
import { PIER } from './layout';
import { G, mat, mesh, scene } from './render';
import { lay, ropeGeometry } from './rope';
import { cast, chop, flop, splash } from './sfx';
import { BLADE_HOME, BLADE_Y, blade, CHOP, chopTop, pile } from './stations';
import { d2xz, FY, rand, type XZ } from './util';

export interface Fish {
  g: Group;
  body: Mesh;
  tail: Group;
  h: number;
  sp: number;
  state: 'swim' | 'hooked' | 'gone';
  /** Respawn countdown while gone. */
  re: number;
  /** How far it's dipped down to pass under the pier, 0 to 1. */
  dive: number;
}

const FISH_BOX = { x0: -15, x1: 6, z0: -16, z1: -7.6 };
/** How high they swim, their backs and fins out of the water, bobbing by SWIM_BOB; and how deep they dip to pass under
 *  the pier (layout.ts PIER), their dorsal fins clear under the boards, starting DIP_NEAR before. */
const SWIM_Y = 0.04, SWIM_BOB = 0.03, DIP_Y = -0.16, DIP_NEAR = 1.0;
/** Whether `p` is under (or near) the pier. */
function underDeck(vector: Vector3) {
  const near = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) =>
    vector.x > x0 - DIP_NEAR && vector.x < x1 + DIP_NEAR && vector.z > z0 - DIP_NEAR && vector.z < z1 + DIP_NEAR;
  const { x0, x1, edge, arm } = PIER;
  return near({ x0, x1, z0: arm.z0, z1: edge }) || near({ x0: arm.x0, x1, z0: arm.z0, z1: arm.z1 });
}
const fish: Fish[] = [];

function placeFish({ fish2, far = false }: { fish2: Fish; far?: boolean }) {
  fish2.g.position.set(rand(FISH_BOX.x0, FISH_BOX.x1), SWIM_Y, far ? rand(-16, -12) : rand(FISH_BOX.z0, FISH_BOX.z1));
  fish2.dive = underDeck(fish2.g.position) ? 1 : 0;
  fish2.h = rand(0, Math.PI * 2); fish2.state = 'swim'; fish2.g.visible = true; fish2.g.scale.setScalar(1); fish2.g.rotation.set(0, 0, 0);
  // whole again, after being chopped
  fish2.body.material = bodyMat;
  fish2.g.children.forEach(object => { object.visible = true; });
}

for (let i = 0; i < 16; i++) {
  const fish2: Fish = { ...newFish(), h: 0, sp: rand(.7, 1.3), state: 'swim', re: 0, dive: 0 };
  scene.add(fish2.g); placeFish({ fish2 }); fish.push(fish2);
}

export function updFish(dt: number, time: number) {
  for (const fish3 of fish) {
    if (fish3.state === 'swim') {
      fish3.h += Math.sin(time * 0.7 + fish3.sp * 10) * dt * 0.9;
      const point = fish3.g.position, second = FISH_BOX;
      if (point.x < second.x0 || point.x > second.x1 || point.z < second.z0 || point.z > second.z1) {
        const cx = (second.x0 + second.x1) / 2, cz = (second.z0 + second.z1) / 2;
        const want = Math.atan2(cz - point.z, cx - point.x);
        fish3.h += Math.sin(want - fish3.h) * dt * 3;
      }
      point.x += Math.cos(fish3.h) * fish3.sp * dt; point.z += Math.sin(fish3.h) * fish3.sp * dt;
      fish3.dive += ((underDeck(point) ? 1 : 0) - fish3.dive) * Math.min(1, dt * 5);
      point.y = SWIM_Y + (DIP_Y - SWIM_Y) * fish3.dive + Math.sin(time * 3 + fish3.sp * 7) * SWIM_BOB;
      fish3.g.rotation.y = -fish3.h;
      fish3.tail.rotation.y = Math.sin(time * 12 + fish3.sp * 5) * 0.45;
    } else if (fish3.state === 'gone') {
      fish3.re -= dt;
      if (fish3.re <= 0) placeFish({ fish2: fish3, far: true });
    }
  }
}

// ---------- catching ----------
export type CatchSource = 'player' | 'turret' | 'net';
/**
 * What draws a catch's line. The player's is a plain line off the rod (below); the auto harpoon brings its own, with
 * the harpoon on its end (machines.ts). One catch at a time draws with it: a new catch on the same line takes it over.
 */
export interface Line {
  /** The rope's shape (a `ropeGeometry`, rope.ts), and what it's drawn in. */
  geo: BufferGeometry;
  material: Material;
  /**
   * Lays the rope `t` seconds into the catch, from where the fisher holds it (`from`): on its way out to the fish
   * (`q` null) until it reaches it at REACH, then with the fish `q` of the way through the air to the block (0 to 1).
   * Says whether the rope still shows.
   */
  draw(options: { time: number; from: Vector3; fish: Vector3; other: number | null }): boolean;
  /** The catch has landed (or another has taken the line). */
  done(): void;
}
/** Seconds a line takes to reach its fish, and the fish then takes through the air to the block. */
export const REACH = 0.22, FLIGHT = 0.6;
interface Hook {
  f: Fish;
  rope: Mesh | null;
  line: Line | null;
  origin: () => Vector3;
  src: CatchSource;
  t: number;
  start: Vector3; airborne: boolean;
  /** Which way it was heading when it was pulled out, which comes round to the block's as it flies. */
  yaw: number;
  /** Seconds until it next drips. */
  drip: number;
}

/** Fish hooked but not yet chopped; each will become 3 slices. */
let incomingFish = 0;
const hooks: Hook[] = [];
/** Fish that have just landed on the block, and how long ago: they flatten against it and spring back. */
const landed: { f: Fish; t: number }[] = [];

/** Fillets still on their way: fish being reeled in or chopped. */
export function filletsInProgress() { return incomingFish * 3; }

/** Whether the fish pile has room for another catch's slices (counting what's still being reeled in and chopped). */
export const pileHasRoom = () => pile.count2 + filletsInProgress() + 3 <= pile.cap;

/** The nearest fish swimming free within a line's reach of `from`, if there is one. */
export function nearestFish(from: XZ): Fish | null {
  let best: Fish | null = null, bd = 1e9;
  for (const fish3 of fish) {
    if (fish3.state !== 'swim') continue;
    const distance = d2xz(fish3.g.position, from);
    if (distance < bd) { bd = distance; best = fish3; }
  }
  return best && bd <= 11 * 11 ? best : null;
}

/** The lowest a line hangs: on the water, or on the dock's boards this side of its edge. */
export const lineFloor = (x: number, z: number) => z > PIER.edge && Math.abs(x) < 7.6 ? FY + 0.04 : 0.02;

// The player's line: plain and gold, whipping out to the fish with a wave along it, taut as it takes the fish's weight,
// then slack as the fish comes over, and gone before it lands.
const GOLD = 0xF2C14E;
const tip = new Vector3();
function rodLine(count: number): Line & { busy: boolean } {
  const geo = apart(() => ropeGeometry(0.025), dice(0x20D + count));
  return {
    geo, material: mat(GOLD), busy: false,
    draw({ time: time2, from, fish: fp, other }) {
      if (other === null) {
        const scale2 = time2 / REACH;
        tip.lerpVectors(from, fp, scale2);
        lay({ geometry: geo, from, to: tip, hang: { sag: -0.35 * scale2 * (1 - scale2), wave: 0.12 * (1 - scale2), waves: 1.5, phase: time2 * 46, floor: lineFloor } });
        return true;
      }
      if (other >= 0.7) return false;
      const slack = Math.max(0, (other - 0.3) / 0.4), since = other * FLIGHT;
      lay({ geometry: geo, from, to: fp, hang: { sag: 0.5 * slack * slack, wave: 0.05 * Math.exp(-since / 0.07) * Math.cos(since * 70), phase: -Math.PI / 2, floor: lineFloor } });
      return true;
    },
    done() { this.busy = false; },
  };
}
const rods: ReturnType<typeof rodLine>[] = [];
function freeRod() {
  let radius = rods.find(x => !x.busy);
  if (!radius) rods.push(radius = rodLine(rods.length));
  radius.busy = true;
  return radius;
}

/**
 * Hooks the nearest free fish in range and reels it to the chopping block.
 * `origin` is re-read every frame so the rope follows a moving fisher. `line` draws it (the player's, if none's given).
 */
export function tryCatch(origin: () => Vector3, src: CatchSource, line?: Line): Fish | null {
  if (!pileHasRoom()) return null;
  const from = origin();
  const best = nearestFish(from);
  if (!best) return null;
  best.state = 'hooked'; incomingFish++;
  // (a rope's made for each catch, as one always was: three.js names what it makes from the game's luck, so a catch
  // still takes just as much of it, and the same game plays out the same)
  const rope = src === 'net' ? null : mesh({ geo: G.rope, material: GOLD });
  const drawn = rope ? line ?? freeRod() : null;
  if (rope && drawn) {
    // a line that's still out on an earlier catch lets go of it
    for (const hook of hooks) if (hook.line === drawn) { if (hook.rope) scene.remove(hook.rope); hook.rope = hook.line = null; }
    rope.geometry = drawn.geo; rope.material = drawn.material;
    rope.frustumCulled = false; rope.visible = false;
    scene.add(rope);
  }
  hooks.push({ f: best, rope, line: drawn, origin, src, t: 0, start: new Vector3(), airborne: false, yaw: 0, drip: 0 });
  cast(from, src);
  return best;
}

/** The angle `a` as one between -π and π. */
const wrap = (first: number) => first - Math.round(first / (Math.PI * 2)) * Math.PI * 2;

const chipOrigin = new Vector3();
export function updHooks(dt: number) {
  for (let i = hooks.length - 1; i >= 0; i--) {
    const hook = hooks[i]; hook.t += dt;
    const from = hook.origin();
    const fp = hook.f.g.position;
    const reach = hook.src === 'net' ? 0 : REACH;
    if (hook.t < reach) {
      if (hook.rope && hook.line) hook.rope.visible = hook.line.draw({ time: hook.t, from, fish: fp, other: null });
      continue;
    }
    if (!hook.airborne) { hook.airborne = true; hook.start.copy(fp); hook.yaw = wrap(hook.f.g.rotation.y); splash(fp); splashFx(fp); }
    const other = Math.min(1, (hook.t - reach) / FLIGHT);
    fp.lerpVectors(hook.start, chopTop, other); fp.y += 2.4 * 4 * other * (1 - other);
    // Through the air it turns once, head over tail: slowly off the water, fast over the top and slowly onto the block,
    // where it comes down lying flat, its nose the way the block wants it. Its tail flaps, and it drips on the way up.
    const turn = other * other * (3 - 2 * other);
    hook.f.g.rotation.set(0, hook.yaw * (1 - turn), turn * Math.PI * 2);
    hook.f.tail.rotation.y = Math.sin(hook.t * 38) * 0.6 * (1 - other * 0.6);
    hook.drip -= dt;
    if (other < 0.55 && hook.drip <= 0) { hook.drip = 0.045; pourFx({ at: fp, color: 0xBDEFF8, count: 1, size: 0.03 }); }
    if (hook.rope && hook.line) hook.rope.visible = hook.line.draw({ time: hook.t, from, fish: fp, other });
    if (other >= 1) {
      if (hook.rope) scene.remove(hook.rope);
      hook.line?.done();
      hook.f.g.rotation.set(0, 0, 0); // lands across the block, waiting its turn
      hook.f.tail.rotation.y = 0;
      flop(chopTop);
      dripFx(chopTop);
      landed.push({ f: hook.f, t: 0 });
      chopper.queue.push(hook.f); hooks.splice(i, 1);
    }
  }
  // a fish that's just landed flattens against the block, springs back a little too far, and settles
  for (let i = landed.length - 1; i >= 0; i--) {
    const left = landed[i]; left.t += dt;
    const progress = Math.min(1, left.t / 0.26), squash = 1 - 0.3 * (1 - progress) ** 2 * Math.cos(progress * Math.PI * 2.5);
    left.f.g.scale.set(1, squash, 1 + (1 - squash) * 0.6);
    if (progress >= 1) { left.f.g.scale.setScalar(1); landed.splice(i, 1); }
  }
}

// ---------- chopping ----------
// The fish lies across the block, nose towards +x, and the cleaver comes down three times from the tail towards the
// head. Each cut takes a slice off (the fish's body is clipped at the cut, and its fins and tail behind it go) and
// sends it to the pile; what's left of the head goes in the bin.
const chopper = { queue: [] as Fish[], cur: null as Fish | null, t: 0, cuts: 0 };
/** Where the three cuts fall, from the middle of the fish. */
const CUTS = [-0.32, 0.02, 0.36];
/** The fish on the block gets its own body material, clipped by this plane: everything behind the last cut is gone. */
const cut = new Plane(new Vector3(1, 0, 0), Infinity);
const choppedMat = bodyMat.clone();
choppedMat.clippingPlanes = [cut];

export function updChopper(dt: number) {
  if (!chopper.cur && chopper.queue.length) {
    const fish3 = chopper.cur = chopper.queue.shift()!;
    chopper.t = 0; chopper.cuts = 0;
    fish3.g.position.copy(chopTop); fish3.g.rotation.set(0, 0, 0);
    cut.constant = Infinity;
    fish3.body.material = choppedMat;
  }
  const cur2 = chopper.cur;
  if (!cur2) { blade.position.set(BLADE_HOME.x, BLADE_Y, BLADE_HOME.z); return; }
  chopper.t += dt;
  const each = 0.42 / boost('training') / CUTS.length, i = Math.min(CUTS.length - 1, Math.floor(chopper.t / each));
  const x = chopTop.x + CUTS[i], factor = Math.min(1, (chopper.t - i * each) / each);
  // the cleaver moves over the next cut and comes down through it
  blade.position.set(x, BLADE_Y - Math.sin(factor * Math.PI) * 0.36, CHOP.z);
  cur2.g.position.copy(chopTop);
  if (chopper.cuts <= i && factor >= 0.5) {
    chopper.cuts++;
    chop(CHOP, i);
    chipsFx(chipOrigin.set(x, chopTop.y + 0.05, CHOP.z));
    cut.constant = -x;
    cur2.g.children.forEach(object => { if (object !== cur2.body) object.visible = object.position.x > CUTS[i]; });
    const mesh2 = newFillet(); mesh2.position.set(x - 0.15, chopTop.y, CHOP.z);
    pile.receive({ mesh: mesh2, dur: 0.32, arc: 1.1 });
  }
  if (chopper.cuts === CUTS.length && chopper.t >= each * CUTS.length) {
    incomingFish--; cur2.state = 'gone'; cur2.re = rand(1, 3); cur2.g.visible = false; chopper.cur = null;
  }
}
