// Frozen b0d14420 observations. Compare every byte, including random draw counts and save projections.
import { createHash } from 'node:crypto';
import golden from './ecsGolden.json';
function compare(path, body) {
  const key = path.slice(3);
  expect(createHash('sha256').update(body).digest('hex'), key).toBe(golden[key]);
}
import { it, expect } from 'vitest';
import { loadGame, bought } from './helpers';

const dt = 1 / 60;
function record(name, value) {
  compare('../' + name + '.json', JSON.stringify(value, null, 2));
}
it('snapshot while a fish is in the air, then once carried', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'runner'), pile: 3 });
  const r = g.runner.runners[0];
  let frame = 0;
  const observations = [];
  for (let i = 0; i < 2; i++) {
    while ((i === 0 ? r.back.incoming === 0 : r.back.items.length < 3) && frame < 180) {
      g.game.tick(dt);
      frame++;
    }
    g.saveMod.save();
    const raw = localStorage.getItem('floe-market-v1');
    const stored = JSON.parse(raw);
    observations.push({
      frame,
      source: g.stations.pile.n,
      inbound: r.back.incoming,
      landed: r.back.items.length,
      savePile: stored.pile,
      savedVersion: stored.v,
      raw,
    });
  }
  for (const o of observations) {
    const loaded = await loadGame(o.raw);
    Object.assign(o, { reloadPile: loaded.stations.pile.n, reloadRunners: loaded.runner.runners.length });
    delete o.raw;
  }
  record('fish-save', observations);
  expect(observations[0].inbound).toBeGreaterThan(0);
  expect(observations[1].landed).toBe(3);
});
it('three runners compete for the remaining rice slots', async () => {
  const g = await loadGame({
    tiles: bought('sushi', 'runner', 'runner2', 'runner3', 'paddy', 'farmer'),
    field: 16,
    fish: 48,
    rice: 40,
  });
  const states = [];
  for (let frame = 1; frame <= 3; frame++) {
    g.game.tick(dt);
    states.push({
      frame,
      stack: g.rice.fieldStack.n,
      pot: g.restaurant.ricePot.n,
      fish: g.restaurant.fishTray.n,
      crew: g.runner.runners.map((r) => [r.i, r.state, r.bags]),
    });
  }
  record('reservation', states);
  expect(g.runner.runners.length).toBe(3);
});
it('watch a partial fish load leave the pile and finish delivery', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'runner'), pile: 3 });
  const r = g.runner.runners[0],
    events = [];
  let previous = '';
  for (let frame = 1; frame <= 1200; frame++) {
    g.game.tick(dt);
    const state = [
      r.state,
      g.stations.pile.n,
      r.back.incoming,
      r.back.items.length,
      g.restaurant.fishTray.n,
      g.restaurant.fishTray.items.length,
    ];
    if (JSON.stringify(state) !== previous) events.push([frame, ...state]);
    previous = JSON.stringify(state);
    if (g.restaurant.fishTray.items.length === 3) break;
  }
  record('partial-fish', {
    columns: ['frame', 'state', 'source', 'inbound', 'onBack', 'trayTotal', 'trayLanded'],
    events,
  });
  expect(g.restaurant.fishTray.items.length).toBe(3);
});
it('snapshot rice as it moves from the stack to the runner', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'runner', 'paddy', 'farmer'), field: 16, fish: 48, rice: 0 });
  const r = g.runner.runners[0],
    observations = [];
  let frame = 0;
  for (let i = 0; i < 2; i++) {
    while ((i === 0 ? r.back.incoming === 0 : r.back.items.length < 8) && frame < 1800) {
      g.game.tick(dt);
      frame++;
    }
    g.saveMod.save();
    const raw = localStorage.getItem('floe-market-v1');
    const stored = JSON.parse(raw);
    observations.push({
      frame,
      source: g.rice.fieldStack.n,
      fieldWithPorter: g.rice.riceInField(),
      inbound: r.back.incoming,
      landed: r.back.items.length,
      saveField: stored.field,
      savedVersion: stored.v,
      raw,
    });
  }
  for (const o of observations) {
    const loaded = await loadGame(o.raw);
    Object.assign(o, { reloadField: loaded.rice.fieldStack.n, reloadRunners: loaded.runner.runners.length });
    delete o.raw;
  }
  record('rice-save', observations);
  expect(observations[0].inbound).toBeGreaterThan(0);
  expect(observations[1].landed).toBe(8);
});
