// Characterization at a38ca59. setup.ts seeds each fresh run with 1.
import { expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const dt = 1 / 60;

it('takes the same partial fish delivery, down to the tick each item lands', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'runner'), pile: 3 });
  const { back } = g.runner.runners[0], tray = g.restaurant.fishTray;
  const events: (string | number)[][] = [];
  for (let frame = 1; frame <= 195; frame++) {
    g.game.tick(dt);
    const row = [g.runner.runners[0].state, g.stations.pile.n, back.incoming, back.items.length, tray.n, tray.items.length];
    const last = events[events.length - 1];
    if (!last || row.some((value, i) => value !== last[i + 1])) events.push([frame, ...row]);
  }
  // Tick, activity, pile, incoming to worker, landed on worker, tray total, landed on tray.
  expect(events).toEqual([
    [1, 'load', 3, 0, 0, 0, 0],
    [2, 'load', 2, 1, 0, 0, 0],
    [7, 'load', 1, 2, 0, 0, 0],
    [12, 'load', 0, 3, 0, 0, 0],
    [17, 'load', 0, 2, 1, 0, 0],
    [22, 'load', 0, 1, 2, 0, 0],
    [27, 'load', 0, 0, 3, 0, 0],
    [84, 'toTarget', 0, 0, 3, 0, 0],
    [169, 'unload', 0, 0, 3, 0, 0],
    [170, 'unload', 0, 0, 2, 1, 0],
    [175, 'unload', 0, 0, 1, 2, 0],
    [180, 'toPile', 0, 0, 0, 3, 0],
    [185, 'toPile', 0, 0, 0, 3, 1],
    [190, 'toPile', 0, 0, 0, 3, 2],
    [195, 'toPile', 0, 0, 0, 3, 3],
  ]);
});

it('lets later hires see the first rice reservation immediately', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'runner', 'runner2', 'runner3', 'paddy', 'farmer'), field: 16, fish: 48, rice: 40 });
  for (let frame = 1; frame <= 3; frame++) {
    g.game.tick(dt);
    expect([g.rice.fieldStack.n, g.restaurant.ricePot.n, g.restaurant.fishTray.n]).toEqual([16, 39, 47]);
    expect(g.runner.runners.map(r => [r.i, r.state, r.bags])).toEqual([
      frame === 1 ? [0, 'load', 0] : [0, 'toStack', 8], [1, 'load', 0], [2, 'load', 0],
    ]);
  }
});

it('keeps the same live runner, person and loaded backpack when the counters close', async () => {
  const g = await loadGame({ tiles: bought('runner', 'runner2') });
  const crew = g.runner.runners, runner = crew[1], { back, g: person } = runner;
  back.put(g.items.newFillet());
  g.runUntil(() => runner.state === 'unload');
  g.unlocks.applyUnlock('sushi');
  g.game.tick(dt);
  expect(g.runner.runners).toBe(crew);
  expect(crew[1]).toBe(runner);
  expect(runner.g).toBe(person);
  expect(runner.back).toBe(back);
  expect(runner.target?.stock).toBe(g.restaurant.fishTray);
  expect(runner.state).toBe('toTarget');
  g.runUntil(() => g.restaurant.fishTray.items.length === 1);
});

// Known v7 defect: a pickup in flight is missing on reload. Track it separately from migration regressions.
it.each([
  { stock: 'pile', pickup: 2, landed: 27, total: 3, load: 3 },
  { stock: 'field', pickup: 387, landed: 437, total: 16, load: 8 },
] as const)('characterizes v7 $stock saves during pickup and after landing', async ({ stock, pickup, landed, total, load }) => {
  const g = await loadGame(stock === 'pile'
    ? { tiles: bought('sushi', 'runner'), pile: total }
    : { tiles: bought('sushi', 'runner', 'paddy', 'farmer'), field: total, fish: 48, rice: 0 });
  const { back } = g.runner.runners[0];
  const saves: string[] = [];
  for (let frame = 1; frame <= landed; frame++) {
    g.game.tick(dt);
    if (frame !== pickup && frame !== landed) continue;
    expect([back.incoming, back.items.length]).toEqual(frame === pickup ? [1, 0] : [0, load]);
    const source = stock === 'pile' ? g.stations.pile.n : g.rice.fieldStack.n;
    expect(source + back.n).toBe(total);
    g.saveMod.save();
    saves.push(localStorage.getItem(g.saveMod.SAVE_KEY)!);
  }
  for (const [i, raw] of saves.entries()) {
    const count = i === 0 ? total - 1 : total;
    expect(JSON.parse(raw)).toMatchObject({ v: 7, [stock]: count });
    const restored = await loadGame(raw);
    expect(restored.runner.runners).toHaveLength(1);
    expect(stock === 'pile' ? restored.stations.pile.n : restored.rice.fieldStack.n).toBe(count);
  }
}, 30_000);
