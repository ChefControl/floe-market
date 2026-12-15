import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import type { Stores } from './production';
import type { Point } from '../runnerEcs';
import { Stage, Upgrades, collectBill } from './progress';
import { Control, Pose, Locomotion } from './motion';
import { backpack } from './crew';
import { windows } from './traffic';
import { CounterState, Kitchen } from './service';
import { discardAfterFlight, deposit, select, room, withdraw } from './inventory';
import { hook } from './fishing';
import { ClaimedBy, Crop, Farm, harvest } from './farm';
import { multiplier } from './economy';

const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
export const surfaceBins = [
  { x: 2.65, z: -5.95, stage: 1 },
  { x: -11.7, z: -2.6, stage: 2 },
  { x: -12.65, z: 4.7, stage: 2 },
] as const;
export const binReach = 1.1;
export function binPoints(layout: Session['layout']) {
  return layout.level.down
    ? [
        { x: layout.KITCHEN.x0 + 0.5, z: layout.KITCHEN.z1 - 0.5, stage: 3 },
        { x: layout.PREP.x1 - 0.55, z: layout.PREP.z1 - 0.55, stage: 3 },
      ]
    : surfaceBins;
}

export function toss(session: Session, player: Entity, show?: (e: Entity) => void) {
  if (!session.active) throw Error('Session ended');
  const { world: w, layout } = session;
  const controls = player.get(Control)!;
  const p = player.get(Pose)!;
  const stage = w.get(Stage)!.n;
  if (controls.held || !binPoints(layout).some((b) => stage >= b.stage && distance(p, b) < binReach ** 2))
    return 0;
  const pack = backpack(player);
  let n = 0;
  for (let e = select(pack); e !== undefined; e = select(pack)) {
    discardAfterFlight(w, e, pack, 0.28 + n++ * 0.015, 0.5);
    show?.(e);
  }
  if (n) controls.tossed = true;
  return n;
}

interface StationView {
  caught(item: Entity): void;
  harvested(plot: Entity, item: Entity): void;
  moved(item: Entity, to: Entity): void;
  collected(bill: Entity): void;
}

/** The browser draws the accepted transfers. It never chooses a fish, a plot or a bill. */
export function playerStations(
  session: Session,
  player: Entity,
  stores: Omit<Stores, 'pass' | 'takeout'>,
  view?: StationView,
) {
  const { world: w, layout } = session;
  const pack = backpack(player),
    controls = player.get(Control)!,
    p = player.get(Pose)!;
  const farm = w.get(Farm)!,
    kitchen = w.get(Kitchen)!;
  function transfer(from: Entity, to: Entity, seconds: number, arc: number, kind?: string) {
    const e = select(from, kind);
    if (e === undefined || !deposit(w, e, to, seconds, arc, from)) return false;
    view?.moved(e, to);
    return true;
  }
  return function playerTurn(dt: number) {
    if (layout.level.down) return;
    const plots = farm.built ? w.query(Crop) : [];
    const ripeInReach = plots.some(
      (e) =>
        e.targetFor(ClaimedBy) === undefined &&
        e.get(Crop)!.grow >= 1 &&
        distance(p, e.get(Crop)!) <= 0.9 ** 2,
    );
    controls.tCatch -= dt;
    if (distance(p, { x: -4.5, z: -5.2 }) < 1.05 ** 2 && controls.tCatch <= 0) {
      const e = hook(w, stores.pile, p);
      if (e !== undefined) {
        controls.tCatch = 0.7 / multiplier('training', w.get(Upgrades)!.training);
        const q = e.get(Pose)!;
        player.get(Locomotion)!.h = Math.atan2(q.x - p.x, q.z - p.z);
        view?.caught(e);
      }
    }

    // Don't take the next slice straight back after emptying a load in the bin.
    const nearPile = distance(p, { x: 2.1, z: -5 }) < 1.45 ** 2;
    const nearStack = farm.built && distance(p, { x: -11.7, z: -0.6 }) < 0.9 ** 2;
    if (!nearPile && !nearStack && !ripeInReach) controls.tossed = false;
    controls.tPick -= dt;
    if (!controls.tossed && (nearPile || nearStack)) {
      const source = nearPile ? stores.pile : stores.stack;
      while (controls.tPick <= 0 && transfer(source, pack, 0.22, 0.7)) controls.tPick += 0.06;
    }
    controls.tPick = Math.max(0, controls.tPick);
    // A pack full of uncookable fish must not prevent harvesting rice.
    if (ripeInReach && !room(stores.tray)) {
      const extra = select(pack, 'fish');
      if (extra !== undefined) {
        if (room(stores.pile)) transfer(pack, stores.pile, 0.6, 3, 'fish');
        else if (withdraw(pack, extra)) extra.destroy();
      }
    }
    farm.harvestT = Math.max(0, farm.harvestT - dt);
    if (!controls.tossed && farm.harvestT === 0 && ripeInReach) {
      for (const plot of plots) {
        if (distance(p, plot.get(Crop)!) > 0.9 ** 2) continue;
        const item = harvest(w, plot, pack);
        if (item === undefined) continue;
        farm.harvestT = 0.12;
        view?.harvested(plot, item);
        break;
      }
    }
    controls.tDrop -= dt;
    const drops = kitchen.built
      ? ([
          [stores.tray, 2.6, 1.05, 1, 'fish'],
          [stores.pot, -2.6, 1.05, 1, 'rice'],
        ] as const)
      : ([
          [stores.counter, 3, 6.65, 1, 'fish'],
          [stores.sled, 6.55, -1, 1, 'fish'],
        ] as const);
    for (const [to, x, z, r, kind] of drops) {
      if (to.get(CounterState)?.enabled === false || distance(p, { x, z }) >= r * r) continue;
      while (controls.tDrop <= 0 && transfer(pack, to, 0.25, 0.8, kind)) controls.tDrop += 0.06;
    }
    controls.tDrop = Math.max(0, controls.tDrop);
    function collect(store: Entity, x: number, z: number) {
      if (distance(p, { x, z }) >= 1.5 ** 2) return;
      controls.tCash -= dt;
      while (controls.tCash <= 0) {
        const item = select(store, 'bill');
        if (item === undefined) break;
        collectBill(w, item, store);
        view?.collected(item);
        controls.tCash += 0.025;
      }
      controls.tCash = Math.max(0, controls.tCash);
    }
    for (const { cash, x, z } of Object.values(windows)) collect(stores[cash], x, z);
    if (kitchen.built) collect(stores.register, 5, 13.7);
  };
}
