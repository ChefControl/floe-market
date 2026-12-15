import { frontRules } from './front';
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
} from './service';
import { ClaimedBy } from './farm';
import { trait, type Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { type Start } from './market';
import capacities from './stations.json' with { type: 'json' };
import { gear, gearTurn, Gear, type GearKind, Fishing, placeFish, swim, hook, reel, cutFish } from './fishing';
import {
  ahead,
  queueTurn,
  boxesNeeded,
  Swimmer,
  Order,
  CounterState,
  Lineup,
  tickLine,
  Kitchen,
  Preparation,
  Seat,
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
  starsFor,
  settleOrder,
} from './service';
import {
  discardAfterFlight,
  Cargo,
  Stack,
  deposit,
  cargo,
  equip,
  container,
  select,
  room,
  withdraw,
  acceptCommitted,
  contents,
} from './inventory';
import { backpack } from './crew';
import { Control, Pose, Locomotion, approach } from './motion';
import { Crop, Farm, PlotKey, Farmer, harvest, farmerTurn, growCrop } from './farm';
import { collectBill, Stage, Upgrades, Calm, Reviews } from './progress';
import type { Point } from '../runnerEcs';
export const Station = trait({ key: '' });
export type Stores = Record<keyof typeof capacities, Entity>;
const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
type WindowId = 'counter' | 'sled' | 'takeout';
const windows = [
  ['counter', 'walkCash', 4, 40, 6, 2.4, 1, 3, 5.3, 6.55],
  ['sled', 'sledCash', 6, 55, 3, 7, 4, 8, 6.55, 1.25],
  ['takeout', 'boxCash', 350, 55, 3, 7, 3, 6, 8.9, 3.25],
] as const;
export function production(session: Session, player: Entity, stores: Stores, options: Start) {
  const { world: w, layout } = session;
  const stage = w.get(Stage)!,
    upgrades = w.get(Upgrades)!,
    kitchen = w.get(Kitchen)!;
  const school = w.get(Fishing)!,
    farm = w.get(Farm)!;
  const rand = (lo: number, hi: number) => lo + (hi - lo) * session.random();
  const pack = backpack(player),
    p = player.get(Pose)!,
    controls = player.get(Control)!;
  const crew = () => 1.15 ** upgrades.crew;
  const training = () => 1.15 ** upgrades.training;
  const move = (e: Entity, to: Point, dt: number) => approach(e.get(Pose)!, e.get(Locomotion)!, to, dt);
  const diners: Entity[] = [],
    cooks: Entity[] = [],
    seats: Entity[] = [],
    plots: Entity[] = [];
  const departures: Entity[] = [];
  const counters = (key: WindowId) => stores[key].get(CounterState)!;
  const queue = (key: WindowId) => stores[key].get(Lineup)!.customers;
  const guard = () => {
    if (!session.active) throw Error('Session ended');
  };
  const front = frontRules(w);
  const review = (n: number) => {
    if (w.get(Stage)!.n === 3) return;
    const reviews = w.get(Reviews)!;
    reviews.push(n);
    if (reviews.length > 20) reviews.shift();
  };
  function demand() {
    const rs = w.get(Reviews)!;
    return 0.6 + 0.2 * (Math.round((rs.reduce((s, r) => s + r, 0) + (20 - rs.length) * 3) / 2) / 10 - 1);
  }

  function actor(at: Point, speed: number) {
    const e = w.spawn(Pose, Locomotion);
    Object.assign(e.get(Pose)!, at);
    e.get(Locomotion)!.speed = speed;
    return e;
  }
  for (const [key, , price] of windows) {
    const store = stores[key];
    store.add(CounterState, Lineup);
    Object.assign(counters(key), {
      price,
      enabled: key === 'counter' || (key === 'sled' && options.sled === true),
    });
  }
  if (options.arrivalDelay !== undefined) counters('counter').spawnT = options.arrivalDelay;
  for (let i = 0; i < 16; i++) {
    const e = w.spawn(Swimmer, Pose);
    e.get(Swimmer)!.sp = rand(0.7, 1.3);
    school.school.push(e);
    placeFish(e, layout.PIER, rand);
  }
  function transfer(from: Entity, to: Entity, seconds: number, arc: number, kind?: string) {
    const e = select(from, kind);
    return e !== undefined && deposit(w, e, to, seconds, arc, from);
  }
  function bills(values: number[], to: Entity, restaurant: boolean) {
    if (restaurant || to === stores.boxCash) values = front.toTill(values);
    values.forEach((value, i) => {
      const base = restaurant ? 0.6 : 0.35,
        dur = base + i * (restaurant ? 0.05 : 0.04),
        arc = restaurant ? 1.6 : 1;
      if (room(to)) deposit(w, cargo(w, 'bill', value), to, dur, arc);
      else {
        const top = select(to, 'bill');
        if (top === undefined) acceptCommitted(w, cargo(w, 'bill', value), to, base, arc, 'bill');
        else top.get(Cargo)!.value! += value;
      }
    });
  }
  function order(key: WindowId, want: number) {
    guard();
    if (!counters(key).enabled || !Number.isSafeInteger(want) || want < 1 || want > 12)
      throw Error('Invalid order');
    const e = actor(
      key === 'counter' ? { x: 6.5, z: 18 } : { x: key === 'sled' ? 9.1 : 13.55, z: key === 'sled' ? 32 : -48 },
      key === 'counter' ? 2.4 : 5,
    );
    e.add(Order);
    e.get(Order)!.want = want;
    equip(w, e, container(w, 12));
    queue(key).push(e);
    return e;
  }
  function pay(key: WindowId, a: Entity) {
    const cash = windows.find((row) => row[0] === key)![1];
    bills(
      contents(backpack(a)).map((g) => g.value ?? counters(key).price),
      stores[cash],
      false,
    );
    a.add(Route);
    a.get(Route)!.path =
      key === 'counter'
        ? [
            { x: 2.2, z: 10.8 },
            { x: -3, z: 19 },
          ]
        : key === 'sled'
          ? [{ x: 9.1, z: -40 }]
          : [{ x: 13.55, z: 48 }];
    departures.push(a);
  }
  function windowTurn(dt: number) {
    const calm = w.get(Calm)!.on;
    for (const [key, , , patience, max, rate, low, high] of windows) {
      const c = counters(key);
      if (!c.enabled) continue;
      if (!calm) c.spawnT -= dt;
      const level = key === 'takeout' ? upgrades.promo : upgrades.marketing;
      if (c.spawnT <= 0 && queue(key).length < max + Math.floor(level * (key === 'counter' ? 1 : 0.5))) {
        c.spawnT = (rate * rand(0.7, 1.3)) / demand() / 1.2 ** level;
        order(key, Math.floor(rand(low, high + 1)));
      }
      queueTurn(w, stores[key], dt, calm, (e, i) => {
        const target =
          key === 'counter'
            ? i <= 5
              ? { x: 3 + i * 0.95, z: 9.3 }
              : { x: 7.75, z: 9.3 + (i - 5) * 0.95 }
            : { x: key === 'sled' ? 9.1 : 13.55, z: key === 'sled' ? -0.6 + i * 2.5 : 2.85 - i * 2.5 };
        if (key !== 'counter') {
          const o = e.get(Order)!,
            at = e.get(Pose)!;
          const blocked = !layout.level.down && ahead(at, target, p, 4.2);
          o.stopped =
            blocked ||
            queue(key).some(
              (other) => other !== e && other.get(Order)!.stopped && ahead(at, target, other.get(Pose)!, 2.8),
            );
          o.held = blocked ? o.held + dt : 0;
          // Time for the driver to step down, approach the player from the near door and reach out.
          const sideDistance = Math.abs(p.x - at.x) - 0.85;
          const gap = Math.hypot(sideDistance, Math.abs(p.z - at.z) - 0.1);
          const delay = 8 + 0.3 + Math.max(0, gap - 0.55) / 3 + 0.2;
          if (o.held >= delay && !controls.booped) {
            const road = key === 'sled' ? 9.75 : 14.2;
            const side = Math.sign(p.x - road) || Math.sign(p.x - at.x) || -1;
            controls.booped = { x0: p.x, z0: p.z, x1: road + side * 1.8, z1: p.z, t: 0 };
            o.held = 0;
          }
          if (o.stopped) return false;
        }
        return move(e, target, dt);
      });
      tickLine(
        w,
        stores[key],
        dt,
        patience,
        () => {},
        (e, left, expired) => {
          pay(key, e);
          review(expired ? 1 : starsFor(left));
        },
      );
    }
    for (let i = departures.length - 1; i >= 0; i--) {
      const e = departures[i];
      const path = e.get(Route)!.path;
      if (path.length && move(e, path[0], dt)) path.shift();
      if (!backpack(e).get(Stack)!.inbound.length && !path.length) {
        e.destroy();
        departures.splice(i, 1);
      }
    }
  }
  function close(key: WindowId) {
    guard();
    counters(key).enabled = false;
    for (const a of queue(key).splice(0)) pay(key, a);
  }
  function handover() {
    for (const [key, till] of windows.slice(0, 2)) {
      for (const [source, kind] of [
        [stores[key], 'fish'],
        [stores[till], 'bill'],
      ] as const) {
        for (const item of source.get(Stack)!.landed.slice()) {
          const to = kind === 'bill' ? stores.register : room(stores.tray) ? stores.tray : stores.pile;
          if (!withdraw(source, item) || !acceptCommitted(w, item, to, kind === 'bill' ? 0.7 : 0.6, 1.6, kind))
            throw Error('Invalid market handover');
        }
      }
    }
  }
  const locations: (Point & { via: Point[]; row: number })[] = [];
  const stool = (index: number) => locations[index];
  function addSeat(at: Point & { via: Point[] }, row = -1) {
    const seat = w.spawn(Seat);
    if (row >= 0) seat.add(Table({ row }));
    locations.push({ ...at, row });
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
    const direction = row ? -1 : 1;
    for (const x0 of [4.5, 5.8, 7.1, 8.4])
      for (const s of [-1, 1]) {
        const x = x0 * direction,
          z = row ? 21 : 19.9,
          lane = z + s * 1.15;
        addSeat(
          {
            x,
            z: z + s * 0.58,
            via: [
              { x: direction * 3.6, z: lane },
              { x, z: lane },
            ],
          },
          row,
        );
      }
    const home = { x: 5.2 - direction * 0.5, z: 16.75 };
    const e = actor(home, 4.5);
    e.add(Waiting);
    equip(w, e, container(w, 4));
    waiters.push({ e, row, home, path: [] });
  }
  function garden(dt: number) {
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
        if (move(e, home, dt))
          loadTray(
            w,
            stores.pass,
            tray,
            row,
            waiters.some((o) => o !== waiter && o.e.get(Waiting)!.state === 'home'),
          );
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
        if (!move(e, stop.at, dt)) continue;
        waiter.path.shift();
        if (stop.d !== undefined) {
          deliverTray(w, tray, stop.d);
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
    const target = free[preferred === undefined ? Math.floor(rand(0, free.length)) : 0];
    const e = actor(street, 2.4);
    e.add(Dining, Route);
    if (!seatDiner(w, e, target)) {
      e.destroy();
      return;
    }
    e.get(Dining)!.want = want ?? Math.floor(rand(1, 4));
    const seat = stool(seats.indexOf(target));
    e.get(Route)!.path = diningRoute(seat.via, seat, seat.row >= 0);
    diners.push(e);
    return e;
  }
  let handoverIn = 0;
  function open(live = false) {
    guard();
    if (kitchen.built) return;
    close('counter');
    close('sled');
    stage.n = 2;
    kitchen.built = true;
    farm.built = true;
    kitchen.belt = Array(serving.slots).fill(null);
    for (let i = 0; i < 10; i++) addSeat(barSeat((Math.floor(i / 2) - 2) * 1.05, i % 2 === 0 ? 1 : -1));
    cooks.push(w.spawn(Preparation));
    for (let r = 3; r <= 5; r++)
      for (let k = 1; k <= 2; k++) {
        const x = (-16.5 - 12.3) / 2 + (k - 1) * 1.3,
          z = (-3.4 + 5) / 2 + (r - 2.5) * 1.3;
        const e = w.spawn(Crop, PlotKey({ id: 'plot.' + x + '.' + z }));
        Object.assign(e.get(Crop)!, { x, z, y: 0.35, fixed: true, grow: (plots.length % 4) / 4 });
        plots.push(e);
      }
    if (live) handoverIn = 1;
    else handover();
  }
  let farmer: Entity | undefined;
  const home = { x: -11.7, z: 5.8 };
  function hireFarmer() {
    guard();
    if (!farm.built || farmer !== undefined) throw Error('Cannot hire farmer');
    farmer = actor(home, 2.6);
    farmer.add(Farmer);
    return farmer;
  }
  function rice(dt: number) {
    for (const e of plots) growCrop(e, dt, 1 / 15, 1.5 ** upgrades.fertilizer / 30);
    if (farmer !== undefined) farmerTurn(w, farmer, dt, crew(), plots, stores.stack, home);
  }
  function restaurant(dt: number) {
    if (!kitchen.built) return;
    if (handoverIn <= 0) handover();
    kitchen.spawnT -= dt;
    if (kitchen.spawnT <= 0) {
      kitchen.spawnT = (3.5 * rand(0.7, 1.3)) / demand() / 1.2 ** upgrades.promo;
      diner();
    }
    const position = (e: Entity) => seats.indexOf(e.targetFor(SeatedAt)!);
    beltStep(w, dt, () => {
      for (const e of diners) {
        if (e.get(Dining)!.state !== 'wait') continue;
        const { x, z, row } = stool(position(e));
        if (row >= 0) continue;
        takeFromBelt(w, e, slotNear({ x, z: z < 9 ? 7.75 : 10.25 }));
      }
    });
    for (const [i, chef] of cooks.entries()) {
      const prep = chef.get(Preparation)!;
      if (prep.state === 'idle') beginDish(w, chef, stores.tray, stores.pot, crew());
      else if (prep.state === 'slice') {
        const wanted = boxesNeeded(stores.takeout);
        const boost = 1.25 ** upgrades.specials * (kitchen.premium ? 1.6 : 1);
        const product = finishDish(w, chef, dt, () =>
          menu(w, wanted, Math.round(300 * boost), Math.round(350 * boost)),
        );
        if (product !== undefined && product.get(Cargo)!.kind === 'box')
          deposit(w, product, stores.takeout, 1, 2.6);
        else if (product !== undefined) {
          const d = nextTable(w, stores.pass, diners, true);
          if (d !== undefined) dispatchPlate(w, chef, d, stores.pass);
        }
      } else if (prep.state === 'ready') {
        const d = nextTable(w, stores.pass, diners, false);
        if (d !== undefined) dispatchPlate(w, chef, d, stores.pass);
        else
          sendPlate(
            w,
            chef,
            slotNear(
              [
                { x: 0, z: 7.75 },
                { x: -2.4, z: 10.25 },
                { x: 2.4, z: 10.25 },
              ][i],
            ),
          );
      }
    }
    for (const e of diners.slice()) {
      const d = e.get(Dining)!;
      const path = e.get(Route)!.path;
      if (d.state === 'walk' || d.state === 'leave') {
        if (path.length && move(e, path[0], dt)) path.shift();
        if (!path.length) {
          if (d.state === 'walk') d.state = 'wait';
          else {
            diners.splice(diners.indexOf(e), 1);
            e.destroy();
          }
        }
        continue;
      }
      const stars = mealTurn(w, e, dt, 40);
      if (stars === undefined) continue;
      const seat = stool(position(e));
      e.get(Route)!.path = diningRoute(seat.via, seat, seat.row >= 0, true);
      bills(settleOrder(e), stores.register, true);
      review(stars);
      for (const empty of d.empties) empty.destroy();
      d.empties.length = 0;
    }
  }
  function toss() {
    guard();
    if (controls.held) return 0;
    const bins = layout.level.down
      ? [
          { x: layout.KITCHEN.x0 + 0.5, z: layout.KITCHEN.z1 - 0.5 },
          { x: layout.PREP.x1 - 0.55, z: layout.PREP.z1 - 0.55 },
        ]
      : stage.n === 1
        ? [{ x: 2.65, z: -5.95 }]
        : [
            { x: 2.65, z: -5.95 },
            { x: -11.7, z: -2.6 },
            { x: -12.65, z: 4.7 },
          ];
    if (!bins.some((b) => distance(p, b) < 1.1 ** 2)) return 0;
    let n = 0;
    for (let e = select(pack); e !== undefined; e = select(pack))
      discardAfterFlight(w, e, pack, 0.28 + n++ * 0.015, 0.5);
    if (n) controls.tossed = true;
    return n;
  }
  function playerTurn(dt: number) {
    if (layout.level.down) return;
    controls.tCatch -= dt;
    if (distance(p, { x: -4.5, z: -5.2 }) < 1.05 ** 2 && controls.tCatch <= 0) {
      const e = hook(w, stores.pile, p);
      if (e !== undefined) {
        controls.tCatch = 0.7 / training();
        const q = e.get(Pose)!;
        player.get(Locomotion)!.h = Math.atan2(q.x - p.x, q.z - p.z);
      }
    }
    const near =
      distance(p, { x: 2.1, z: -5 }) < 1.45 ** 2 ||
      (farm.built &&
        (distance(p, { x: -11.7, z: -0.6 }) < 0.9 ** 2 ||
          plots.some((e) => e.get(Crop)!.grow >= 1 && distance(p, e.get(Crop)!) <= 0.9 ** 2)));
    if (!near) controls.tossed = false;
    controls.tPick -= dt;
    for (const [from, x, z, r] of [
      [stores.pile, 2.1, -5, 1.45],
      [stores.stack, -11.7, -0.6, 0.9],
    ] as const) {
      if (controls.tossed || distance(p, { x, z }) >= r * r) continue;
      while (controls.tPick <= 0 && transfer(from, pack, 0.22, 0.7)) controls.tPick += 0.06;
    }
    controls.tPick = Math.max(0, controls.tPick);
    const extra = select(pack, 'fish');
    if (
      !room(stores.tray) &&
      extra !== undefined &&
      plots.some(
        (e) =>
          e.targetFor(ClaimedBy) === undefined &&
          e.get(Crop)!.grow >= 1 &&
          distance(p, e.get(Crop)!) <= 0.9 ** 2,
      )
    ) {
      if (room(stores.pile)) transfer(pack, stores.pile, 0.6, 3, 'fish');
      else if (withdraw(pack, extra)) extra.destroy();
    }
    farm.harvestT -= dt;
    for (const e of plots)
      if (
        !controls.tossed &&
        farm.harvestT <= 0 &&
        distance(p, e.get(Crop)!) <= 0.9 ** 2 &&
        harvest(w, e, pack) !== undefined
      )
        farm.harvestT = 0.12;
    farm.harvestT = Math.max(0, farm.harvestT);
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
        controls.tCash += 0.025;
      }
      controls.tCash = Math.max(0, controls.tCash);
    }
    for (const [, key, , , , , , , x, z] of windows) collect(stores[key], x, z);
    if (kitchen.built) collect(stores.register, 5, 13.7);
  }
  return {
    controls: {
      toss,
      install(kind: GearKind) {
        guard();
        return gear(w, kind);
      },
      open,
      diner,
      hireFarmer,
      tables,
      moreSeats,
      addChef,
      order,
      close,
      plots,
      seats,
      setWindow(key: WindowId, enabled: boolean) {
        guard();
        if (enabled) counters(key).enabled = true;
        else close(key);
      },
    },
    hasFarmer: () => farmer !== undefined,
    playerTurn,
    systems: {
      tills: front.updTills,
      fish(dt: number, time: number) {
        for (const e of school.school) {
          const f = e.get(Swimmer)!;
          if (f.state === 'swim') swim(e, layout.PIER, dt, time);
          else if (f.state === 'gone' && (f.re -= dt) <= 0) placeFish(e, layout.PIER, rand, true);
        }
      },
      auto(dt: number) {
        for (const e of w.query(Gear))
          gearTurn(
            w,
            e,
            dt,
            training(),
            (at) => hook(w, stores.pile, at, e.get(Gear)!.kind === 'net') !== undefined,
          );
      },
      hooks(dt: number) {
        for (let i = school.hooks.length - 1; i >= 0; i--) reel(w, school.hooks[i], dt);
      },
      chopper(dt: number) {
        const out = cutFish(w, dt, training());
        if (out?.item !== undefined) acceptCommitted(w, out.item, stores.pile, 0.32, 1.1, 'fish');
        if (out?.finished) out.fish.get(Swimmer)!.re = rand(1, 3);
      },
      stage(dt: number) {
        if (handoverIn > 0 && (handoverIn -= dt) <= 0) handover();
      },
      rice,
      garden,
      restaurant,
      counters: windowTurn,
    },
  };
}
