import { relation, trait, type Entity } from '../vendor/koota/index';
import type { Point } from '../runnerEcs';

export const Crop = trait(() => ({ x: 0, y: 0, z: 0, grow: 0, fixed: false }));
export const ClaimedBy = relation({ exclusive: true });
export const Farm = trait(() => ({ built: false, planted: [] as number[], harvestT: 0 }));
export const Farmer = trait(() => ({
  target: null as Entity | null,
  state: 'seek' as 'seek' | 'go' | 'cut',
  t: 0,
}));
export const RicePorter = trait();
export const PorterTrip = trait(() => ({
  state: 'load' as 'toStack' | 'load' | 'toPot' | 'unload',
  path: [] as Point[],
}));

export function claim(world: World, cell: Entity, farmer: Entity) {
  if (
    !world.has(cell) ||
    !world.has(farmer) ||
    !cell.has(Crop) ||
    !farmer.has(Farmer) ||
    cell.get(Crop)!.grow < 1 ||
    cell.targetFor(ClaimedBy) !== undefined
  )
    return false;
  cell.add(ClaimedBy(farmer));
  return true;
}
export function reap(cell: Entity, space: boolean, by?: Entity) {
  const crop = cell.get(Crop)!;
  if (!space || crop.grow < 1 || cell.targetFor(ClaimedBy) !== by) return false;
  if (by !== undefined) cell.remove(ClaimedBy(by));
  crop.grow = 0;
  return true;
}
export function growCrop(cell: Entity, dt: number, patchRate: number, rate: number) {
  const crop = cell.get(Crop)!;
  if (crop.grow >= 1) return false;
  crop.grow += dt * (crop.fixed ? patchRate : rate);
  return true;
}

interface PorterRoute {
  move(point: Point): boolean;
  face(): void;
  path(outbound: boolean): Point[];
  landed(): number;
  full(): boolean;
  carried(): number;
  pick(): boolean;
  drop(): boolean;
}
export function porterTurn(
  e: Entity,
  timer: { t: number; wait: number },
  dt: number,
  crew: number,
  route: PorterRoute,
) {
  const p = e.get(PorterTrip)!;
  if (p.state === 'toStack' || p.state === 'toPot') {
    if (route.move(p.path[0])) p.path.shift();
    if (!p.path.length) {
      p.state = p.state === 'toStack' ? 'load' : 'unload';
      timer.wait = 0;
    }
    return;
  }
  route.face();
  timer.t -= dt;
  if (p.state === 'load') {
    timer.wait += dt;
    if (timer.t <= 0 && route.pick()) {
      timer.t = 0.08 / crew;
      timer.wait = 0;
    }
    if (route.full() || (route.carried() && timer.wait > 1.2 && !route.landed())) {
      p.state = 'toPot';
      p.path = route.path(true);
    }
  } else {
    if (timer.t <= 0 && route.drop()) timer.t = 0.08 / crew;
    if (!route.carried()) {
      p.state = 'toStack';
      p.path = route.path(false);
    }
  }
}

import { approach, Locomotion, Pose } from './motion';
import { Stack, StockCapacity, room, deposit, cargo } from './inventory';
import type { World } from '../vendor/koota/index';

export const PlotKey = trait({ id: '' });
export function harvest(world: World, cell: Entity, to: Entity, by?: Entity) {
  if (
    !world.has(cell) ||
    !world.has(to) ||
    !to.has(Stack) ||
    !to.has(StockCapacity) ||
    (by !== undefined && (!world.has(by) || !by.has(Farmer))) ||
    !cell.has(Crop) ||
    !room(to) ||
    !reap(cell, true, by)
  )
    return;
  const item = cargo(world, 'rice');
  if (!deposit(world, item, to, 0.3, 0.8)) throw Error('Harvest failed');
  return item;
}
export function farmerTurn(
  world: World,
  actor: Entity,
  dt: number,
  quick: number,
  cells: readonly Entity[],
  store: Entity,
  home: Point,
  arrived?: (cell: Entity, item: Entity) => void,
) {
  if (
    !world.has(actor) ||
    !actor.has(Farmer) ||
    !actor.has(Pose) ||
    !actor.has(Locomotion) ||
    !world.has(store) ||
    !store.has(Stack) ||
    !store.has(StockCapacity) ||
    !Number.isFinite(dt) ||
    dt < 0 ||
    !Number.isFinite(quick) ||
    quick <= 0 ||
    cells.some((c) => !world.has(c) || !c.has(Crop))
  )
    throw Error('Invalid farmer turn');
  const f = actor.get(Farmer)!,
    pose = actor.get(Pose)!,
    motion = actor.get(Locomotion)!;
  motion.speed = 2.6 * Math.min(2, quick);
  const distance = (p: Point) => (p.x - pose.x) ** 2 + (p.z - pose.z) ** 2;
  const free = (cell: Entity) => cell.get(Crop)!.grow >= 1 && cell.targetFor(ClaimedBy) === undefined;
  if (f.state === 'seek') {
    let best: Entity | undefined,
      bd = Infinity;
    for (const e of cells)
      if (free(e)) {
        const d = distance(e.get(Crop)!);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    if (best !== undefined && claim(world, best, actor)) {
      f.target = best;
      f.state = 'go';
    } else approach(pose, motion, home, dt);
    return;
  }
  const target = f.target;
  if (target === null || !world.has(target) || target.targetFor(ClaimedBy) !== actor) {
    f.target = null;
    f.state = 'seek';
    return;
  }
  if (f.state === 'go') {
    const { x, z } = target.get(Crop)!;
    if (approach(pose, motion, { x, z: z + 0.55 }, dt)) {
      f.state = 'cut';
      f.t = 0.5 / quick;
      motion.h = Math.PI;
    }
    return;
  }
  f.t -= dt;
  if (f.t > 0 || !room(store)) return;
  const item = harvest(world, target, store, actor);
  if (item !== undefined) arrived?.(target, item);
  for (const e of cells)
    if (room(store) && free(e) && distance(e.get(Crop)!) <= 1.5 ** 2) {
      const bag = harvest(world, e, store);
      if (bag !== undefined) arrived?.(e, bag);
    }
  f.target = null;
  f.state = 'seek';
}
