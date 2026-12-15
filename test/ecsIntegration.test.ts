import { expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

it('accounts for both closed tills and committed fillets even at the normal stock limits', async () => {
  const g = await loadGame({ tiles: bought('sushi') });
  const { register, fishTray, handOver } = g.restaurant;
  const { pile } = g.stations;
  const { updFlights } = await import('../src/holder');
  while (pile.hasRoom()) pile.put(g.items.newFillet());
  while (fishTray.hasRoom()) fishTray.put(g.items.newFillet());
  const before = pile.n + fishTray.n;
  const count = register.n;
  const bills = Array.from({ length: 180 }, (_, i) => g.items.newBill(i + 1));
  const total = register.all().reduce((n, m) => n + g.items.billValue(m), 0);
  handOver({ bills, fillets: [g.items.newFillet(), g.items.newFillet()] });
  for (const t of [0, 1]) {
    updFlights(t);
    expect(pile.n + fishTray.n).toBe(before + 2);
    expect(pile.hasRoom()).toBe(false);
    expect(register.n).toBe(count + 180);
    expect(register.incoming).toBe(t ? 0 : 180);
    expect(register.all().reduce((n, m) => n + g.items.billValue(m), 0)).toBe(total + 16290);
  }
  expect(register.incoming).toBe(0);
  expect(pile.incoming).toBe(0);
  expect(register.take()).toBe(bills[179]);
  expect(register.take()).toBe(bills[178]);
});

it('preserves the hire, cargo, and numerical pose through a restaurant opening and replacement view', async () => {
  const g = await loadGame({ tiles: bought('runner') });
  const { bindPosition } = await import('../src/actorView');
  const { itemHandle } = await import('../src/holder');
  const { backpack } = await import('../src/ecs/crew');
  const { select } = await import('../src/ecs/inventory');
  const { Object3D } = await import('three');
  const runner = g.runner.runners[0],
    actor = runner.entity;
  const bag = g.items.newFillet();
  runner.back.put(bag);
  const held = itemHandle(bag),
    pack = backpack(actor);
  g.restaurant.openRestaurant(true);
  const replacement = new Object3D();
  bindPosition(actor, replacement);
  expect(g.runner.runners[0].entity).toBe(actor);
  expect(backpack(actor)).toBe(pack);
  expect(select(pack)).toBe(held);
  expect(replacement.position.toArray()).toEqual(runner.g.position.toArray());
  const before = runner.position!.x;
  runner.g.position.x += 100;
  expect(runner.position!.x).toBe(before);
  runner.position!.x += 2;
  expect(replacement.position.x).toBe(runner.position!.x);
});

it('keeps the save, wallet, hands and live fight untouched by repeated rehearsals', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'dohyo'), money: 12345, ring: { beaten: 1 } });
  const fight = await import('../src/fight');
  const state = fight.F;
  const read = () => {
    g.saveMod.save();
    const data = JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!);
    delete data.savedAt;
    return { data, fight: structuredClone(fight.F), wallet: { ...g.wallet }, back: g.player.back.n };
  };
  const before = read();
  const first = [fight.forecast(), fight.idleRate()];
  expect([fight.forecast(), fight.idleRate()]).toEqual(first);
  expect(fight.F).toBe(state);
  expect(read()).toEqual(before);
});

it('retains V7 first-bowl pricing when the player hands over a mixed stack', async () => {
  const { ring } = await import('./stage3Ring');
  const { g, at, plan, F } = await ring({ hands: { bowl: 1, mbowl: 1 }, ring: { beaten: 1 } });
  expect(g.player.back.items.map((m) => m.userData.mush)).toEqual([false, true]);
  at(plan.BAR_PAD);
  g.run(0.5);
  expect(g.player.back.count('bowl')).toBe(0);
  expect(F().stall).toEqual([false, false]);
});

