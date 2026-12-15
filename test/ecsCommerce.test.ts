import { expect, it, vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

it('spends whole dollars after a Max monte win on an odd balance and keeps ticking', async () => {
  const g = await loadGame({
    tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'),
    fugu: 2,
    level: 1,
    reviews: Array(20).fill(5),
    money: 7351,
    ring: { beaten: 2, lines: { mush: { n: 1 } } },
  });
  const cellar = await import('../src/cellar');
  const { BOOTH_PADS } = await import('../src/cellarPlan');
  const monte = await import('../src/monteTable');
  const { PRESENT, presents } = await import('../src/presents');
  g.player.teleport(BOOTH_PADS.tommy.x, cellar.CY, BOOTH_PADS.tommy.z);
  g.run(0.2);
  g.play();
  document.querySelector<HTMLButtonElement>('#monte [data-stake="all"]')!.click();
  expect(monte.dealMonte(() => 0.5)).toBe(true);
  expect(g.wallet.money).toBe(0);
  g.runUntil(() => monte.monteNow()?.phase === 'pick', 20);
  expect(monte.pickMonte(monte.monteNow()!.round.queen)).toBe(true);
  expect(g.wallet.money).toBe(11026.5);
  g.runUntil(() => monte.monteNow() === null, 5);
  g.player.teleport(cellar.LADDER_PAD.x + 3, cellar.CY, cellar.LADDER_PAD.z);
  g.run(0.3);
  g.player.teleport(cellar.LADDER_PAD.x, cellar.CY, cellar.LADDER_PAD.z);
  g.run(1.5);
  expect(g.layout.level.down).toBe(false);
  // Skip the first 109 identical presents, leaving a whole purchase and a partial one.
  (await import('../src/wallet')).debit(10900);
  g.placePlayer(PRESENT.x, PRESENT.z);
  g.run(2);
  expect(presents.n).toBe(1);
  expect(PRESENT.paid).toBe(26);
  expect(g.wallet.money).toBe(0.5);
  g.wallet.money += 1;
  g.run(0.1);
  expect(PRESENT.paid).toBe(27);
  expect(g.wallet.money).toBe(0.5);
});

it('matches the live first installment, off-pad rejection and held input through the pack unlock', async () => {
  const g = await loadGame({ money: 900 });
  const { createGame } = await import('../src/game');
  const h = createGame({ money: 900 });
  const check = () => {
    const tile = g.unlocks.tiles.find((t) => t.id === 'pack')!;
    expect(h.snapshot(0).tiles.find((t) => t.id === 'pack')).toMatchObject({
      paid: tile.paid,
      done: tile.done,
    });
    expect(h.snapshot(0).money).toBe(g.wallet.money);
  };
  try {
    expect('purchase' in h).toBe(false);
    expect(g.shop.buyMod('fillets')).toBe(false);
    expect(h.buyMod('fillets')).toBe(false);
    g.press('e');
    h.intent({ x: 0, z: 0, buy: true });
    const tick = () => {
      g.game.tick(1 / 60);
      h.tick(1 / 60);
    };
    tick();
    expect(g.wallet.money).toBe(900);
    check();
    g.placePlayer(-1.3, 6);
    h.teleport({ x: -1.3, y: 0.15, z: 6 });
    tick();
    expect(g.wallet.money).toBe(899);
    check();
    for (let i = 0; i < 56; ++i) tick();
    check();
    expect(g.wallet.money).toBe(870);
    expect(g.player.back.cap).toBe(14);
  } finally {
    g.press('e', 'keyup');
    h.stop();
  }
});

it('keeps the whole pack purchase committed if a notification fails and cannot charge twice', async () => {
  const g = await loadGame({ money: 900 });
  const { charge } = await import('../src/ecs/personal');
  const { gameWorld } = await import('../src/ecs/session');
  const tile = g.unlocks.tiles.find((t) => t.id === 'pack')!;
  const complete = () => g.unlocks.applyUnlock('pack');
  expect(() =>
    charge(gameWorld(), tile, 30, () => {
      complete();
      throw Error('view failed');
    }),
  ).toThrow('view failed');
  expect(g.wallet.money).toBe(870);
  expect(tile).toMatchObject({ paid: 30, done: true });
  expect(g.player.back.cap).toBe(14);
  expect(() => charge(gameWorld(), tile, 30, complete)).toThrow();
  expect(g.wallet.money).toBe(870);
  const write = vi.spyOn(g.saveMod.deviceStore, 'write').mockReturnValue(false);
  g.saveMod.save();
  write.mockRestore();
  expect(g.wallet.money).toBe(870);
  g.saveMod.save();
  expect(JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!).money).toBe(870);
});

it.each([false, true])('matches the cellar transition clock with reducedMotion=%s', async (reducedMotion) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));
  try {
    const data = {
      tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI),
      fugu: 2,
      money: 1000123,
      reviews: Array(20).fill(5),
    };
    const g = await loadGame(data);
    const { createGame } = await import('../src/game');
    const { Control } = await import('../src/ecs/motion');
    g.saveMod.save();
    const h = createGame({ snapshot: JSON.parse(localStorage.getItem(g.saveMod.SAVE_KEY)!), reducedMotion });
    try {
      const t = g.unlocks.tiles.find((t) => t.id === 'dohyo')!;
      g.placePlayer(t.x, t.z);
      h.teleport({ x: t.x, y: 0.15, z: t.z });
      g.press('e');
      h.intent({ x: 0, z: 0, buy: true });
      let start = -1,
        cross = -1;
      for (let frame = 0; frame < 480; frame++) {
        g.game.tick(1 / 60);
        h.tick(1 / 60);
        expect(h.layout.level.down).toBe(g.layout.level.down);
        expect(h.player.get(Control)!.held).toBe(g.player.held);
        if (start === -1 && t.done) start = frame;
        if (cross === -1 && g.layout.level.down) cross = frame;
      }
      expect(start).toBeGreaterThan(0);
      expect(cross - start + 1).toBe(reducedMotion ? 34 : 103);
      expect(g.player.held).toBe(false);
      expect(h.snapshot(0).till).toBe(123);
    } finally {
      g.press('e', 'keyup');
      h.stop();
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
