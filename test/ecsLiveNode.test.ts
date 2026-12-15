// @vitest-environment node
import { expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { createGame } from '../src/game';
import { actorDefinitions } from '../src/ecs/crew';
import { Driver } from '../src/ecs/traffic';
import { Order } from '../src/ecs/service';
import { Pose } from '../src/ecs/motion';
import { Reviews } from '../src/ecs/progress';

it('loads the complete authored actor catalogue without bundler discovery', () => {
  const files = readdirSync('src/ecs/prefabs').filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(actorDefinitions.length);
  expect(new Set(actorDefinitions.map((d) => d.id)).size).toBe(files.length);
});

it('serves live orders and pushes a stopped player out of traffic without a browser', () => {
  const game = createGame({
    seed: 1,
    snapshot: { v: 7, tiles: [{ id: 'sled', done: true }], c1: 12, c2: 18 },
  });
  try {
    game.teleport({ x: 10.4, y: 0.15, z: 6.05 });
    let passing = false;
    for (let i = 0; i < 1800; i++) {
      game.tick(1 / 60);
      if (game.world.query(Driver).some((e) => e.get(Order)!.want === 0)) passing = true;
    }
    expect(passing).toBe(true);
    expect(game.player.get(Pose)!.x).toBeCloseTo(11.55);
    expect(game.world.get(Reviews)!.length).toBeGreaterThan(0);
  } finally {
    game.stop();
  }
});