it('F01 matches the numeric market every turn from pickup through delivery and recreates after teardown (F02)', async () => {
  const g = await loadGame({ tiles: bought('runner'), pile: 8 });
  const { createGame } = await import('../src/game');
  const { gameSession, Clock } = await import('../src/ecs/session');
  const { PlayerControlled, backpack } = await import('../src/ecs/crew');
  const { occupancy, Stack } = await import('../src/ecs/inventory');
  const { Wallet } = await import('../src/ecs/progress');
  const { Pose } = await import('../src/ecs/motion');
  const sim = createGame({ arrivalDelay: 100, fish: 8, runners: 1 });
  const r = g.runner.runners[0],
    other = sim.hires[0];
  const market = g.counters.C1;
  market.spawnT = 100;
  market.cash.put(g.items.newBill(31));
  g.player.teleport(market.cashPos.x, 0.15, market.cashPos.z);
  const { cargo, deposit } = await import('../src/ecs/inventory');
  deposit(sim.world, cargo(sim.world, 'bill', 31), sim.stores.walkCash);
  sim.teleport({ x: market.cashPos.x, y: 0.15, z: market.cashPos.z });
  const pack = backpack(other.entity);
  for (let i = 0; i < 330; i++) {
    g.game.tick(1 / 60);
    sim.tick(1 / 60);
    const pose = other.entity.get(Pose)!;
    const balance = sim.world.get(Wallet)!;
    expect([g.wallet.money, g.wallet.inFlight], 'wallet frame ' + i).toEqual([
      balance.money,
      balance.inFlight,
    ]);
    expect(
      [r.state, r.position!.x, r.position!.z, r.back.n, r.back.incoming, market.stock.n],
      'frame ' + i,
    ).toEqual([
      other.state,
      pose.x,
      pose.z,
      occupancy(pack),
      pack.get(Stack)!.inbound.length,
      occupancy(sim.stores.counter),
    ]);
  }
  expect(market.stock.n).toBe(8);
  expect(g.wallet.money).toBe(31);
  sim.stop();
  const old = g.wallet;
  gameSession().stop();
  const next = gameSession();
  // A stopped page cannot silently start a different game when a delayed frame runs.
  expect(next.world.query(PlayerControlled)).toHaveLength(0);
  expect(g.wallet).not.toBe(old);
  expect(g.wallet).toBe(next.world.get(Wallet));
  g.game.tick(1 / 60);
  expect(next.world.get(Clock)!.frame).toBe(0);
  next.stop();
  const replacement = createGame();
  expect(replacement.world.query(PlayerControlled)).toHaveLength(1);
  replacement.tick(1 / 60);
  expect(replacement.world.get(Clock)!.frame).toBe(1);
  replacement.stop();
});

it('F04 and F05 allow absent cargo views and keep a refused retirement atomic', async () => {
  const g = await loadGame();
  const { Holder, updFlights, itemHandle } = await import('../src/holder');
  const { gameWorld } = await import('../src/ecs/session');
  const { cargo, deposit, LocatedIn, Stack } = await import('../src/ecs/inventory');
  const w = gameWorld();
  const make = () => new Holder((i) => g.util.V(i, 0, 0), 3);
  const a = make(),
    b = make();
  const bag = cargo(w, 'rice');
  deposit(w, bag, a.entity);
  const old = g.items.newRice();
  b.put(old);
  expect(a.transfer(b, 0.25, 1)).toBe(true);
  expect([a.n, b.n, b.incoming]).toEqual([0, 2, 1]);
  expect(() => b.retire()).toThrow();
  expect([a.n, b.n, b.incoming]).toEqual([0, 2, 1]);
  expect(b.entity.get(Stack)!.landed).toEqual([itemHandle(old)]);
  expect(bag.targetFor(LocatedIn)).toBe(b.entity);
  b.layout();
  updFlights(0.3);
  expect(b.n).toBe(2);
  expect(b.incoming).toBe(0);
  expect(b.transfer(a, 0.1, 1)).toBe(true);
  const view = g.items.newRice();
  itemHandle(view, bag);
  updFlights(0.1);
  a.layout();
  expect(a.take()).toBe(view);
  const retired = b.entity;
  b.retire();
  expect(w.has(retired)).toBe(false);
});

