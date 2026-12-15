import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { backpack } from './crew';
import { Cargo, Stack, container, equip, deposit, room } from './inventory';
import { Pose, Locomotion, approach } from './motion';
import { Upgrades } from './progress';
import { demand, recordReview } from './traffic';
import { issueBills, type Receipt } from './till';
import { multiplier, PREMIUM, SUSHI_PRICE } from './economy';
import {
  trip,
  returnTrip,
  Waiting,
  Table,
  ClosedSeat,
  dispatchPlate,
  deliverTray,
  nextTable,
  tableStops,
  reassign,
  loadTray,
  boxesNeeded,
  Kitchen,
  Preparation,
  Seat,
  SeatIndex,
  Dining,
  SeatedAt,
  seatDiner,
  serving,
  beginDish,
  finishDish,
  menu,
  sendPlate,
  beltStep,
  takeFromBelt,
  mealTurn,
  Route,
  barSeat,
  street,
  diningRoute,
  slotNear,
  settleOrder,
  plateAt,
} from './service';
import type { Point } from '../runnerEcs';

export const PATIENCE = 40,
  SPAWN_EVERY = 3.5;
export const chefSpots = [
  { x: 0, side: -1 },
  { x: -2.4, side: 1 },
  { x: 2.4, side: 1 },
];
export const tableRows = [
  { side: 1 as const, z: 19.9, xs: [4.5, 5.8, 7.1, 8.4] },
  { side: -1 as const, z: 21, xs: [-4.5, -5.8, -7.1, -8.4] },
];
export const seatDistance = 0.58;
export const passDesk = { x: 5.2, z: 15.95, w: 1.7, d: 0.5, h: 0.9 };
type Stores = Record<'pot' | 'tray' | 'takeout' | 'pass' | 'register', Entity>;
type Place = Point & { via: Point[]; row: number; y: number; h: number; q: number };
interface DiningView {
  spawn(actor: Entity, seat: Entity): void;
  prepare(chef: Entity, parts: Entity[]): void;
  prepared(chef: Entity, item: Entity): void;
  pass(item: Entity): void;
  belt(item: Entity, index: number): void;
  take(actor: Entity, item: Entity): void;
  eat(item: Entity): void;
  pay(actor: Entity, receipt: Receipt, stars: number): void;
  retire(actor: Entity): void;
}
interface GardenView {
  load(waiter: Entity, item: Entity): void;
  serve(diner: Entity, item: Entity): void;
}

/** The ordered seat and staff lists hold simulation identities only. A renderer
 * can lose a rig or skip a frame without withdrawing the actor from service. */
