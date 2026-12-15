// @vitest-environment node
import { expect, it } from 'vitest';
import { startSession } from '../src/ecs/session';
import { Wallet, collectBill } from '../src/ecs/progress';
import {
  checkInventory,
  advance,
  cargo,
  container,
  deposit,
  Flight,
  launch,
  LocatedIn,
  occupancy,
  OnLanding,
  select,
  Stack,
  Transit,
  withdraw,
} from '../src/ecs/inventory';

it('F06 couples same-world collection, launch, settlement and cancellation', () => {
  const a = startSession(),
    b = startSession(),
    w = a.world;
  const bill = cargo(w, 'bill', 31),
    till = container(w, 1);
  const balance = w.get(Wallet)!;
  expect(() => collectBill(b.world, bill)).toThrow();
  expect(b.world.get(Wallet)!.inFlight).toBe(0);
  deposit(w, bill, till);
  expect(() => collectBill(w, bill)).toThrow();
  expect(balance.inFlight).toBe(0);
  expect(withdraw(till, bill)).toBe(true);
  collectBill(w, bill);
  expect(() => collectBill(w, bill)).toThrow();
  expect(balance.inFlight).toBe(31);
  expect(w.get(Transit)!.order).toEqual([bill]);
  advance(w, 0.21);
  expect(balance.money).toBe(0);
  expect(balance.money + balance.inFlight).toBe(31);
  advance(w, 0.02);
  advance(w, 1);
  expect(w.has(bill)).toBe(false);
  expect(balance).toMatchObject({ money: 31, inFlight: 0, best: 31 });
  const cancelled = cargo(w, 'bill', 13);
  collectBill(w, cancelled);
  cancelled.destroy();
  expect(balance).toMatchObject({ money: 31, inFlight: 0 });
  advance(w, 1);
  expect(balance.money).toBe(31);
  a.stop();
  b.stop();
});

it('F07 rejects invalid, owned, stale, foreign and duplicate launches before mutation', () => {
  const a = startSession(),
    b = startSession(),
    w = a.world;
  const bag = cargo(w, 'rice'),
    store = container(w, 3);
  const order = w.get(Transit)!.order;
  for (const dt of [-1, NaN, Infinity]) expect(() => launch(w, bag, dt, 1)).toThrow();
  expect(() => launch(w, bag, 1, NaN)).toThrow();
  expect(() => launch(b.world, bag, 1, 1)).toThrow();
  deposit(w, bag, store);
  expect(() => launch(w, bag, 1, 1)).toThrow();
  expect(order).toEqual([]);
  withdraw(store, bag);
  launch(w, bag, 1, 1);
  expect(() => launch(w, bag, 1, 1)).toThrow();
  expect(order).toEqual([bag]);
  advance(w, 0.5);
  expect(bag.get(Flight)!.elapsed).toBe(0.5);
  advance(w, 0.5);
  bag.destroy();
  expect(() => launch(w, bag, 1, 1)).toThrow();
  expect(order).toEqual([]);
  a.stop();
  b.stop();
});

it('F11 removes indexes, cancels orphaned flights and retires cargo with a deleted destination', () => {
  const game = startSession(),
    w = game.world;
  const a = container(w, 3),
    b = container(w, 1);
  const bags = Array.from({ length: 3 }, () => cargo(w, 'rice'));
  for (const bag of bags) deposit(w, bag, a);
  expect(deposit(w, bags[2], b, 0.5, 1, a)).toBe(true);
  expect([occupancy(a), occupancy(b), select(b)]).toEqual([2, 1, undefined]);
  expect(deposit(w, bags[1], b, 0.5, 1, a)).toBe(false);
  expect(a.get(Stack)!.landed).toEqual(bags.slice(0, 2));
  expect(bags[2].targetFor(LocatedIn)).toBe(b);
  bags[1].destroy();
  checkInventory(w);
  expect(occupancy(a)).toBe(1);
  b.destroy();
  advance(w, 1);
  checkInventory(w);
  expect(w.has(bags[2])).toBe(false);
  expect(w.get(Transit)!.order).toEqual([]);
  expect(a.get(Stack)!.landed).toEqual([bags[0]]);
  game.stop();
});

it('commits in launch order and defers flights created at landing', () => {
  const s = startSession(),
    w = s.world;
  const log: number[] = [];
  const first = cargo(w, 'fish'),
    second = cargo(w, 'fish'),
    third = cargo(w, 'rice');
  for (const e of [first, second, third]) {
    e.add(OnLanding);
    e.get(OnLanding)!.commit = () => {
      log.push(e);
      if (e === first) launch(w, third, 0.1, 0);
    };
  }
  launch(w, first, 0.1, 0);
  launch(w, second, 0.1, 0);
  advance(w, 1);
  expect(log).toEqual([first, second]);
  expect(third.get(Flight)!.elapsed).toBe(0);
  advance(w, 1);
  expect(log).toEqual([first, second, third]);
  s.stop();
});

it('retires an actor’s pack with all its landed and inbound goods', async () => {
  const s = startSession(),
    w = s.world;
  const { spawnRunner, backpack } = await import('../src/ecs/crew');
  const actor = spawnRunner(w, 0),
    store = backpack(actor);
  const a = cargo(w, 'fish'),
    b = cargo(w, 'rice');
  deposit(w, a, store);
  deposit(w, b, store, 1, 1);
  actor.destroy();
  expect([store, a, b].map((e) => w.has(e))).toEqual([false, false, false]);
  advance(w, 2);
  checkInventory(w);
  s.stop();
});