it('F05 refuses retirement before any landed model or reserved bag changes', async () => {
  const g = await loadGame();
  const { Holder, updFlights } = await import('../src/holder');
  const stock = new Holder((i) => g.util.V(0, i, 0), 2);
  const landed = g.items.newRice(),
    incoming = g.items.newRice();
  stock.put(landed);
  stock.receive(incoming);
  expect(() => stock.retire()).toThrow(/pending/);
  expect(stock.items).toEqual([landed]);
  expect(stock.inbound).toEqual([incoming]);
  updFlights(1);
  expect(stock.items).toEqual([landed, incoming]);
  stock.retire();
  expect(landed.parent).toBeNull();
  expect(incoming.parent).toBeNull();
});

it('rejects duplicate or invalid till payments before allocation or overflow merge', async () => {
  const g = await loadGame();
  const { Holder } = await import('../src/holder');
  const { gameWorld } = await import('../src/ecs/session');
  const { cashValue, Cargo } = await import('../src/ecs/inventory');
  const till = new Holder(() => g.util.V(0, 0, 0), 1);
  const b = g.items.newBill(7);
  const before = gameWorld().query(Cargo).length;
  expect(till.receive(b, NaN)).toBe(false);
  expect(gameWorld().query(Cargo)).toHaveLength(before);
  till.put(b);
  expect(() => till.receiveBill(b, 0.1, 1, 0.2)).toThrow();
  expect(() => till.receiveBill(g.items.newBill(15), -1, 1, 0.2)).toThrow();
  expect(cashValue(till.entity)).toBe(7);
  const other = g.items.newBill(15);
  till.receiveBill(other, 0.1, 1, 0.2);
  expect(() => till.receiveBill(other, 0.1, 1, 0.2)).toThrow();
  expect(cashValue(till.entity)).toBe(22);
  const { itemHandle, updFlights } = await import('../src/holder');
  const next = g.items.newBill(7);
  itemHandle(next, itemHandle(b));
  expect(() => itemHandle(b)).toThrow();
  till.collect(
    () => g.util.V(1, 2, 3),
    () => {},
  );
  updFlights(0.25);
  expect(g.wallet.money).toBe(22);
  expect(till.put(next)).toBe(false);
  expect(() => itemHandle(next)).toThrow();
});

it('hands unbound goods and bills from the closed counter to the restaurant', async () => {
  const g = await loadGame();
  const { gameWorld } = await import('../src/ecs/session');
  const { cargo, deposit, LocatedIn } = await import('../src/ecs/inventory');
  const w = gameWorld(),
    fish = cargo(w, 'fish'),
    bill = cargo(w, 'bill', 19);
  deposit(w, fish, g.counters.C1.stock.entity);
  deposit(w, bill, g.counters.C1.cash.entity);
  g.restaurant.handOver(g.counters.marketLeftovers());
  expect(fish.targetFor(LocatedIn)).toBe(g.restaurant.fishTray.entity);
  expect(bill.targetFor(LocatedIn)).toBe(g.restaurant.register.entity);
});

it('rejects foreign and retired holders before creating stock', async () => {
  const g = await loadGame();
  const { Holder } = await import('../src/holder');
  const { gameWorld, startSession } = await import('../src/ecs/session');
  const { container, Cargo } = await import('../src/ecs/inventory');
  const other = startSession(),
    slot = () => g.util.V(0, 0, 0);
  expect(() => new Holder(slot, 0, container(other.world, 3))).toThrow();
  const h = new Holder(slot, 2);
  h.retire();
  const n = gameWorld().query(Cargo).length;
  expect(() => h.receiveCommittedBill(g.items.newBill(3), 0.25, 1)).toThrow();
  expect(gameWorld().query(Cargo)).toHaveLength(n);
  other.stop();
});

it('F03 ignores attached, detached and replacement mesh writes and accepts simulation teleports', async () => {
  const g = await loadGame();
  const { bindPosition } = await import('../src/actorView');
  const { Pose, teleport } = await import('../src/ecs/motion');
  const { gameSession } = await import('../src/ecs/session');
  const { Object3D } = await import('three');
  const actor = g.player.entity!,
    before = { ...actor.get(Pose)! };
  const old = g.player.g;
  old.position.x += 7;
  expect(actor.get(Pose)).toEqual(before);
  const next = new Object3D();
  bindPosition(actor, next);
  old.position.x += 8;
  next.position.set(8.5, -100, -120);
  expect(actor.get(Pose)).toEqual(before);
  teleport(gameSession(), actor, { x: 2, y: 0.15, z: 1 });
  expect(next.position.toArray()).toEqual([2, 0.15, 1]);
  expect(old.position.x).not.toBe(2);
});

