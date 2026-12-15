// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { startSession } from '../src/ecs/session';
import { Appearance, backpack, catalog, Runner, spawnRunner, TransferTimer } from '../src/ecs/crew';
import runner from '../src/ecs/prefabs/market-runner.json';
import {
  advance,
  cargo,
  container,
  deposit,
  equip,
  Flight,
  LocatedIn,
  occupancy,
  select,
  Stack,
} from '../src/ecs/inventory';
import { claim, ClaimedBy, Crop, Farmer, reap } from '../src/ecs/farm';
import { approach, Locomotion, Pose } from '../src/ecs/motion';

it('isolates hires, variants, packs and callbacks across session lifetimes', () => {
  const a = startSession(),
    b = startSession();
  const variant = structuredClone(runner);
  variant.id = 'worker.blue';
  variant.entities.actor.visual = 'character.blue-runner';
  const spawn = catalog([runner, variant]);
  const first = spawn(a.world, runner.id),
    second = spawn(a.world, variant.id, 1);
  const other = spawnRunner(b.world, 0);
  const bag = cargo(a.world, 'rice');
  expect(deposit(a.world, bag, backpack(first))).toBe(true);
  first.set(Appearance, { key: 'character.blue-runner' });
  first.get(TransferTimer)!.t = 1;
  expect(select(backpack(first))).toBe(bag);
  expect(select(backpack(second))).toBeUndefined();
  expect(second.get(TransferTimer)!.t).toBe(0);
  expect(() => equip(a.world, second, backpack(first))).toThrow();
  expect(occupancy(backpack(other))).toBe(0);
  expect(a.world.query(Runner)).toHaveLength(2);
  const effect = vi.fn(),
    callback = a.guard(effect, first);
  callback();
  a.stop();
  a.stop();
  const c = startSession();
  spawnRunner(c.world, 0);
  callback();
  expect(effect).toHaveBeenCalledTimes(1);
  expect(b.world.has(other)).toBe(true);
  b.stop();
  c.stop();
});
it('rejects invalid definitions and runtime slots without partial hires', () => {
  const s = startSession();
  expect(() => catalog([runner, runner])).toThrow(/duplicated/);
  for (const mutate of [
    (d: typeof runner) => {
      d.root = 'missing';
    },
    (d: typeof runner) => {
      d.entities.actor.tags.push('RicePorter');
    },
    (d: typeof runner) => {
      d.entities.actor.visual = 'missing';
    },
    (d: typeof runner) => {
      d.entities.pack.traits.StockCapacity.limit = -1;
    },
    (d: typeof runner) => {
      d.relations[0].to = 'unknown';
    },
    (d: typeof runner) => {
      Object.assign(d.entities.actor.traits, { Script: 'run()' });
    },
  ]) {
    const d = structuredClone(runner);
    mutate(d);
    expect(() => catalog([d])).toThrow(/worker.market-runner/);
  }
  expect(() => spawnRunner(s.world, 3)).toThrow();
  expect(s.world.query(Runner)).toHaveLength(0);
  expect(s.world.query(Stack)).toHaveLength(0);
  s.stop();
});
it('conserves mixed stock, reserves incoming space and lands simultaneous deliveries in launch order', () => {
  const s = startSession(),
    w = s.world;
  const a = container(w, 3),
    b = container(w, 2);
  const goods = (['fish', 'rice', 'fish'] as const).map((kind) => cargo(w, kind));
  for (const e of goods) expect(deposit(w, e, a)).toBe(true);
  expect(select(a, 'rice')).toBe(goods[1]);
  for (const e of goods.slice(1)) expect(deposit(w, e, b, 0.25, 0.8, a)).toBe(true);
  expect(deposit(w, goods[0], b, 0.25, 0.8, a)).toBe(false);
  expect(select(a)).toBe(goods[0]);
  expect(select(b)).toBeUndefined();
  expect(goods[2].get(Flight)!.slot).toBe(1);
  expect(w.query(LocatedIn(b))).toHaveLength(2);
  advance(w, 0.24);
  advance(w, 0.02);
  expect(b.get(Stack)!.landed).toEqual(goods.slice(1));
  expect(occupancy(a) + occupancy(b)).toBe(3);
  expect(w.query(Flight)).toHaveLength(0);
  s.stop();
});
it('keeps claims exclusive through a full stack and checks arrival before moving', () => {
  const s = startSession(),
    w = s.world;
  const a = w.spawn(Farmer, Pose, Locomotion),
    b = w.spawn(Farmer),
    cell = w.spawn(Crop);
  cell.get(Crop)!.grow = 1;
  expect(claim(w,cell, a)).toBe(true);
  expect(claim(w,cell, b)).toBe(false);
  expect(reap(cell, true)).toBe(false);
  expect(reap(cell, false, a)).toBe(false);
  expect(cell.targetFor(ClaimedBy)).toBe(a);
  expect(reap(cell, true, a)).toBe(true);
  const move = a.get(Locomotion)!;
  move.speed = 3;
  const step = () => approach(a.get(Pose)!, move, { x: 0.06, z: 0 }, 0.05);
  expect(step()).toBe(false);
  expect(step()).toBe(true);
  s.stop();
});

