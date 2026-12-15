import { DeliveringTo } from '../ecs/inventory';
import { type Entity, type World as Simulation } from '../vendor/koota/index';
import { startSession } from '../ecs/session';
import { Appearance, RunnerTrip, TransferTimer, RiceCommitment, spawnRunner } from '../ecs/crew';
// Hired runners in the fish market and Floe Sushi. IDs are stable for one game, in hire order.
const slots = [0, 1, 2] as const;
export type Id = typeof slots[number];
export type Point = { x: number; z: number };
export type Destination = 'counter' | 'sled' | 'tray';
export type Stock = Destination | 'pile' | 'stack' | 'pot' | Id; // A runner's ID names its backpack.
export type Counts = { cap: number; n: number; incoming: number };
export type State = 'toPile' | 'load' | 'toTarget' | 'unload' | 'toStack' | 'loadRice' | 'toRice' | 'unloadRice';

/** Live reads for the game. Only the crew updates trip, timing and commitment data. */
export interface View {
  readonly i: Id;
  readonly entity: Entity;
  readonly visual: string;
  readonly state: State;
  readonly t: number;
  readonly wait: number;
  readonly bags: number;
  readonly path: Point[];
  readonly target: Destination | null;
}

/** The game owns positions, inventory and flights. A transfer takes one landed item and
 *  immediately counts it toward the destination's capacity. The flight lands later. */
export interface World {
  restaurant(): boolean;
  farmer(): boolean;
  boost(kind: 'crew' | 'training'): number;
  enabled(key: 'counter' | 'sled'): boolean;
  stock(key: Stock): Counts;
  station?(key: Destination | 'pot'): Entity;
  point(id: Id, at: Destination | 'pile'): Point;
  route(id: Id, leg: 'toStack' | 'toRice'): Point[];
  bound(id: Id): boolean;
  setSpeed(id: Id, speed: number): void;
  face(id: Id, heading: number): void;
  move(id: Id, point: Point, dt: number): boolean;
  transfer(from: Stock, to: Stock | 'discard'): void;
  finish(id: Id, dt: number): void;
}

const room = (stock: Counts) => stock.cap - stock.n;
const landed = (stock: Counts) => stock.n - stock.incoming;

