// @vitest-environment node
import { expect, it } from 'vitest';
import { startSession } from '../src/ecs/session';
import { cargo, container, deposit, Stack, checkInventory, occupancy, LocatedIn } from '../src/ecs/inventory';
import {
  ClosedSeat,
  Seat,
  Dining,
  Kitchen,
  Preparation,
  seatDiner,
  startDish,
  SeatedAt,
} from '../src/ecs/service';
import { Wallet } from '../src/ecs/progress';
import { createGame } from '../src/game';

it('F09 rejects closed, occupied, duplicate and foreign seat assignments', () => {
  const a = startSession(),
    b = startSession(),
    w = a.world;
  const diner = w.spawn(Dining),
    seat = w.spawn(Seat, ClosedSeat);
  expect(seatDiner(w, diner, seat)).toBe(false);
  expect(diner.targetFor(SeatedAt)).toBeUndefined();
  expect(seatDiner(b.world, diner, seat)).toBe(false);
  seat.remove(ClosedSeat);
  expect(seatDiner(w, diner, seat)).toBe(true);
  expect(seatDiner(w, w.spawn(Dining), seat)).toBe(false);
  expect(seatDiner(w, diner, w.spawn(Seat))).toBe(false);
  a.stop();
  b.stop();
});
it('F10 validates both ingredient slots and portions before detaching anything', () => {
  const a = startSession(),
    b = startSession(),
    w = a.world;
  const chef = w.spawn(Preparation),
    pot = container(w, 3),
    tray = container(w, 3),
    wrong = container(w, 3);
  const rice = cargo(w, 'rice'),
    fish = cargo(w, 'fish'),
    bill = cargo(w, 'bill', 15);
  deposit(w, rice, pot);
  deposit(w, fish, tray);
  deposit(w, bill, wrong);
  for (const [first, second, count] of [
    [tray, tray, 2],
    [pot, wrong, 2],
    [tray, wrong, 2],
    [tray, pot, 0],
    [tray, pot, NaN],
    [tray, container(b.world, 1), 2],
  ] as const) {
    expect(startDish(w, chef, first, second, count)).toBe(false);
    expect(chef.get(Preparation)!.ingredients).toEqual([]);
    expect(fish.targetFor(LocatedIn)).toBe(tray);
    expect(rice.targetFor(LocatedIn)).toBe(pot);
  }
  expect(startDish(w, chef, tray, pot, 2)).toBe(true);
  expect(chef.get(Preparation)!.ingredients).toEqual([fish, rice]);
  expect(w.get(Kitchen)!.portions).toBe(1);
  deposit(w, cargo(w, 'fish'), tray);
  const other = w.spawn(Preparation);
  expect(startDish(w, other, tray, pot, 2)).toBe(true);
  expect(other.get(Preparation)!.ingredients.length).toBe(1);
  expect(w.get(Kitchen)!.portions).toBe(0);
  checkInventory(w);
  a.stop();
  b.stop();
});

it('catches one fish, cuts three fillets, harvests rice, cooks, serves and collects through real turns', () => {
  const g = createGame({ seed: 123 });
  const { world: w, stores: s } = g;
  const go = (x: number, z: number) => g.teleport({ x, y: 0.15, z });
  const run = (n: number) => {
    for (let i = 0; i < n; i++) {
      g.tick(1 / 60);
      if (i % 60 === 0) checkInventory(w);
    }
  };
  g.service.open();
  w.get(Kitchen)!.spawnT = 100;
  const first = g.service.diner(1, 0)!;
  go(-4.5, -5.2);
  run(1);
  go(0, 0);
  run(115);
  expect(s.pile.get(Stack)!.landed).toHaveLength(3);
  go(2.1, -4.5);
  run(35);
  go(2.6, 1.05);
  run(40);
  expect(s.tray.get(Stack)!.landed).toHaveLength(3);
  go(-13.1, 1.45);
  run(900);
  go(-2.6, 1.05);
  run(45);
  go(0, 0);
  run(2700);
  expect(w.has(first)).toBe(false);
  expect(occupancy(s.register)).toBeGreaterThan(0);
  go(5, 13.7);
  run(45);
  expect(w.get(Wallet)!.money).toBeGreaterThanOrEqual(300);
  checkInventory(w);
  g.stop();
});

it('closes a busy market and rehomes outstanding stock once', () => {
  const g = createGame({ seed: 4, runners: 1, fish: 8, arrivalDelay: 100 });
  for (let i = 0; i < 240; i++) g.tick(1 / 60);
  g.service.open();
  for (let i = 0; i < 240; i++) g.tick(1 / 60);
  expect(occupancy(g.stores.counter)).toBe(0);
  expect(occupancy(g.stores.tray)).toBe(8);
  checkInventory(g.world);
  g.stop();
});

