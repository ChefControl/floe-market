// The original saves and per-frame runner states stay frozen. Reproduce the restaurant's
// historical demand without coupling this test to the number of decorative Math.random calls.
import inputs from './ecsDiningInputs.json';
import { createHash } from 'node:crypto';
import golden from './ecsGolden.json';
function compare(path, body) {
  const key = path.slice(3);
  expect(createHash('sha256').update(body).digest('hex'), key).toBe(golden[key]);
}
import { it, expect } from 'vitest';
import { loadGame, bought, MARKET, FLOE_SUSHI } from './helpers';

const tracks = [[1 / 60], [1 / 30], [0, 0.016, 0.05, 1 / 60, 0.025, 0.001, 0.031]];
function observe(g) {
  const { C1, SLED } = g.counters,
    { fishTray, ricePot } = g.restaurant;
  const spots = [g.stations.pile, C1.stock, SLED.stock, fishTray, ricePot, g.rice.fieldStack];
  const sample = () => [
    g.runner.runners.map((r) => [
      r.i,
      r.state,
      r.bags,
      r.wait,
      r.t,
      r.speed,
      r.moving,
      r.h,
      r.g.position.toArray(),
      r.back.n,
      r.back.incoming,
      r.back.items.map((x) => x.userData.kind),
      r.target ? spots.indexOf(r.target.stock) : -1,
      r.path.map((pt) => [pt.x, pt.z]),
    ]),
    spots.map((t) => [t.n, t.incoming]),
    g.runner.runnersLoad(),
    g.runner.runnersRice(),
  ];
  return sample;
}
async function loadRoute(name, save) {
  const tape = inputs[name];
  let cursor = 0;
  const g = await loadGame(save, {
    diningDraw() {
      if (cursor >= tape.length) throw Error(name + ' exhausted dining inputs');
      return tape[cursor++];
    },
  });
  return { g, w: watch(g, name, () => expect(cursor).toBe(tape.length)) };
}
function watch(g, name, verifyDraws) {
  const sample = observe(g),
    h = createHash('sha256'),
    states = new Set(),
    samples = [];
  let frames = 0;
  return {
    step(dt) {
      g.game.tick(dt);
      const snap = sample();
      h.update(JSON.stringify(snap));
      for (const r of g.runner.runners) states.add(r.state + (r.bags < 0 ? '-return' : ''));
      if (++frames % 180 === 0) {
        g.saveMod.save();
        const { savedAt, ...state } = JSON.parse(localStorage.getItem('floe-market-v1'));
        h.update(JSON.stringify(state));
        samples.push([frames, state.pile, state.field, state.fish, state.rice]);
      }
    },
    done() {
      const result = {
        name,
        frames,
        states: [...states],
        samples,
        hash: h.digest('hex'),
      };
      verifyDraws();
      compare('../' + name + '.json', JSON.stringify(result));
    },
  };
}
for (let n = 1; n <= 3; n++)
  for (let k = 0; k < 3; k++)
    it('crew' + n + 'clock' + k, async () => {
      const ids = ['runner', 'runner2', 'runner3'].slice(0, n);
      const { g, w } = await loadRoute('crew' + n + 'clock' + k, {
        tiles: bought(...ids, 'sled'), c1: 0, c2: 0, pile: 36, money: 1e8,
      });
      expect(g.runner.runners.length).toBe(n);
      const steps = tracks[k];
      for (let i = 0; i < 960; i++) {
        if (i === 30) g.buyAtShop('training');
        if (i === 110) {
          g.unlocks.applyUnlock('sushi');
          g.unlocks.applyUnlock('paddy');
          g.unlocks.applyUnlock('farmer');
          for (let j = 0; j < 20; j++) g.rice.fieldStack.put(g.items.newRice());
        }
        if (i === 145) {
          // This replay deliberately injects a level during the stage transition.
          g.economy.mods.crew++;
          g.wallet.money -= g.economy.MOD.crew.cost;
        }
        w.step(steps[i % steps.length]);
      }
      w.done();
    });
for (const rice of [false, true])
  it('blocked return ' + rice, async () => {
    const { g, w } = await loadRoute(rice ? 'blockedRice' : 'blockedFish', {
      tiles: bought('runner', 'sushi', 'paddy', 'farmer'),
      pile: rice ? 0 : 8,
      fish: rice ? 48 : 0,
      field: rice ? 16 : 0,
      rice: 0,
    });
    const r = g.runner.runners[0];
    const src = rice ? g.rice.fieldStack : g.stations.pile,
      dest = rice ? g.restaurant.ricePot : g.restaurant.fishTray;
    let blocked = false,
      returning = false;
    for (let i = 0; i < 2200; i++) {
      if (r.state === (rice ? 'toRice' : 'toTarget')) blocked = true;
      if (blocked) {
        while (dest.hasRoom()) dest.put(rice ? g.items.newRice() : g.items.newFillet());
        if (!rice) while (g.rice.fieldStack.n < 10) g.rice.fieldStack.put(g.items.newRice());
        if (r.bags < 0) {
          returning = true;
          while (src.hasRoom()) src.put(rice ? g.items.newRice() : g.items.newFillet());
        }
      }
      w.step(1 / 60);
      if (returning && r.back.n === 0) break;
    }
    w.done();
    expect(returning).toBe(true);
    expect(r.back.n).toBe(0);
  });
for (const mode of ['pause', 'headless', 'offer', 'cellar'])
  it('freeze ' + mode, async () => {
    const { g, w } = await loadRoute(mode, {
      tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, ...(mode === 'cellar' ? ['dohyo'] : [])),
      money: 999950,
      pile: 30,
      field: 16,
      ...(mode === 'cellar' ? { fugu: 2, level: 1, ring: { beaten: 1 } } : {}),
    });
    const { headless } = await import('../src/headless');
    if (mode === 'cellar') expect(g.layout.level.down).toBe(true);
    if (mode === 'offer') {
      const o = await import('../src/offer');
      g.run(0.1);
      g.placePlayer(o.HATCH.x, o.HATCH.z + 1.2);
      g.runUntil(() => o.offerPlaying(), 10);
    }
    if (mode === 'headless') headless.on = true;
    if (mode === 'pause') {
      const ui = await import('../src/uiKit');
      const el = document.createElement('div');
      el.innerHTML = '<div class="k-sheet"><button class="k-btn k-main" type="button">OK</button></div>';
      document.body.append(el);
      ui.panel(el, { place: 'dialog' });
      expect(ui.paused()).toBe(true);
    }
    const get = () => g.runner.runners.map((r) => [r.state, r.wait, r.t, r.g.position.toArray()]);
    const before = get();
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(get()).toEqual(before);
    if (mode === 'cellar') g.stage.setLevel(false);
    if (mode === 'headless') headless.on = false;
    if (mode === 'pause') g.press('Escape');
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    w.done();
  });