export function createCrew(world: World, simulation?: Simulation) {
  const owned = simulation ? undefined : startSession();
  const ecs = simulation ?? owned!.world;
  const hires: Entity[] = [];
  const tripOf = (i: Id) => hires[i].get(RunnerTrip)!;
  const timerOf = (i: Id) => hires[i].get(TransferTimer)!;
  const planOf = (i: Id) => hires[i].get(RiceCommitment)!;

  // The numeric replay adapter has no physical stations. Keep its endpoints local.
  const endpoints = new Map<Destination | 'pot', Entity>();
  function redirect(i: Id, key: Destination | 'pot') {
    let target = endpoints.get(key);
    if (target === undefined) {
      target = world.station?.(key) ?? ecs.spawn();
      endpoints.set(key, target);
    }
    hires[i].add(DeliveringTo(target));
  }
  function delivery(i: Id) {
    const target = hires[i].targetFor(DeliveringTo);
    if (target !== undefined) for (const [key, station] of endpoints) if (station === target) return key;
    return null;
  }

  // Old observers show the last fish destination even during a rice run.
  function targetOf(i: Id): Destination | null {
    const current = delivery(i);
    return current === 'pot' ? (tripOf(i).hadFishTarget ? 'tray' : null) : current;
  }
  function endRice(i: Id) {
    if (tripOf(i).hadFishTarget) redirect(i, 'tray');
    else hires[i].remove(DeliveringTo('*'));
  }

  function hire(): View {
    const i = slots[hires.length];
    if (i === undefined) throw new RangeError('All three runners are already hired');
    const entity = spawnRunner(ecs, i);
    hires.push(entity);
    const trip = tripOf(i), timer = timerOf(i), commitment = planOf(i);
    return {
      i, entity,
      get visual() { return entity.get(Appearance)!.key; },
      get state() { return trip.state; },
      get target() { return targetOf(i); },
      get path() { return trip.path; },
      get t() { return timer.t; },
      get wait() { return timer.wait; },
      get bags() { return commitment.bags; },
    };
  }

  function fishRoom(me: Id) {
    let left = room(world.stock('tray'));
    for (const i of slots) {
      if (i >= hires.length) break;
      const state = tripOf(i).state;
      if (i !== me && (state === 'toTarget' || state === 'unload')) left -= world.stock(i).n;
    }
    return left;
  }

  /** Prefer rice when the pot is proportionally emptier, or a full load of fish won't fit. */
  function riceLoad(me: Id) {
    if (!world.restaurant() || !world.farmer() || landed(world.stock('stack')) < 4) return 0;
    const pot = world.stock('pot');
    let left = room(pot);
    for (const i of slots) {
      if (i >= hires.length) break;
      const { bags } = planOf(i);
      if (bags <= 0) continue;
      // A partial load releases its unused places once the runner leaves the stack.
      const state = tripOf(i).state;
      left -= state === 'toRice' || state === 'unloadRice' ? world.stock(i).n : bags;
    }
    if (left < 4) return 0;
    const fish = fishRoom(me), cap = world.stock(me).cap;
    return fish < cap || left / pot.cap > fish / world.stock('tray').cap ? Math.min(cap, left) : 0;
  }

  function destination(): Destination {
    if (world.restaurant()) return 'tray';
    // The walk-up counter wins ties and is the fallback when both are closed.
    if (world.enabled('sled') && (!world.enabled('counter') || world.stock('sled').n < world.stock('counter').n)) return 'sled';
    return 'counter';
  }

  function walkForRice(i: Id, leg: 'toStack' | 'toRice') {
    if (leg === 'toRice') redirect(i, 'pot');
    tripOf(i).path = world.route(i, leg);
    tripOf(i).state = leg;
  }

  function walk(i: Id, dt: number) {
    const trip = tripOf(i);
    if (trip.state === 'toStack' || trip.state === 'toRice') {
      if (world.move(i, trip.path[0], dt)) trip.path.shift();
      if (trip.path.length) return;
      trip.state = trip.state === 'toStack' ? 'loadRice' : 'unloadRice';
    } else {
      const pile = trip.state === 'toPile';
      if (!world.move(i, world.point(i, pile ? 'pile' : targetOf(i)!), dt)) return;
      trip.state = pile ? 'load' : 'unload';
    }
    timerOf(i).wait = 0;
  }

  function load(i: Id, dt: number, delay: number) {
    const trip = tripOf(i), timer = timerOf(i), commitment = planOf(i);
    const rice = trip.state === 'loadRice', source = rice ? 'stack' : 'pile';
    const back = world.stock(i);
    if (!rice && commitment.bags === 0 && !back.n) {
      commitment.bags = riceLoad(i);
      if (commitment.bags) { walkForRice(i, 'toStack'); return; }
    }

    world.face(i, rice ? 0 : Math.PI);
    timer.t -= dt;
    // A blocked delivery goes back to its source. Only a full source sends the item to the bin.
    if (commitment.bags < 0) {
      if (rice) timer.wait += dt;
      if (timer.t <= 0 && landed(back)) {
        timer.t = delay;
        world.transfer(i, room(world.stock(source)) > 0 ? source : 'discard');
      }
      if (!world.stock(i).n) {
        commitment.bags = 0;
        if (rice) trip.state = 'toPile';
      }
      return;
    }

    timer.wait += dt;
    const space = rice ? commitment.bags : world.restaurant() ? fishRoom(i) : Infinity;
    const want = space > back.n && (rice || back.n > 0 || space >= 4);
    if (timer.t <= 0 && want && room(back) > 0 && landed(world.stock(source))) {
      timer.t = delay;
      world.transfer(source, i);
      timer.wait = 0;
    }
    const count = world.stock(i).n;
    const stalled = timer.wait > 1.2 && (!landed(world.stock(source)) || (!rice && !want));
    if (rice) {
      if (count >= commitment.bags || stalled) {
        if (count) walkForRice(i, 'toRice');
        else { commitment.bags = 0; trip.state = 'toPile'; }
      }
    } else if (count >= back.cap || (count > 0 && stalled)) {
      trip.hadFishTarget = true;
      redirect(i, destination());
      trip.state = 'toTarget';
    }
  }

  function unload(i: Id, dt: number, delay: number) {
    const trip = tripOf(i), timer = timerOf(i);
    const rice = trip.state === 'unloadRice', target = delivery(i)!;
    world.face(i, target === 'sled' ? Math.PI / 2 : 0);
    timer.t -= dt;
    timer.wait += dt;
    if (timer.t <= 0 && landed(world.stock(i)) && room(world.stock(target)) > 0) {
      timer.t = delay;
      world.transfer(i, target);
      timer.wait = 0;
    }
    if (!world.stock(i).n) {
      if (rice) { planOf(i).bags = 0; endRice(i); }
      trip.state = 'toPile';
    } else if (rice && timer.wait > 3) {
      planOf(i).bags = -1;
      endRice(i);
      walkForRice(i, 'toStack');
    } else if (!rice && timer.wait > 2 && room(world.stock(target)) <= 0 && riceLoad(i)) {
      planOf(i).bags = -1;
      trip.state = 'toPile';
    }
  }

  function step(dt: number) {
    if (owned && !owned.active) throw Error('Session ended');
    for (const i of slots) if (i < hires.length && (!ecs.has(hires[i]) || !world.bound(i))) throw new Error('Missing runner binding ' + i);
    // Complete each turn before the next runner reads stock and reservations.
    for (const i of slots) {
      if (i >= hires.length) break;
      const trip = tripOf(i), restaurant = world.restaurant();
      const pace = Math.min(2, world.boost(restaurant ? 'crew' : 'training'));
      world.setSpeed(i, 3.3 * pace);
      if (restaurant && targetOf(i) && targetOf(i) !== 'tray') {
        redirect(i, 'tray');
        if (trip.state === 'unload') trip.state = 'toTarget';
      }
      switch (trip.state) {
        case 'load': case 'loadRice': load(i, dt, 0.08 / pace); break;
        case 'unload': case 'unloadRice': unload(i, dt, 0.08 / pace); break;
        default: walk(i, dt);
      }
      world.finish(i, dt);
    }
  }

  return { hire, step, world: ecs, dispose: () => owned?.stop() };
}
