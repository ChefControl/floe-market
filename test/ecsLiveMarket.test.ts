import { expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const dt = 1 / 60;
it('uses live orders and passing drivers at the crosswalk in both hosts', async () => {
  const g = await loadGame({ tiles: bought('sled'), c1: 12, c2: 18 });
  const { createGame } = await import('../src/game');
  const { gameWorld } = await import('../src/ecs/session');
  const { Traveller, Driver } = await import('../src/ecs/traffic');
  const { Order } = await import('../src/ecs/service');
  const { Pose } = await import('../src/ecs/motion');
  const { Reviews } = await import('../src/ecs/progress');
  const w = gameWorld();
  g.saveMod.save();
  const game = createGame({ snapshot: JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!), seed: 1 });
  const read = (world: typeof w) =>
    world
      .query(Traveller)
      .map((e) => {
        const { x, z } = e.get(Pose)!,
          { want, got, held, wait } = e.get(Order)!;
        return [e.get(Traveller)!.key, x, z, want, got, held, wait, e.get(Driver)?.step];
      })
      .sort();
  try {
    g.player.teleport(10.4, 0.15, 6.05);
    game.teleport({ x: 10.4, y: 0.15, z: 6.05 });
    let passing = false;
    for (let i = 0; i < 1800; i++) {
      g.game.tick(dt);
      game.tick(dt);
      if (i % 30 === 0) {
        expect(read(w), 'traffic at ' + i).toEqual(read(game.world));
        expect(g.player.position!.x).toBe(game.player.get(Pose)!.x);
        if (w.query(Driver).some((e) => e.get(Order)!.want === 0)) passing = true;
      }
    }
    expect(passing).toBe(true);
    expect(g.player.position!.x).toBeCloseTo(11.55);
    expect(w.get(Reviews)!.length).toBeGreaterThan(0);
    expect(w.get(Reviews)).toEqual(game.world.get(Reviews));
  } finally {
    game.stop();
  }
});

it('runs live kitchen service with missing staff views and matches the standalone simulation', async () => {
  const g = await loadGame({
    tiles: bought('sushi', 'seats', 'chef', 'tables', 'kiosk'),
    fish: 23,
    rice: 20,
    plates: 18,
  });
  const { createGame } = await import('../src/game');
  const { gameWorld } = await import('../src/ecs/session');
  const { Preparation, Dining, Waiting, kitchenStock } = await import('../src/ecs/service');
  const { Reviews } = await import('../src/ecs/progress');
  const w = gameWorld();
  g.saveMod.save();
  const game = createGame({ snapshot: JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!), seed: 1 });
  const { sushi, sushiStock } = g.restaurant;
  const { waiters } = await import('../src/garden');
  const read = (world: typeof w) => ({
    meals: world
      .query(Dining)
      .map((e) => {
        const { want, bill, wait, state, coming } = e.get(Dining)!;
        return [want, bill, wait, state, coming];
      })
      .sort(),
    chefs: world.query(Preparation).map((e) => e.get(Preparation)!.state),
    waiters: world.query(Waiting).map((e) => e.get(Waiting)!.state),
    reviews: world.get(Reviews),
  });
  try {
    sushi.chefs.length = 0;
    waiters.length = 0;
    const s = game.stores;
    for (let i = 0; i < 3000; i++) {
      if (i === 250) sushi.diners.length = 0;
      g.game.tick(dt);
      game.tick(dt);
      if (i % 30 === 0) {
        expect(read(w), 'dining at ' + i).toEqual(read(game.world));
        expect(sushiStock()).toEqual(kitchenStock(game.world, s.tray, s.pot, s.pass, s.register));
      }
    }
    expect(sushiStock().cash).toBeGreaterThan(0);
    expect(sushiStock().fish).toBeLessThan(23);
  } finally {
    game.stop();
  }
});

it('grows and harvests terraces and delivers through the farm door without browser crop lists', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'paddy', 'plot2', 'farmer', 'porter'), field: 5 });
  const { createGame } = await import('../src/game');
  const { gameWorld } = await import('../src/ecs/session');
  const { Farmer, Crop, RicePorter, PorterTrip } = await import('../src/ecs/farm');
  const { Pose } = await import('../src/ecs/motion');
  const { occupancy } = await import('../src/ecs/inventory');
  const { backpack } = await import('../src/ecs/crew');
  const w = gameWorld();
  g.saveMod.save();
  const game = createGame({ snapshot: JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!), seed: 1 });
  const read = (world: typeof w) => {
    const farmer = world.query(Farmer)[0],
      porter = world.query(RicePorter)[0];
    return {
      plants: world
        .query(Crop)
        .map((e) => {
          const { x, y, z, grow } = e.get(Crop)!;
          return [x, y, z, grow];
        })
        .sort(),
      farmer: [farmer.get(Pose), farmer.get(Farmer)!.state],
      porter: [porter.get(Pose), porter.get(PorterTrip)!.state, occupancy(backpack(porter))],
    };
  };
  try {
    g.rice.field.cells.length = 0;
    for (let i = 0; i < 1800; i++) {
      g.game.tick(dt);
      game.tick(dt);
      if (i % 60 === 0) {
        expect(read(w), 'terraces at ' + i).toEqual(read(game.world));
        expect(g.rice.fieldStack.n).toEqual(occupancy(game.stores.stack));
        expect(g.restaurant.ricePot.n).toEqual(occupancy(game.stores.pot));
      }
    }
    expect(w.query(Crop)).toHaveLength(36);
    expect(g.restaurant.ricePot.n).toBeGreaterThan(5);
  } finally {
    game.stop();
  }
});

it('moves fish and cash arriving late at either closed counter exactly once', async () => {
  const g = await loadGame({ tiles: bought('sushi') });
  const { createGame } = await import('../src/game');
  const { cargo, deposit, occupancy, Stack, Cargo } = await import('../src/ecs/inventory');
  g.saveMod.save();
  const game = createGame({ snapshot: JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!), seed: 1 });
  const { counter, sledCash, tray, register } = game.stores;
  try {
    expect(g.counters.C1.stock.receive(g.items.newFillet(), 1.25, 0.8)).toBe(true);
    expect(g.counters.SLED.cash.receive(g.items.newBill(13), 1.25, 0.8)).toBe(true);
    expect(deposit(game.world, cargo(game.world, 'fish'), counter, 1.25, 0.8)).toBe(true);
    expect(deposit(game.world, cargo(game.world, 'bill', 13), sledCash, 1.25, 0.8)).toBe(true);
    for (let i = 0; i < 150; i++) {
      g.game.tick(dt);
      game.tick(dt);
      if (i % 10 === 0) {
        expect(g.restaurant.register.n).toBe(occupancy(register));
        expect(g.restaurant.fishTray.n).toBe(occupancy(tray));
      }
    }
    expect([g.counters.C1.stock.n, g.counters.SLED.cash.n, occupancy(counter), occupancy(sledCash)]).toEqual([
      0, 0, 0, 0,
    ]);
    expect(register.get(Stack)!.landed.map((e) => e.get(Cargo)!.value)).toEqual([13]);
    expect(g.restaurant.register.all().map(g.items.billValue)).toEqual([13]);
    expect(g.restaurant.fishTray.n).toBe(1);
  } finally {
    game.stop();
  }
});
