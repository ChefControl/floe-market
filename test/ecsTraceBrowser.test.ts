import { it, vi } from 'vitest';
import { loadGame, bought } from './helpers';
import { seeded } from './setup';
import { seed, trace } from './ecsTrace';
it.each([1, 2, 3])(
  'checks the seeded browser trace in stage %i',
  async (stage) => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(seed));
    const ids = stage === 1 ? ['runner'] : stage === 2 ? ['sushi'] : ['sushi', 'dohyo'];
    const g = await loadGame({
      tiles: bought(...ids),
      money: 3700,
      pile: stage === 1 ? 8 : 0,
      level: stage === 3 ? 1 : 0,
      fugu: 2,
      till: 0,
      ring: { quiet: true },
      learnt: [],
    });
    const { gameSession } = await import('../src/ecs/session');
    g.counters.C1.spawnT = g.restaurant.sushi.spawnT = 120;
    trace(stage, {
      layout: gameSession().layout,
      move: ({ x, y, z }) => {
        g.player.teleport(x, y, z);
      },
      tick: g.game.tick,
      position: () => g.player.position!.toArray(),
      read() {
        g.saveMod.save();
        return { ...JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!), savedAt: 1234 };
      },
    });
  },
  30000,
);