import { advance, cashValue, Cargo, Flight, StockCapacity } from '../src/ecs/inventory';
import {
  dispatchPlate,
  ForDiner,
  Table,
  loadTray,
  deliverTray,
  reassign,
  settleOrder,
  nextTable,
  boxesNeeded,
  Lineup,
  Order,
  CounterState,
  tableStops,
  menu,
} from '../src/ecs/service';
import { Gear } from '../src/ecs/fishing';
import { Crop, ClaimedBy, Farmer, claim, harvest } from '../src/ecs/farm';
it('keeps one ticket through a mid-trip departure and redirects it without a view', () => {
  const game = createGame(),
    w = game.world;
  const pass = game.stores.pass,
    tray = container(w, 3);
  const at = (row: number) => {
    const seat = w.spawn(Seat, Table({ row })),
      e = w.spawn(Dining);
    expect(seatDiner(w, e, seat)).toBe(true);
    Object.assign(e.get(Dining)!, { state: 'wait', want: 1 });
    return e;
  };
  const a = at(1),
    b = at(0),
    chef = w.spawn(Preparation),
    p = cargo(w, 'plate', 300);
  Object.assign(chef.get(Preparation)!, { state: 'ready', plate: p });
  expect(nextTable(w, pass, [a, b], false)).toBe(a);
  expect(dispatchPlate(w, chef, a, pass)).toBe(p);
  expect(dispatchPlate(w, chef, a, pass)).toBeUndefined();
  advance(w, 1);
  expect(loadTray(w, pass, tray, 0, true)).toEqual([]);
  expect(loadTray(w, pass, tray, 1, true)).toEqual([p]);
  settleOrder(a);
  advance(w, 0.4);
  expect(reassign(w, p, [a, b])).toBe(b);
  expect(reassign(w, p, [a, b])).toBe(b);
  expect(b.get(Dining)!.coming).toBe(1);
  expect(tableStops(w, tray)).toEqual([b]);
  expect(deliverTray(w, tray, a)).toEqual([]);
  expect(deliverTray(w, tray, b)).toEqual([p]);
  expect(deliverTray(w, tray, b)).toEqual([]);
  expect(b.get(Dining)!.meal).toBe(p);
  expect(b.get(Dining)!.coming).toBe(0);
  expect(p.targetFor(ForDiner)).toBeUndefined();
  checkInventory(w);
  game.stop();
});

it('reserves takeout demand at launch and alternates the menu', () => {
  const game = createGame(),
    w = game.world,
    store = game.stores.takeout;
  expect(boxesNeeded(store)).toBe(0);
  game.service.open();
  game.service.setWindow('takeout', true);
  const customer = game.service.order('takeout', 3);
  expect(store.get(Lineup)!.customers).toEqual([customer]);
  expect(boxesNeeded(store)).toBe(7);
  expect(menu(w, boxesNeeded(store), 300, 350)).toEqual({ kind: 'box', value: 350 });
  deposit(w, cargo(w, 'box', 350), store, 1, 2.6);
  expect(boxesNeeded(store)).toBe(6);
  expect(menu(w, boxesNeeded(store), 300, 350)).toEqual({ kind: 'plate', value: 300 });
  game.stop();
});

it('pays only the partial order on closure, including a committed piece in flight', () => {
  const g = createGame({ arrivalDelay: 100 });
  const { world: w, stores: s } = g;
  const a = g.service.order('counter', 3);
  for (let i = 0; i < 3; i++) deposit(w, cargo(w, 'fish'), s.counter);
  for (let i = 0; i < 500 && !a.get(Order)!.got; i++) g.tick(1 / 60);
  expect(a.get(Order)!.got).toBe(1);
  expect(s.counter.get(CounterState)!.enabled).toBe(true);
  g.service.open();
  g.service.open();
  for (let i = 0; i < 120; i++) g.tick(1 / 60);
  expect(cashValue(s.register)).toBe(4);
  expect(occupancy(s.tray)).toBe(2);
  expect(cashValue(s.walkCash)).toBe(0);
  checkInventory(w);
  g.stop();
});

