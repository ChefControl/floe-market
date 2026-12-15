// @vitest-environment node
import { seedBill } from './seedBill';
import { expect, it } from 'vitest';
import { Clock } from '../src/ecs/session';
import { PlayerControlled } from '../src/ecs/crew';
import { occupancy, Transit } from '../src/ecs/inventory';
import { Wallet } from '../src/ecs/progress';

it('F01 runs market turns, flights, delivery and settlement in plain Node', async () => {
  const { createGame } = await import('../src/game');
  expect(typeof document).toBe('undefined');
  for (const step of [[1 / 30], [1 / 60], [0, 0.05, 1 / 60]]) {
    const game = createGame({ arrivalDelay: 100, fish: 3, runners: 1 });
    seedBill(game, 31);
    for (let i = 0; i < 540; i++) game.tick(step[i % step.length]);
    expect(occupancy(game.stores.pile)).toBe(0);
    expect(occupancy(game.stores.counter)).toBe(3);
    expect(game.world.get(Wallet)).toMatchObject({ money: 31, inFlight: 0 });
    game.stop();
  }
});

it('F02 interleaves, stops mid-flight and restarts without replacing modules', async () => {
  const { createGame } = await import('../src/game');
  const a = createGame({ arrivalDelay: 100, fish: 2, runners: 1, seed: 11 });
  const b = createGame({ arrivalDelay: 100, fish: 5, runners: 1, seed: 17 });
  const late = a.guard(() => {
    throw Error('late callback');
  });
  expect('systems' in a).toBe(false);
  const draws = [a.random(), a.random()];
  expect(b.random()).not.toBe(draws[0]);
  a.intent({ x: 1, z: 0 });
  seedBill(a, 31);
  seedBill(b, 17);
  a.tick(1 / 30);
  b.tick(1 / 60);
  expect(a.world.get(Transit)!.order.length).toBeGreaterThan(0);
  a.stop();
  a.stop();
  late();
  a.tick(1);
  const c = createGame({ seed: 11 });
  expect([c.random(), c.random()]).toEqual(draws);
  expect(() => a.intent({ x: 1, z: 0 })).toThrow();
  expect(() => a.random()).toThrow();
  c.tick(1 / 30);
  for (let i = 0; i < 540; i++) b.tick(1 / 60);
  expect(b.world.get(Wallet)!.money).toBe(17);
  expect(occupancy(b.stores.counter)).toBe(5);
  expect(c.world.get(Clock)!.frame).toBe(1);
  expect(c.world.query(PlayerControlled)).toHaveLength(1);
  expect(c.world.get(Wallet)!.money).toBe(0);
  c.stop();
  b.stop();
});

it('rejects a foreign, retired or incomplete actor before moving or touching either session', async () => {
  const { createGame } = await import('../src/game');
  const { Pose, movePlayer, teleport } = await import('../src/ecs/motion');
  const { Tipsy } = await import('../src/ecs/progress');
  const a = createGame(),
    b = createGame();
  const initial = { ...b.player.get(Pose)! };
  const tipsy = a.world.get(Tipsy)!;
  tipsy.t = 4;
  const step = (e: typeof b.player) => movePlayer(a, e, 0.04, { x: 1, z: 0 });
  expect(() => step(b.player)).toThrow();
  expect(() => step(a.world.spawn(Pose))).toThrow();
  expect(() => teleport(a, b.player, { x: 4, z: 4, y: 0 })).toThrow();
  expect(b.player.get(Pose)).toEqual(initial);
  expect(tipsy.t).toBe(4);
  a.stop();
  expect(() => step(b.player)).toThrow();
  b.stop();
});

it('keeps more than 16 sessions independent, reuses stopped slots, and pauses without advancing clocks', async () => {
  const { createGame } = await import('../src/game');
  const games = Array.from({ length: 24 }, (_, i) => createGame({ money: i, seed: i }));
  try {
    for (const [i, g] of games.entries()) {
      expect(g.world.get(Wallet)!.money).toBe(i);
      expect(g.world.has(games[(i + 1) % games.length].player)).toBe(false);
      expect(g).not.toHaveProperty('collect');
      g.paused = true;
      g.tick(1);
      expect(g.world.get(Clock)!.frame).toBe(0);
      g.paused = false;
      g.tick(1 / 60);
      expect(g.world.get(Clock)!.frame).toBe(1);
    }
  } finally {
    games.forEach((g) => g.stop());
  }
});
