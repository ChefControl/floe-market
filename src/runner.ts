// The hired runners (the 'runner' and 'runner2' unlocks, and stage 2's 'runner3'): they ferry fish slices from the pile
// to whichever stage 1 counter is lowest, and in stage 2 to the fish tray on the restaurant's kitchen line; there, once
// there's a farmer, they also carry the rice in from the farmer's stack, whichever the kitchen line is shorter of.
import { animPerson, moveEnt, Person, type Walker } from './characters';
import { C1, COUNTERS, SLED } from './counters';
import { boost } from './economy';
import { carrySlot, Holder } from './holder';
import { scene } from './render';
import { groundY } from './layout';
import { FISH_DROP, fishTray, ricePot, sushi } from './restaurant';
import { riceFarmer, fieldStack, stackStand, TO_POT } from './rice';
import { PILE_STAND, pile } from './stations';
import { FY, V, type XZ } from './util';

/** Somewhere to unload: where to stand, what to fill, and which way to face. */
interface Target { pos: XZ; stock: Holder; h: number }

interface Runner extends Walker {
  g: Person;
  /** Which runner this is: they stand side by side, the first in the middle. */
  i: number;
  back: Holder;
  state: 'toPile' | 'load' | 'toTarget' | 'unload' | 'toStack' | 'loadRice' | 'toRice' | 'unloadRice';
  /** Waypoints left on a rice trip (stage 2), and the bags it's gone for (-1: taking them back). */
  path: XZ[];
  bags: number;
  /** Per-item transfer cooldown. */
  t: number;
  /** Time spent at the pile without picking anything up. */
  wait: number;
  target: Target | null;
}

/** How far each runner stands from the first one, sideways along the pile, a counter or the kitchen line. */
const SIDE = [0, -0.7, 0.7];
/** Each runner's shirt. */
const SHIRTS = [0xFFC93C, 0x4FB3BF, 0xE86A92];
const beside = (runner: Runner, at: XZ) => V(at.x + SIDE[runner.i], FY, at.z);
const besideSled = (runner: Runner, at: XZ) => V(at.x, FY, at.z + SIDE[runner.i]);

/** Where a runner stands to unload at the kitchen line, just north of the fish drop-off. */
const tray = (runner: Runner): Target => ({ pos: beside(runner, V(FISH_DROP.x, FY, FISH_DROP.z - 0.1)), stock: fishTray, h: 0 });

/** The kitchen line once the restaurant is open; otherwise the open counter with the fewest fillets. */
function pickTarget(runner: Runner): Target {
  if (sushi.built) return tray(runner);
  const counter = COUNTERS.filter(counter2 => counter2.enabled && counter2.dropPos).sort((first, second) => first.stock.count2 - second.stock.count2)[0] ?? C1;
  return counter === SLED ? { pos: besideSled(runner, counter.dropPos!), stock: counter.stock, h: Math.PI / 2 } : { pos: beside(runner, counter.dropPos!), stock: counter.stock, h: 0 };
}

export const runners: Runner[] = [];

export function hireRunner(): Runner {
  const runner: Runner = {
    g: new Person(SHIRTS[runners.length]), i: runners.length, h: 0, speed: 3.3, moving: false,
    state: 'toPile', t: 0, wait: 0, target: null, path: [], bags: 0,
    back: new Holder(i => carrySlot(runner, i), 8),
  };
  runner.g.position.copy(beside(runner, PILE_STAND));
  scene.add(runner.g);
  runners.push(runner);
  return runner;
}

/** Fish slices the runners are carrying, and bags of rice (for saving). */
export const runnersLoad = () => runners.reduce((total, runner) => total + runner.back.count('fish'), 0);
export const runnersRice = () => runners.reduce((total, runner) => total + runner.back.count('rice'), 0);

/**
 * The crew upgrade speeds the runners up (up to twice): crew training at the market, then the kitchen crew once the
 * restaurant's open, when they're part of it.
 */
const pace = () => Math.min(2, boost(sushi.built ? 'crew' : 'training'));

/** Room left in the rice pot, less the bags runners are already bringing it. */
const riceRoom = () => ricePot.cap - ricePot.count2 - runners.reduce((total, runner) => total + (runner.bags <= 0 ? 0 : runner.state === 'toRice' || runner.state === 'unloadRice' ? runner.back.count2 : runner.bags), 0);
/** Room on the kitchen line's fish tray, less the fish the other runners are bringing it. */
const fishRoom = (me: Runner) => fishTray.cap - fishTray.count2 - runners.reduce((total, runner) => total + (runner !== me && (runner.state === 'toTarget' || runner.state === 'unload') ? runner.back.count2 : 0), 0);
/**
 * Stage 2, with a farmer: whether `r` goes for rice rather than fish, when there's a load of it on the farmer's stack
 * and room in the rice pot for it. It does when the rice pot's emptier than the fish tray (counting what's on the way to
 * each), or the tray has no room for a load of fish.
 */
const riceWanted = (runner: Runner) => {
  if (!sushi.built || !riceFarmer() || fieldStack.items.length < 4 || riceRoom() < 4) return false;
  const fish = fishRoom(runner);
  return fish < runner.back.cap || riceRoom() / ricePot.cap > fish / fishTray.cap;
};
/** From the kitchen line out through the farm door to the stack, where each runner stands a step north of the porter. */
const toStack = (runner: Runner) => [...TO_POT].reverse().slice(1).map(vector => ({ x: vector.x, z: vector.z })).concat([stackStand(1 + runner.i)]);