it('preserves committed register overflow without paying any bill twice', () => {
  const g = createGame({ arrivalDelay: 100 }),
    s = g.stores,
    w = g.world;
  s.register.get(StockCapacity)!.limit = 1;
  deposit(w, cargo(w, 'bill', 4), s.walkCash);
  deposit(w, cargo(w, 'bill', 6), s.sledCash);
  g.service.open();
  expect(cashValue(s.register)).toBe(10);
  expect(s.register.get(Stack)!.inbound).toHaveLength(2);
  g.teleport({ x: 5, y: 0.15, z: 13.7 });
  for (let i = 0; i < 130; i++) g.tick(1 / 60);
  expect(w.get(Wallet)!.money).toBe(10);
  expect(cashValue(s.register)).toBe(0);
  checkInventory(w);
  g.stop();
});

it('keeps gear timers independent and completes cuts without a rig', () => {
  const a = createGame(),
    b = createGame();
  const e = a.service.install('net');
  expect(() => a.service.install('net')).toThrow();
  for (let i = 0; i < 150; i++) a.tick(1 / 60);
  expect(e.get(Gear)!.t).toBeGreaterThan(0);
  expect(occupancy(a.stores.pile)).toBeGreaterThanOrEqual(3);
  expect(occupancy(b.stores.pile)).toBe(0);
  a.stop();
  b.stop();
});

it('cancels a crop claim when its owner retires and never double-harvests', () => {
  const g = createGame(),
    w = g.world;
  g.service.open();
  const cell = g.service.plots[0],
    a = w.spawn(Farmer),
    b = w.spawn(Farmer);
  cell.get(Crop)!.grow = 1;
  expect(claim(w, cell, a)).toBe(true);
  expect(claim(w, cell, b)).toBe(false);
  expect(harvest(w, cell, g.stores.stack)).toBeUndefined();
  a.destroy();
  expect(cell.targetFor(ClaimedBy)).toBeUndefined();
  const bag = harvest(w, cell, g.stores.stack)!;
  expect(bag.get(Cargo)!.kind).toBe('rice');
  expect(bag.has(Flight)).toBe(true);
  expect(harvest(w, cell, g.stores.stack)).toBeUndefined();
  g.stop();
});

it('discards only landed cargo and requires stepping away before picking up again', () => {
  const g = createGame({ fish: 6 });
  const until = (n: number) => {
    for (let i = 0; i < n; i++) g.tick(1 / 60);
  };
  g.teleport({ x: 2.1, y: 0.15, z: -5 });
  until(15);
  const before = occupancy(g.stores.pile);
  expect(g.service.toss()).toBeGreaterThan(0);
  until(40);
  expect(occupancy(g.stores.pile)).toBe(before);
  g.teleport({ x: 0, y: 0.15, z: 0 });
  until(2);
  g.teleport({ x: 2.1, y: 0.15, z: -5 });
  until(40);
  expect(occupancy(g.stores.pile)).toBe(0);
  checkInventory(g.world);
  g.stop();
});

import { backpack } from '../src/ecs/crew';
import { Pose } from '../src/ecs/motion';
import { Waiting } from '../src/ecs/service';
it('routes the next load to a newly enabled window', () => {
  const g = createGame({ runners: 1, fish: 6 });
  g.service.setWindow('sled', true);
  g.service.close('counter');
  for (let i = 0; i < 220; i++) g.tick(1 / 60);
  expect(occupancy(g.stores.sled)).toBe(6);
  g.stop();
});
it('frees one pack slot for ripe rice when the fish tray is full', () => {
  const g = createGame({ fish: 6 }),
    w = g.world;
  g.service.open();
  const s = g.stores;
  for (let i = 0; i < 48; i++) deposit(w, cargo(w, 'fish'), s.tray);
  g.teleport({ x: 2.1, y: 0.15, z: -4.5 });
  for (let i = 0; i < 60; i++) g.tick(1 / 60);
  const plot = g.service.plots[0].get(Crop)!;
  plot.grow = 1;
  g.teleport(plot);
  g.tick(1 / 60);
  expect(occupancy(s.pile)).toBe(1);
  expect(backpack(g.player).get(Stack)!.inbound[0].get(Cargo)!.kind).toBe('rice');
  g.stop();
});
it('moves the player off a blocked sled lane', () => {
  const g = createGame({ sled: true });
  g.teleport({ x: 9.1, z: 6.05, y: 0 });
  g.service.order('sled', 4);
  for (let i = 0; i < 1100; i++) g.tick(1 / 60);
  expect(Math.abs(g.player.get(Pose)!.x - 9.75)).toBeGreaterThan(1.3);
  g.stop();
});
it('runs a real garden trip through preparation, dispatch, eating and payment', () => {
  const g = createGame({ seed: 5 }),
    w = g.world,
    s = g.stores;
  g.service.open();
  g.service.tables(0);
  w.get(Kitchen)!.spawnT = 100;
  const d = g.service.diner(1, 10)!;
  for (let i = 0; i < 800; i++) g.tick(1 / 60);
  expect(d.get(Dining)!.state).toBe('wait');
  deposit(w, cargo(w, 'fish'), s.tray);
  deposit(w, cargo(w, 'rice'), s.pot);
  let away = false;
  for (let i = 0; i < 1400; i++) {
    g.tick(1 / 60);
    if (w.query(Waiting)[0].get(Waiting)!.state === 'out') away = true;
  }
  expect(away).toBe(true);
  expect(cashValue(s.register)).toBe(300);
  checkInventory(w);
  g.stop();
});