import { collectBill, payments, Wallet } from '../src/ecs/progress';
import {
  Dining,
  Preparation,
  Seat,
  scheduleRecipe,
  seatDiner,
  settleOrder,
  finishDish,
  servePlate,
  eatPlate,
  startDish,
} from '../src/ecs/service';
import { Cargo, launch } from '../src/ecs/inventory';
import { bowlQueues } from '../src/ecs/bowls';

it('prepares a dish and settles a bill exactly once with no model, animation, DOM or renderer', () => {
  const s = startSession(),
    w = s.world;
  const tray = container(w, 2),
    pot = container(w, 2),
    chef = w.spawn(Preparation);
  deposit(w, cargo(w, 'fish'), tray);
  expect(startDish(w, chef, tray, pot, 2)).toBe(false);
  expect(occupancy(tray)).toBe(1);
  deposit(w, cargo(w, 'rice'), pot);
  expect(startDish(w, chef, tray, pot, 2)).toBe(true);
  scheduleRecipe(chef, 0.8);
  const prep = chef.get(Preparation)!;
  prep.ingredients.forEach((e) => launch(w, e, 0.3, 1));
  advance(w, 0.3);
  expect(prep).toMatchObject({ state: 'slice', landed: 2, t: 0.8 });
  const diner = w.spawn(Dining),
    seat = w.spawn(Seat);
  expect(seatDiner(w, diner, seat)).toBe(true);
  expect(seatDiner(w, w.spawn(Dining), seat)).toBe(false);
  const ingredients = prep.ingredients.slice();
  const recipe = () => ({ kind: 'plate' as const, value: 42 });
  expect(finishDish(w, chef, 0.4, recipe)).toBeUndefined();
  const plate = finishDish(w, chef, 0.4, recipe)!;
  expect(ingredients.every((e) => !w.has(e))).toBe(true);
  expect(prep.plate).toBe(plate);
  prep.plate = null;
  diner.get(Dining)!.want = 1;
  servePlate(diner, plate, 1);
  expect(eatPlate(diner)).toBe(true);
  expect(diner.get(Dining)!.empties).toEqual([plate]);
  const [price] = settleOrder(diner);
  expect(settleOrder(diner)).toEqual([]);
  const bill = cargo(w, 'bill', price);
  collectBill(w, bill);
  expect(bill.has(Flight)).toBe(true);
  expect(w.get(Wallet)).toMatchObject({ money: 0, inFlight: 42 });
  advance(w, 0.22);
  expect(w.has(bill)).toBe(false);
  advance(w, 0.5);
  expect(w.get(Wallet)).toMatchObject({ money: 42, inFlight: 0, best: 42 });
  expect(() => payments(w).debit(43)).toThrow();
  expect(w.get(Wallet)!.money).toBe(42);
  s.stop();
});
it('keeps bowl identity from pot through delivery, with boolean-only save data', () => {
  const s = startSession(),
    w = s.world,
    lines = bowlQueues(w);
  const pot: boolean[] = [],
    counter: boolean[] = [false],
    stall: boolean[] = [];
  const bowl = cargo(w, 'bowl', undefined, true);
  lines.add(pot, bowl);
  lines.add(counter, lines.take(pot));
  expect(structuredClone(counter)).toEqual([false, true]);
  expect(lines.consume(counter)).toBe(false);
  const held = lines.take(counter);
  expect(held).toBe(bowl);
  lines.add(stall, held);
  expect(w.query(Cargo)).toHaveLength(1);
  expect(lines.consume(stall)).toBe(true);
  expect(w.query(Cargo)).toHaveLength(0);
  s.stop();
});
it('initializes authored timers and rejects a mismatched required role before hire', () => {
  const s = startSession(),
    variant = structuredClone(runner);
  variant.entities.actor.traits.TransferTimer.cooldown = 0.42;
  const build = catalog([variant]);
  variant.entities.actor.traits.TransferTimer.cooldown = 9;
  const actor = build(s.world, variant.id);
  expect(actor.get(TransferTimer)!.t).toBe(0.42);
  variant.id = 'worker.rice-porter';
  expect(() => catalog([variant])).toThrow(/tags/);
  s.stop();
});

