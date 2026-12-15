// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { createGame } from '../src/game';
import { checkInventory } from '../src/ecs/inventory';
import { Clock } from '../src/ecs/session';
import { Pose } from '../src/ecs/motion';

it.each([1, 2, 3])('replays stage %i with no browser, host randomness or shared session cursor', (stage) => {
  expect(typeof window).toBe('undefined');
  const ids =
    stage === 1
      ? ['runner', 'turret']
      : stage === 2
        ? ['sushi', 'paddy', 'farmer', 'porter', 'tables']
        : ['sushi', 'dohyo'];
  const snapshot = {
    v: 7,
    money: 8000,
    level: stage === 3 ? 1 : 0,
    tiles: ids.map((id) => ({ id, done: true })),
    pile: 9,
    fish: 9,
    rice: 8,
    field: 16,
    fugu: 2,
    ring: { beaten: 1, hires: { washer: true, salter: true } },
  };
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    throw Error('Unexpected global RNG');
  });
  const open = (seed: number) => createGame({ snapshot, seed });
  try {
    const a = open(54),
      b = open(54),
      other = open(86);
    try {
      const retiredClock = other.world.get(Clock)!;
      for (let t = 0; t < 600; t++) {
        const dt = [1 / 30, 1 / 60, 0, 0.05][t % 4];
        if (t % 100 === 0) {
          const p = stage === 3 ? { x: 5, z: 3, y: a.layout.CELLAR_Y } : { x: -4.5, z: -5.2, y: 0.15 };
          a.teleport(p);
          b.teleport(p);
        }
        a.tick(dt);
        if (t === 299) other.stop();
        else if (t < 299) other.tick(0.05);
        b.tick(dt);
        if (t % 30 === 29) {
          checkInventory(a.world);
          checkInventory(b.world);
          expect(a.player.get(Pose)).toEqual(b.player.get(Pose));
          expect(a.snapshot(t), 'tick ' + t).toEqual(b.snapshot(t));
        }
      }
      // A late animation tick is ignored. Explicit commands on a retired handle fail.
      const last = retiredClock.frame;
      other.tick(1 / 30);
      expect(retiredClock.frame).toBe(last);
      expect(other.active).toBe(false);
      expect(() => other.intent({ x: 1, z: 0 })).toThrow();
      const restored = createGame({ snapshot: a.snapshot(601), seed: 54 });
      try {
        a.stop();
        restored.tick(1 / 60);
        b.tick(1 / 60);
        checkInventory(restored.world);
        checkInventory(b.world);
      } finally {
        restored.stop();
      }
    } finally {
      a.stop();
      b.stop();
      other.stop();
    }
  } finally {
    random.mockRestore();
  }
});

it.each([false, true])('respects the garden statue footprint with Korki purchased = %s', (owned) => {
  const ids = owned ? ['sushi', 'korki'] : ['sushi'];
  const game = createGame({ snapshot: { v: 7, tiles: ids.map((id) => ({ id, done: true })) } });
  try {
    game.teleport({ x: -6.6, y: 0, z: 18.8 });
    game.tick(1 / 60);
    expect(game.player.get(Pose)!.z).toBeCloseTo(owned ? 19.5 : 18.8);
  } finally {
    game.stop();
  }
});
