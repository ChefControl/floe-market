import { expect, it } from 'vitest';
import { loadGame, bought, MARKET, FLOE_SUSHI } from './helpers';

// Normal browser traffic and real scene adapters, including concurrent flights and worker decisions.
it.each([1, 2, 3])(
  'maintains every stock index and single-owner relation through 600 live ticks in stage %i',
  async (stage) => {
    const ids = [...MARKET, ...(stage > 1 ? ['sushi', ...FLOE_SUSHI] : []), ...(stage === 3 ? ['dohyo'] : [])];
    const g = await loadGame({
      tiles: bought(...ids),
      money: 2500,
      pile: 16,
      ...(stage > 1 ? { fish: 18, rice: 15, field: 16 } : {}),
      ...(stage === 3 ? { level: 1, fugu: 2, hands: { bowl: 1, mbowl: 1 }, ring: { beaten: 1 } } : {}),
    });
    const { gameWorld, Clock } = await import('../src/ecs/session');
    const { checkInventory, CarriesPack } = await import('../src/ecs/inventory');
    const { SeatedAt } = await import('../src/ecs/service');
    const { PlayerControlled } = await import('../src/ecs/crew');
    const w = gameWorld(),
      initial = w.get(Clock)!.frame;
    for (let t = 1; t <= 600; t++) {
      g.game.tick(1 / 60);
      checkInventory(w);
      for (const relation of [SeatedAt, CarriesPack]) {
        const owners = w.query(relation('*'));
        if (new Set(owners.map((e) => e.targetFor(relation))).size !== owners.length)
          throw Error('Duplicate assignment at tick ' + t);
      }
    }
    expect(w.get(Clock)!.frame - initial).toBe(600);
    expect(w.query(PlayerControlled)).toHaveLength(1);
    expect(g.layout.stage.n).toBe(stage);
    g.saveMod.save();
    const saved = JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!);
    expect(Object.keys(saved)).toHaveLength(33);
    const { createGame } = await import('../src/game');
    const next = createGame({ snapshot: saved });
    try {
      next.tick(1 / 60);
      checkInventory(next.world);
      expect(next.snapshot(1).level).toBe(saved.level);
    } finally {
      next.stop();
    }
  },
);

// Keep arrivals outside the measured route. Real arrivals are covered separately above.
// Both drivers receive the same positions, step sequence, initial V7 state and fixed time.
it.each([1, 2, 3])('matches the full save at every decision in stage %i', async (stage) => {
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
  const { createGame } = await import('../src/game');
  const { gameWorld } = await import('../src/ecs/session');

  const { Kitchen } = await import('../src/ecs/service');
  const { cellarPlan } = await import('../src/ecs/cellarPlan');
  const { checkInventory } = await import('../src/ecs/inventory');
  const { Pose } = await import('../src/ecs/motion');
  const read = () => {
    g.saveMod.save();
    return JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!);
  };
  const initial = read();
  const h = createGame({ seed: 1, snapshot: initial, arrivalDelay: 120 });
  g.counters.C1.spawnT = 120;
  g.restaurant.sushi.spawnT = h.world.get(Kitchen)!.spawnT = 120;
  const pad = cellarPlan(h.layout);
  const route =
    stage === 1
      ? [
          { x: -1.5, z: -2 },
          { x: -4.5, z: -5.2 },
          { x: 0, z: 0 },
          { x: 2.1, z: -3.9 },
        ]
      : stage === 2
        ? [
            { x: -4.5, z: -5.2 },
            { x: 0, z: 0 },
            { x: 2.1, z: -3.9 },
            { x: 2.6, z: 1.05 },
          ]
        : [pad.BIN_PADS.rice, pad.machinePad('rice', 0, 1), pad.BIN_PADS.fish, pad.machinePad('fish', 0, 1)];
  const prefix = [];
  try {
    expect(h.snapshot(initial.savedAt)).toEqual(initial);
    for (const { x, z } of route) {
      const y = stage === 3 ? h.layout.CELLAR_Y : 0.15;
      g.player.teleport(x, y, z);
      h.teleport({ x, y, z });
      prefix.push({ x, y, z });
      for (let t = 0; t < 150; t++) {
        const dt = [1 / 30, 1 / 60, 0, 1 / 60][t % 4];
        g.game.tick(dt);
        h.tick(dt);
        if (t !== 0 && t !== 14 && t !== 59 && t !== 149) continue;
        const snapshot = read();
        const label = JSON.stringify({ stage, prefix, t });
        checkInventory(h.world);
        checkInventory(gameWorld());
        const p = h.player.get(Pose)!;
        expect([p.x, p.y, p.z], label).toEqual(g.player.position!.toArray());
        expect(h.snapshot(snapshot.savedAt), label).toEqual(snapshot);
      }
    }
  } finally {
    h.stop();
  }
});