import { beginTick } from '../src/ecs/session';
import { Stage, Level, Upgrades } from '../src/ecs/progress';
import { Cellar } from '../src/ecs/cellar';
it('keeps one world across all levels, then starts cleanly with no previous frame or cellar data', () => {
  const s = startSession();
  const runner = spawnRunner(s.world, 0);
  const pack = backpack(runner);
  deposit(s.world, cargo(s.world, 'rice'), pack);
  const stage = s.world.get(Stage)!,
    level = s.world.get(Level)!;
  const step = (staging = false) => beginTick(s, 0.05, true, () => staging);
  expect(step().surface).toBe(true);
  stage.n = 2;
  expect(step().surface).toBe(true);
  stage.n = 3;
  level.down = true;
  expect(step().away).toBe(true);
  expect(step(true).away).toBe(false);
  level.down = false;
  expect(step().surface).toBe(true);
  expect(occupancy(backpack(runner))).toBe(1);
  s.world.get(Cellar)!.fight.beaten = 3;
  s.world.get(Upgrades)!.crew = 2;
  s.stop();
  expect(() => step()).toThrow();
  const next = startSession();
  expect(next.world.get(Cellar)!.fight.beaten).toBe(0);
  expect(next.world.get(Upgrades)!.crew).toBe(0);
  expect(next.world.query(Cargo)).toHaveLength(0);
  expect(beginTick(next, 0, true, () => false).time).toBe(0);
  next.stop();
});

it('F08 exposes one player and porter per session without extra packs or leaked slots', async () => {
  const { spawnActor } = await import('../src/ecs/crew');
  const a = startSession(),
    b = startSession();
  for (const key of ['player.market', 'worker.rice-porter']) {
    spawnActor(a.world, key);
    const count = a.world.entities.length;
    expect(() => spawnActor(a.world, key)).toThrow();
    expect(a.world.entities.length).toBe(count);
    spawnActor(b.world, key);
  }
  expect(a.world.query(Stack)).toHaveLength(2);
  a.stop();
  b.stop();
});

it('an external runner variant has its own timers and backpack across slots', async () => {
  const { spawnActor } = await import('../src/ecs/crew');
  const { StockCapacity } = await import('../src/ecs/inventory');
  const { world, stop } = startSession();
  const a = spawnActor(world, 'worker.blue-runner', 0),
    b = spawnActor(world, 'worker.blue-runner', 1);
  a.get(TransferTimer)!.t = 10;
  expect(b.get(TransferTimer)!.t).toBe(0.04);
  expect(backpack(a)).not.toBe(backpack(b));
  expect(backpack(a).get(StockCapacity)!.limit).toBe(5);
  expect(() => spawnRunner(world, 0)).toThrow();
  stop();
});