export function createDining(session: Session, stores: Stores, view?: DiningView) {
  const { world: w, layout } = session;
  const kitchen = w.get(Kitchen)!,
    upgrades = w.get(Upgrades)!;
  const chefSlots = chefSpots.map(({ x, side }) => slotNear({ x, z: 9 + side * 1.25 }));
  const random = session.stream('dining');
  const crew = () => multiplier('crew', upgrades.crew);
  const diners: Entity[] = [],
    cooks: Entity[] = [],
    seats: Entity[] = [];
  const move = (e: Entity, to: Point, dt: number) => approach(e.get(Pose)!, e.get(Locomotion)!, to, dt);
  function guard() {
    if (!session.active) throw Error('Session ended');
  }
  function actor(at: Point, speed: number) {
    const e = w.spawn(Pose, Locomotion);
    Object.assign(e.get(Pose)!, at);
    e.get(Locomotion)!.speed = speed;
    return e;
  }
  const locations: Place[] = [];
  const stool = (index: number) => locations[index];
  function addSeat(at: Point & { via: Point[] }, row = -1) {
    const seat = w.spawn(Seat, SeatIndex({ index: seats.length }));
    if (row >= 0) seat.add(Table({ row }));
    const north = row < 0 ? at.z < 9 : at.z < tableRows[row].z;
    locations.push({
      ...at,
      row,
      h: north ? 0 : Math.PI,
      y: row < 0 ? 0.4 : 0.27,
      q: row < 0 ? slotNear({ x: at.x, z: north ? 7.75 : 10.25 }) : -1,
    });
    seats.push(seat);
  }
  function moreSeats() {
    guard();
    if (!kitchen.built || locations.filter((a) => a.row < 0).length !== 10)
      throw Error('Extra seats unavailable');
    for (const x of [-4.2, -3.15, 3.15, 4.2]) for (const side of [1, -1]) addSeat(barSeat(x, side));
  }
  function addChef() {
    guard();
    if (!kitchen.built || cooks.length >= 3) throw Error('Invalid chef');
    cooks.push(w.spawn(Preparation));
  }
  type Stop = { at: Point; d?: Entity };
  const waiters: { e: Entity; row: number; home: Point; path: Stop[] }[] = [];
  function tables(row: number) {
    guard();
    if (!kitchen.built || row !== waiters.length || row > 1) throw Error('Invalid garden row');
    const { side: direction, xs, z } = tableRows[row];
    for (const x of xs)
      for (const s of [-1, 1]) {
        const lane = z + s * 1.15;
        addSeat(
          {
            x,
            z: z + s * seatDistance,
            via: [
              { x: direction * 3.6, z: lane },
              { x, z: lane },
            ],
          },
          row,
        );
      }
    const home = { x: passDesk.x - direction * 0.5, z: passDesk.z + passDesk.d / 2 + 0.55 };
    const e = actor(home, 4.5);
    e.add(Waiting);
    e.get(Locomotion)!.h = Math.PI;
    e.get(Pose)!.y = layout.groundY(home);
    equip(w, e, container(w, 4));
    waiters.push({ e, row, home, path: [] });
  }
  function garden(dt: number, gardenView?: GardenView) {
    if (!waiters.length) return;
    const repair = (store: Entity) => {
      for (const p of store.get(Stack)!.landed) reassign(w, p, diners);
    };
    repair(stores.pass);
    for (const waiter of waiters) {
      const { e, home, row } = waiter,
        state = e.get(Waiting)!,
        tray = backpack(e),
        stack = tray.get(Stack)!;
      repair(tray);
      e.get(Locomotion)!.speed = 4.5 * Math.min(2, crew());
      if (state.state === 'home') {
        if (move(e, home, dt)) {
          e.get(Locomotion)!.h = Math.PI;
          for (const item of loadTray(
            w,
            stores.pass,
            tray,
            row,
            waiters.some((o) => o !== waiter && o.e.get(Waiting)!.state === 'home'),
          ))
            gardenView?.load(e, item);
        }
        if (stack.landed.length || stack.inbound.length) state.waited += dt;
        if (stack.landed.length && !stack.inbound.length && (!room(tray) || state.waited > 0.8)) {
          const stops = tableStops(w, tray);
          if (!stops.length) continue;
          waiter.path = trip(waiter, stops, (d) => stool(seats.indexOf(d.targetFor(SeatedAt)!)));
          state.state = 'out';
          state.waited = 0;
        }
      } else {
        const stop = waiter.path[0];
        const arrived = move(e, stop.at, dt);
        e.get(Pose)!.y = layout.groundY(e.get(Pose)!);
        if (!arrived) continue;
        waiter.path.shift();
        if (stop.d !== undefined) {
          for (const served of deliverTray(w, tray, stop.d)) gardenView?.serve(stop.d, served);
          if (!waiter.path.some((t) => t.d !== undefined)) waiter.path = returnTrip(waiter, stop.at);
        }
        if (!waiter.path.length) state.state = 'home';
      }
    }
  }
  function diner(want?: number, preferred?: number) {
    guard();
    if (!kitchen.built || (want !== undefined && (!Number.isSafeInteger(want) || want < 1)))
      throw Error('Invalid diner');
    const free = seats.filter(
      (s, i) =>
        (preferred === undefined || preferred === i) && !s.has(ClosedSeat) && !w.query(SeatedAt(s)).length,
    );
    if (!free.length) return;
    const target = free[preferred === undefined ? Math.floor(random() * free.length) : 0];
    const e = actor(street, 2.4);
    e.add(Dining, Route);
    if (!seatDiner(w, e, target)) {
      e.destroy();
      return;
    }
    e.get(Dining)!.want = want ?? 1 + Math.floor(random() * 3);
    const seat = stool(seats.indexOf(target));
    e.get(Route)!.path = diningRoute(seat.via, seat, seat.row >= 0);
    e.get(Locomotion)!.h = Math.PI;
    diners.push(e);
    view?.spawn(e, target);
    return e;
  }

  function open() {
    guard();
    if (seats.length) return;
    kitchen.built = true;
    kitchen.belt = Array(serving.slots).fill(null);
    for (const x of [-2.1, -1.05, 0, 1.05, 2.1]) for (const side of [1, -1]) addSeat(barSeat(x, side));
    addChef();
  }
  function restaurant(dt: number) {
    if (!kitchen.built) return;

    kitchen.spawnT -= dt;
    if (kitchen.spawnT <= 0) {
      kitchen.spawnT =
        (SPAWN_EVERY * (0.7 + random() * 0.6)) / demand(w) / multiplier('promo', upgrades.promo);
      diner();
    }
    const position = (e: Entity) => seats.indexOf(e.targetFor(SeatedAt)!);
    beltStep(w, dt, () => {
      for (const e of diners) {
        if (e.get(Dining)!.state !== 'wait') continue;
        const { q, row } = stool(position(e));
        if (row >= 0) continue;
        const plate = takeFromBelt(w, e, q);
        if (plate !== undefined) view?.take(e, plate);
      }
    });
    for (const [i, chef] of cooks.entries()) {
      const prep = chef.get(Preparation)!;
      if (prep.state === 'idle') {
        if (beginDish(w, chef, stores.tray, stores.pot, crew())) view?.prepare(chef, prep.ingredients);
      } else if (prep.state === 'slice') {
        const wanted = boxesNeeded(stores.takeout);
        const boost = multiplier('specials', upgrades.specials) * (kitchen.premium ? PREMIUM : 1);
        const product = finishDish(w, chef, dt, () =>
          menu(w, wanted, Math.round(SUSHI_PRICE.plate * boost), Math.round(SUSHI_PRICE.box * boost)),
        );

        if (product === undefined) continue;
        const boxed = product.get(Cargo)!.kind === 'box';
        if (boxed) deposit(w, product, stores.takeout, 1, 2.6);
        view?.prepared(chef, product);
        if (!boxed) sendToTable(chef, true);
      } else if (prep.state === 'ready' && !sendToTable(chef, false)) {
        const q = chefSlots[i];
        const plate = sendPlate(w, chef, q);
        if (plate !== undefined) view?.belt(plate, plateAt(w, q));
      }
    }
    function sendToTable(chef: Entity, shared: boolean) {
      const diner = nextTable(w, stores.pass, diners, shared);
      if (diner === undefined) return false;
      const item = dispatchPlate(w, chef, diner, stores.pass);
      if (item === undefined) return false;
      view?.pass(item);
      return true;
    }
    for (const e of diners.slice()) {
      const d = e.get(Dining)!;
      const path = e.get(Route)!.path;
      if (d.state === 'walk' || d.state === 'leave') {
        if (path.length && move(e, path[0], dt)) path.shift();
        const pos = e.get(Pose)!;
        pos.y = layout.inHall(pos) ? 0.15 : 0;
        if (!path.length) {
          if (d.state === 'walk') {
            const { x, y, z, h } = stool(position(e));
            Object.assign(pos, { x, y, z });
            Object.assign(e.get(Locomotion)!, { h, moving: false });
            d.state = 'wait';
          } else {
            diners.splice(diners.indexOf(e), 1);
            view?.retire(e);
            e.destroy();
          }
        }
        continue;
      }
      const stars = mealTurn(w, e, dt, PATIENCE, view ? (item) => view.take(e, item) : undefined, view?.eat);
      if (stars === undefined) continue;
      const seat = stool(position(e));
      e.get(Route)!.path = diningRoute(seat.via, seat, seat.row >= 0, true);
      const receipt = issueBills(w, stores.register, settleOrder(e), true);
      recordReview(w, stars);
      for (const empty of d.empties) empty.destroy();
      d.empties.length = 0;
      view?.pay(e, receipt, stars);
    }
  }

  return { open, moreSeats, addChef, tables, diner, restaurant, garden, seats, stool, cooks, waiters };
}
