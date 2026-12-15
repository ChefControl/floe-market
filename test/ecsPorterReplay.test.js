// Frozen b0d14420 observations. Compare every byte, including random draw counts and save projections.
import { createHash } from 'node:crypto';
import golden from './ecsGolden.json';
function compare(path, body) {
  const key = path.slice(3);
  expect(createHash('sha256').update(body).digest('hex'), key).toBe(golden[key]);
}
import { it, expect } from 'vitest';

import { bought, loadGame } from './helpers';

it('round trips a porter pickup before landing', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'paddy', 'porter'), field: 3 });
  g.game.tick(1 / 60);
  const p = g.rice.porter;
  const during = { field: g.rice.fieldStack.n, inbound: p.back.incoming, landed: p.back.items.length };
  g.saveMod.save();
  const raw = localStorage.getItem(g.saveMod.SAVE_KEY);
  const h = await loadGame(raw);
  const result = { during, saved: JSON.parse(raw).field, restored: h.rice.fieldStack.n };
  compare('../pickup.json', JSON.stringify(result));
  expect(result.restored).toBe(3);
});
for (const porter of [false, true])
  it('follows a contested delivery with porter ' + porter, async () => {
    const g = await loadGame({
      tiles: bought('sushi', 'runner', 'runner2', 'runner3', 'paddy', 'farmer', ...(porter ? ['porter'] : [])),
      field: 16,
      fish: 48,
      rice: 40,
    });
    const rows = [];
    for (let tick = 1; tick <= 1200; tick++) {
      g.game.tick(1 / 60);
      const p = g.rice.porter;
      const stock = (h) => [h.items.length, h.incoming];
      rows.push({
        tick,
        stack: stock(g.rice.fieldStack),
        pot: stock(g.restaurant.ricePot),
        runner: g.runner.runners.map((r) => [r.state, r.bags, ...stock(r.back)]),
        porter: p ? [p.state, ...stock(p.back)] : null,
      });
    }
    compare('../run-' + porter + '.json', JSON.stringify(rows));
  });