export function updRunners(dt: number) {
  for (const runner of runners) updRunner(runner, dt);
}

function updRunner(runner: Runner, dt: number) {
  const factor = pace();
  runner.speed = 3.3 * factor;
  // A counter closing under them (the stage-up) sends them on to the kitchen line.
  if (runner.target && runner.target.stock !== fishTray && sushi.built) {
    runner.target = tray(runner);
    if (runner.state === 'unload') runner.state = 'toTarget';
  }
  if (runner.state === 'toPile') {
    if (moveEnt(runner, beside(runner, PILE_STAND), dt)) { runner.state = 'load'; runner.wait = 0; }
  } else if (runner.state === 'load' && runner.bags < 0) {
    // (fish the kitchen line had no room for, back on the pile; with the pile full, into the bin behind it)
    runner.h = Math.PI; runner.t -= dt;
    if (runner.t <= 0 && runner.back.items.length) {
      runner.t = 0.08 / factor;
      if (pile.hasRoom()) pile.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.7 });
      else scene.remove(runner.back.take()!);
    }
    if (!runner.back.count2) runner.bags = 0;
  } else if (runner.state === 'load' && !runner.back.count2 && riceWanted(runner)) {
    runner.bags = Math.min(runner.back.cap, riceRoom());
    runner.state = 'toStack'; runner.path = toStack(runner);
  } else if (runner.state === 'toStack' || runner.state === 'toRice') {
    if (moveEnt(runner, runner.path[0], dt)) runner.path.shift();
    if (!runner.path.length) { runner.state = runner.state === 'toStack' ? 'loadRice' : 'unloadRice'; runner.wait = 0; }
  } else if (runner.state === 'loadRice') {
    runner.h = 0; runner.t -= dt; runner.wait += dt;
    // (bags it couldn't get into the rice pot go back on the stack first; with the stack full, into the bin by it)
    if (runner.t <= 0 && runner.bags < 0 && runner.back.items.length) {
      runner.t = 0.08 / factor;
      if (fieldStack.hasRoom()) fieldStack.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.7 });
      else scene.remove(runner.back.take()!);
    } else if (runner.t <= 0 && runner.bags > runner.back.count2 && fieldStack.items.length) { runner.t = 0.08 / factor; runner.back.receive({ mesh: fieldStack.take()!, dur: 0.25, arc: 0.7 }); runner.wait = 0; }
    if (runner.bags < 0 ? !runner.back.count2 : runner.back.count2 >= runner.bags || (runner.wait > 1.2 && !fieldStack.items.length)) {
      if (runner.back.count2 && runner.bags > 0) { runner.state = 'toRice'; runner.path = TO_POT.map(vector => ({ x: vector.x + SIDE[runner.i] * 0.5, z: vector.z })); }
      else { runner.bags = 0; runner.state = 'toPile'; }
    }
  } else if (runner.state === 'unloadRice') {
    runner.h = 0; runner.t -= dt; runner.wait += dt;
    if (runner.t <= 0 && runner.back.items.length && ricePot.hasRoom()) { runner.t = 0.08 / factor; ricePot.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.8 }); runner.wait = 0; }
    if (runner.back.count2 === 0) { runner.bags = 0; runner.state = 'toPile'; }
    // (someone else filled the pot meanwhile: the rest goes back on the stack, so the fish isn't held up)
    else if (runner.wait > 3) { runner.bags = -1; runner.state = 'toStack'; runner.path = toStack(runner); }
  } else if (runner.state === 'load') {
    runner.h = Math.PI; runner.t -= dt; runner.wait += dt;
    // (in stage 2, only what the kitchen line has room for: fish held at a full tray holds up the rice)
    // (and not for a slice or two: a trip's worth)
    const want = !sushi.built || (fishRoom(runner) > runner.back.count2 && (runner.back.count2 > 0 || fishRoom(runner) >= 4));
    if (runner.t <= 0 && runner.back.hasRoom() && pile.items.length && want) {
      runner.t = 0.08 / factor; runner.back.receive({ mesh: pile.take()!, dur: 0.25, arc: 0.7 }); runner.wait = 0;
    }
    if (!runner.back.hasRoom() || (runner.back.count2 > 0 && runner.wait > 1.2 && (!pile.items.length || !want))) {
      runner.target = pickTarget(runner); runner.state = 'toTarget';
    }
  } else if (runner.state === 'toTarget') {
    if (moveEnt(runner, runner.target!.pos, dt)) { runner.state = 'unload'; runner.wait = 0; }
  } else {
    const tg = runner.target!;
    runner.h = tg.h; runner.t -= dt;
    runner.wait += dt;
    if (runner.t <= 0 && runner.back.items.length && tg.stock.hasRoom()) {
      runner.t = 0.08 / factor; tg.stock.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.8 }); runner.wait = 0;
    }
    if (runner.back.count2 === 0) runner.state = 'toPile';
    // (stage 2: with the tray full and rice waiting on the stack, the rest of the fish goes back on the pile)
    else if (sushi.built && runner.wait > 2 && !tg.stock.hasRoom() && riceWanted(runner)) { runner.bags = -1; runner.state = 'toPile'; }
  }
  runner.g.position.y = sushi.built ? groundY({ point: runner.g.position }) : FY;
  runner.g.rotation.y = runner.h;
  animPerson({ person: runner.g, moving: runner.moving, dt, carrying: runner.back.count2 > 0 });
  runner.back.layout(runner.h);
}