import { beginDish, finishDish, tickLine } from '../src/ecs/service';
import { farmerTurn } from '../src/ecs/farm';
import { hook, reel, Fishing, Catch } from '../src/ecs/fishing';
it('rejects an invalid product before changing a pending recipe', () => {
  const g = createGame(),
    w = g.world,
    s = g.stores;
  const chef = w.spawn(Preparation);
  deposit(w, cargo(w, 'fish'), s.tray);
  deposit(w, cargo(w, 'rice'), s.pot);
  expect(beginDish(w, chef, s.tray, s.pot, 1)).toBe(true);
  advance(w, 1);
  const parts = chef.get(Preparation)!,
    before = structuredClone(parts);
  for (const output of [
    { kind: 'plate', value: NaN },
    { kind: 'box', value: -2 },
    { kind: 'bill', value: 12 },
  ]) {
    expect(() => finishDish(w, chef, 1, () => output as { kind: 'plate'; value: number })).toThrow();
    expect(parts).toEqual(before);
    expect(parts.ingredients.every((e) => w.has(e))).toBe(true);
  }
  expect(finishDish(w, chef, 1, () => ({ kind: 'plate', value: 300 }))).toBeDefined();
  g.stop();
});

it('refuses foreign hooks, order queues, actors and plots before mutation', () => {
  const a = createGame(),
    b = createGame();
  const w = a.world,
    p = { x: -4.5, z: -5.2 };
  const one = hook(w, a.stores.pile, p)!,
    two = hook(b.world, b.stores.pile, p)!;
  expect(() => reel(w, two, 1)).toThrow();
  expect(w.get(Fishing)!.hooks).toEqual([one]);
  expect(two.get(Catch)!.t).toBe(0);
  const e = b.service.order('counter', 1);
  e.get(Order)!.wait = 45;
  expect(() =>
    tickLine(
      w,
      b.stores.counter,
      1,
      40,
      () => {},
      () => {},
    ),
  ).toThrow();
  expect(b.stores.counter.get(Lineup)!.customers).toEqual([e]);
  a.service.open();
  b.service.open();
  const farmer = b.service.hireFarmer(),
    cell = a.service.plots[0];
  cell.get(Crop)!.grow = 1;
  expect(claim(w, cell, farmer)).toBe(false);
  expect(() => farmerTurn(w, farmer, 1, 1, [cell], a.stores.stack, p)).toThrow();
  expect(cell.targetFor(ClaimedBy)).toBeUndefined();
  a.stop();
  b.stop();
});

it('redirects a dispatched ticket after its diner leaves during live turns', () => {
  const g = createGame(), w = g.world, s = g.stores;
  g.service.open();
  g.service.tables(0);
  w.get(Kitchen)!.spawnT = 100;
  const first = g.service.diner(1, 10)!;
  for (let i = 0; i < 90; i++) g.tick(1 / 60);
  const second = g.service.diner(1, 11)!;
  for (let i = 0; i < 800; i++) g.tick(1 / 60);
  deposit(w, cargo(w, 'fish'), s.tray);
  deposit(w, cargo(w, 'rice'), s.pot);
  for (let i = 0; i < 300 && !occupancy(s.pass); i++) g.tick(1 / 60);
  const plate = s.pass.get(Stack)!.inbound[0];
  expect(plate.targetFor(ForDiner)).toBe(first);
  expect(settleOrder(first)).toEqual([]);
  for (let i = 0; i < 70; i++) g.tick(1 / 60);
  expect(plate.targetFor(ForDiner)).toBe(second);
  for (let i = 0; i < 1250; i++) g.tick(1 / 60);
  expect(cashValue(s.register)).toBe(300);
  expect(w.has(first)).toBe(false);
  expect(w.has(second)).toBe(false);
  checkInventory(w);
  g.stop();
});
