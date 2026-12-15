import { it, expect } from 'vitest';
import { loadGame, bought } from './helpers';

it.each([1, 2, 3])(
  'round trips every field from the browser into a new Node session in stage %i',
  async (n) => {
    const tiles =
      n === 1
        ? bought('runner', 'sled')
        : n === 2
          ? bought('sushi', 'farmer', 'paddy', 'tables', 'porter')
          : bought('sushi', 'dohyo');
    const g = await loadGame({ tiles, pile: 4, money: 1289, fish: 2, rice: 1, level: n === 3 ? 1 : 0 });
    const { createGame } = await import('../src/game');
    g.saveMod.save();
    const before = JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!);
    const h = createGame({ snapshot: before });
    try {
      expect(h.snapshot(before.savedAt)).toEqual(before);
    } finally {
      h.stop();
    }
  },
);

import catalogue from '../src/ecs/upgrades.json' with { type: 'json' };
it('keeps the saved order and starting cost and gates of every upgrade', async () => {
  const { unlocks } = await loadGame({});
  expect(
    unlocks.tiles.map((t) => ({
      id: t.id,
      cost: t.cost,
      stage: t.stage,
      needs: t.needs,
      stars: t.stars,
      line: t.line,
      everywhere: t.everywhere,
      always: t.always,
      gold: t.gold,
      shown: t.shown,
    })),
  ).toEqual(catalogue);
});
