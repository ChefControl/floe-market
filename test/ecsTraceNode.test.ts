// @vitest-environment node
import { it, expect } from 'vitest';
import { createGame } from '../src/game';
import { Kitchen } from '../src/ecs/service';
import { Pose } from '../src/ecs/motion';
import { trace, seed } from './ecsTrace';
import reference from './ecsDecisions.json' with { type: 'json' };
it.each([1, 2, 3])('checks the seeded Node trace in stage %i', (stage) => {
  expect(typeof document).toBe('undefined');
  const g = createGame({ seed, snapshot: reference[stage - 1].initial, arrivalDelay: 120 });
  g.world.get(Kitchen)!.spawnT = 120;
  try {
    trace(stage, {
      layout: g.layout,
      move: g.teleport,
      tick: g.tick,
      position: () => {
        const p = g.player.get(Pose)!;
        return [p.x, p.y, p.z];
      },
      read: () => g.snapshot(1234),
    });
  } finally {
    g.stop();
  }
});
