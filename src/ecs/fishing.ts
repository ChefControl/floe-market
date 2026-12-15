import { trait, type Entity, type World } from '../vendor/koota/index';
import { Pose } from './motion';
import { Chopping, Swimmer } from './service';
import { occupancy, StockCapacity, cargo } from './inventory';
import type { Layout } from './layout';
import type { Point } from '../runnerEcs';

export const REACH = 0.22,
  FLIGHT = 0.6;
export const Fishing = trait(() => ({ school: [] as Entity[], hooks: [] as Entity[] }));
export const Catch = trait(() => ({ t: 0, reach: REACH }));
export const FISH_BOX = { x0: -15, x1: 6, z0: -16, z1: -7.6 };
const SWIM_Y = 0.04,
  SWIM_BOB = 0.03,
  DIP_Y = -0.16,
  DIP_NEAR = 1.0;
function underDeck(p: Point, pier: Layout['PIER']) {
  const near = (x0: number, x1: number, z0: number, z1: number) =>
    p.x > x0 - DIP_NEAR && p.x < x1 + DIP_NEAR && p.z > z0 - DIP_NEAR && p.z < z1 + DIP_NEAR;
  const { x0, x1, edge, arm } = pier;
  return near(x0, x1, arm.z0, edge) || near(arm.x0, x1, arm.z0, arm.z1);
}
export function placeFish(
  e: Entity,
  pier: Layout['PIER'],
  rand: (a: number, b: number) => number,
  far = false,
) {
  const p = e.get(Pose)!,
    f = e.get(Swimmer)!;
  p.x = rand(FISH_BOX.x0, FISH_BOX.x1);
  p.y = SWIM_Y;
  p.z = far ? rand(-16, -12) : rand(FISH_BOX.z0, FISH_BOX.z1);
  f.dive = underDeck(p, pier) ? 1 : 0;
  f.h = rand(0, Math.PI * 2);
  f.state = 'swim';
}
export function swim(e: Entity, pier: Layout['PIER'], dt: number, time: number) {
  const p = e.get(Pose)!,
    f = e.get(Swimmer)!,
    b = FISH_BOX;
  f.h += Math.sin(time * 0.7 + f.sp * 10) * dt * 0.9;
  if (p.x < b.x0 || p.x > b.x1 || p.z < b.z0 || p.z > b.z1) {
    const cx = (b.x0 + b.x1) / 2,
      cz = (b.z0 + b.z1) / 2;
    f.h += Math.sin(Math.atan2(cz - p.z, cx - p.x) - f.h) * dt * 3;
  }
  p.x += Math.cos(f.h) * f.sp * dt;
  p.z += Math.sin(f.h) * f.sp * dt;
  f.dive += ((underDeck(p, pier) ? 1 : 0) - f.dive) * Math.min(1, dt * 5);
  p.y = SWIM_Y + (DIP_Y - SWIM_Y) * f.dive + Math.sin(time * 3 + f.sp * 7) * SWIM_BOB;
}
export function nearest(world: World, p: Point) {
  let chosen: Entity | undefined,
    d = Infinity;
  for (const e of world.get(Fishing)!.school) {
    if (!world.has(e) || e.get(Swimmer)!.state !== 'swim') continue;
    const q = e.get(Pose)!,
      dd = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
    if (dd < d) {
      d = dd;
      chosen = e;
    }
  }
  return d <= 121 ? chosen : undefined;
}
export function canCatch(world: World, pile: Entity) {
  return occupancy(pile) + 3 * (1 + world.get(Chopping)!.incoming) <= pile.get(StockCapacity)!.limit;
}
export function hook(world: World, pile: Entity, p: Point, net = false) {
  if (!world.has(pile) || !pile.has(StockCapacity) || !canCatch(world, pile)) return;
  const e = nearest(world, p);
  if (e === undefined) return;
  e.get(Swimmer)!.state = 'hooked';
  e.add(Catch);
  e.get(Catch)!.reach = net ? 0 : REACH;
  world.get(Fishing)!.hooks.push(e);
  world.get(Chopping)!.incoming++;
  return e;
}
export function reel(world: World, e: Entity, dt: number) {
  if (
    !world.has(e) ||
    !e.has(Catch) ||
    !world.get(Fishing)!.hooks.includes(e) ||
    !Number.isFinite(dt) ||
    dt < 0
  )
    throw Error('Invalid hook');
  const c = e.get(Catch)!;
  c.t += dt;
  const fraction = Math.min(1, (c.t - c.reach) / FLIGHT);
  if (fraction >= 1) {
    world.get(Chopping)!.queue.push(e);
    const active = world.get(Fishing)!.hooks;
    active.splice(active.indexOf(e), 1);
    e.remove(Catch);
  }
  return { elapsed: c.t, fraction };
}

