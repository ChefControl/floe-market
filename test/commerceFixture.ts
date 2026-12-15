import type { createGame } from '../src/game';
import { Control, Pose } from '../src/ecs/motion';
import { Unlock } from '../src/ecs/personal';
import { position, shopPad } from '../src/ecs/commerce';
import catalogue from '../src/ecs/upgrades.json' with { type: 'json' };

// Fast-forward only the installment timer in fixture setup. The actual game
// still performs reach, price, availability, and all gameplay effects.
export function purchase(game: ReturnType<typeof createGame>, id: string, amount: number) {
  const def = catalogue.find((row) => row.id === id);
  const tile = game.world
    .query(Unlock)
    .find((e) => e.get(Unlock)!.key === id)
    ?.get(Unlock);
  if (!def || !tile || tile.done || !Number.isSafeInteger(amount) || amount <= 0) return false;
  const before = tile.paid;
  const prev = { ...game.player.get(Pose)! };
  const control = game.player.get(Control)!;
  const timer = control.tPay;
  try {
    if (def.stage === 3 && !def.gold) {
      if (amount < tile.cost) return false;
      game.teleport({ y: game.layout.CELLAR_Y, ...shopPad(game, 3) });
      return game.buyFromMenu(id);
    }
    const point = position(game, id);
    game.teleport({ x: point.x, z: point.z, y: point.y ?? 0.15 });
    game.intent({ x: 0, z: 0, buy: true });
    const count = Math.ceil(Math.min(amount, tile.cost - before) / Math.ceil(tile.cost / 45));
    control.tPay = -(count - 0.5) * 0.03;
    game.tick(0);
    return tile.paid > before || tile.done;
  } finally {
    game.intent({ x: 0, z: 0 });
    game.teleport(prev);
    control.tPay = timer;
  }
}