it('rejects a foreign walker binding without installing traits or accessors', async () => {
  await loadGame();
  const { startSession } = await import('../src/ecs/session');
  const { Locomotion, Pose } = await import('../src/ecs/motion');
  const { bindWalker } = await import('../src/actorView');
  const { Object3D } = await import('three');
  const other = startSession(),
    e = other.world.spawn();
  const wrapper = { g: new Object3D(), h: 0, speed: 4, moving: false };
  expect(() => bindWalker(wrapper, e)).toThrow();
  expect(e.has(Locomotion) || e.has(Pose)).toBe(false);
  expect(Object.getOwnPropertyDescriptor(wrapper, 'h')!.get).toBeUndefined();
  other.stop();
});

it('reserves one actor per live object until replacement', async () => {
  const g = await loadGame({ tiles: bought('runner') });
  const { bindPosition } = await import('../src/actorView');
  const { Object3D } = await import('three');
  const runner = g.runner.runners[0];
  expect(() => bindPosition(runner.entity, g.player.g)).toThrow();
  const replacement = new Object3D();
  bindPosition(g.player.entity!, replacement);
  bindPosition(runner.entity, g.player.g);
  g.player.teleport(1, 0.15, 2);
  expect(replacement.position.toArray()).toEqual([1, 0.15, 2]);
  expect(g.player.g.position.toArray()).toEqual(runner.position!.toArray());
});

it('matches production and settlement at each checkpoint with the same player route and one order', async () => {
  const g = await loadGame({ tiles: bought('sushi') });
  const { createGame } = await import('../src/game');
  const { Wallet } = await import('../src/ecs/progress');
  const { Kitchen, kitchenStock } = await import('../src/ecs/service');
  const { occupancy } = await import('../src/ecs/inventory');
  const { backpack } = await import('../src/ecs/crew');
  const sim = createGame({ seed: 123 }),
    w = sim.world,
    s = sim.stores;
  const { sushi, sushiStock } = g.restaurant;
  sim.service.open();
  // Use the same seat and order on the two independent clocks.
  g.restaurant.dining.diner(1, 0);
  expect(sushi.diners[0].seat).toBe(sushi.seats[0]);
  expect(sushi.diners[0].want).toBe(1);
  sushi.spawnT = w.get(Kitchen)!.spawnT = 100;
  sim.service.diner(1, 0);
  const go = (x: number, z: number, ticks: number) => {
    g.player.teleport(x, 0.15, z);
    sim.teleport({ x, y: 0.15, z });
    for (let i = 0; i < ticks; i++) {
      g.game.tick(1 / 60);
      sim.tick(1 / 60);
    }
    expect(
      [g.stations.pile.n, g.player.back.n, sushiStock(), g.wallet.money, g.wallet.inFlight],
      x + ' / ' + z,
    ).toEqual([
      occupancy(s.pile),
      occupancy(backpack(sim.player)),
      kitchenStock(w, s.tray, s.pot, s.pass, s.register),
      w.get(Wallet)!.money,
      w.get(Wallet)!.inFlight,
    ]);
  };
  go(-4.5, -5.2, 1);
  go(0, 0, 115);
  go(2.1, -4.5, 35);
  go(2.6, 1.05, 40);
  go(-13.1, 1.45, 900);
  go(-2.6, 1.05, 45);
  go(0, 0, 100);
  go(0, 0, 2600);
  go(5, 13.7, 45);
  expect(g.wallet.money).toBe(300);
  sim.stop();
});

it('keeps delivering landed goods while a runner has no displayed walker', async () => {
  const g = await loadGame({ tiles: bought('runner'), pile: 3 });
  g.counters.C1.spawnT = 100;
  const walker = g.runner.runners.pop()!;
  walker.g.removeFromParent();
  g.run(12);
  expect(g.stations.pile.n).toBe(0);
  expect(g.counters.C1.stock.n).toBe(3);
});