export function cutFish(world: World, dt: number, training: number) {
  const c = world.get(Chopping)!;
  const started = c.cur === null && c.queue.length > 0;
  if (started) {
    c.cur = c.queue.shift()!;
    c.t = 0;
    c.cuts = 0;
  }
  if (c.cur === null) return;
  const fish = c.cur;
  c.t += dt;
  const each = 0.42 / training / 3;
  const index = Math.min(2, Math.floor(c.t / each)),
    k = Math.min(1, (c.t - index * each) / each);
  let item: Entity | undefined;
  if (c.cuts <= index && k >= 0.5) {
    c.cuts++;
    item = cargo(world, 'fish');
  }
  const finished = c.cuts === 3 && c.t >= each * 3;
  if (finished) {
    c.incoming--;
    fish.get(Swimmer)!.state = 'gone';
    c.cur = null;
  }
  return { fish, started, index, k, item, finished };
}

export type GearKind = 'turret' | 'net';
export const Gear = trait(() => ({ kind: 'turret' as GearKind, t: 1, x: -6.9, z: -5.9 }));
export function gear(w: World, kind: GearKind) {
  if (w.query(Gear).some((e) => e.get(Gear)!.kind === kind)) throw Error('Already installed');
  const e = w.spawn(Gear);
  if (kind === 'net') Object.assign(e.get(Gear)!, { kind, t: 0.5, x: -1.2, z: -10.8 });
  return e;
}
export function gearTurn(w: World, e: Entity, dt: number, training: number, cast: (at: Point) => boolean) {
  if (!w.has(e) || !e.has(Gear)) throw Error('Invalid equipment');
  const data = e.get(Gear)!;
  data.t -= dt;
  if (data.t > 0) return false;
  const caught = cast(data);
  data.t = (data.kind === 'net' ? (caught ? 0.75 : 0.4) : caught ? 2 : 0.5) / training;
  return caught;
}

import type { Session } from './session';
import { acceptCommitted } from './inventory';
import { Upgrades } from './progress';

export interface FishingView {
  swim?(entity: Entity, time: number): void;
  reset?(entity: Entity): void;
  hook?(entity: Entity, dt: number, elapsed: number, fraction: number): void;
  landed?(dt: number): void;
  cut?(result: ReturnType<typeof cutFish>): void;
}

/** The school, hook list and chop queue are ordered by the world, independently of model bindings. */
export function fishery(session: Session, pile: Entity, view: FishingView = {}) {
  const { world, layout } = session,
    state = world.get(Fishing)!;
  const draw = session.stream('fish');
  const range = (a: number, b: number) => a + (b - a) * draw();
  for (let i = 0; i < 16; i++) {
    const entity = world.spawn(Swimmer, Pose);
    entity.get(Swimmer)!.sp = range(0.7, 1.3);
    state.school.push(entity);
    placeFish(entity, layout.PIER, range);
  }
  function fish(dt: number, time: number) {
    for (const e of state.school) {
      const f = e.get(Swimmer)!;
      if (f.state === 'swim') {
        swim(e, layout.PIER, dt, time);
        view.swim?.(e, time);
      } else if (f.state === 'gone' && (f.re -= dt) <= 0) {
        placeFish(e, layout.PIER, range, true);
        view.reset?.(e);
      }
    }
  }
  function hooks(dt: number) {
    for (let i = state.hooks.length - 1; i >= 0; i--) {
      const e = state.hooks[i];
      const { elapsed, fraction } = reel(world, e, dt);
      view.hook?.(e, dt, elapsed, fraction);
    }
    view.landed?.(dt);
  }
  function chopper(dt: number) {
    const cut = cutFish(world, dt, 1.15 ** world.get(Upgrades)!.training);
    if (cut?.item !== undefined) acceptCommitted(world, cut.item, pile, 0.32, 1.1, 'fish');
    if (cut?.finished) cut.fish.get(Swimmer)!.re = range(1, 3);
    view.cut?.(cut);
  }
  return { fish, hooks, chopper, school: state.school };
}
