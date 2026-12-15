import { expect, it } from 'vitest';
import { simulation } from './runnerEcs/simulation';

it('checks every binding before the first runner can move', () => {
  const { crew, world, tick } = simulation();
  const first = crew.hire();
  crew.hire(); crew.hire();
  expect(() => crew.hire()).toThrow();
  world.bound = id => id !== 2;
  expect(() => tick()).toThrow();
  expect(first.state).toBe('toPile');
});

it('reserves space in hire order, taking only landed rice into account', () => {
  const { bins, crew, tick } = simulation();
  bins.stack.n = 16;
  bins.stack.incoming = 13;
  bins.tray.n = 47;
  bins.pot.n = 39;
  const runners = [crew.hire(), crew.hire(), crew.hire()];
  tick(); tick();
  expect(runners.map(r => r.bags)).toEqual([0, 0, 0]);
  bins.stack.incoming = 0;
  tick();
  expect(runners.map(r => r.bags)).toEqual([8, 0, 0]);
});

it('counts arrivals toward capacity and only unloads fish after landing', () => {
  const { bins, crew, tick } = simulation();
  const runner = crew.hire();
  bins.pile.n = 8;
  for (let frame = 1; frame <= 150; frame++) {
    tick();
    expect(bins.pile.n + bins[0].n + bins.tray.n).toBe(8);
    if (frame === 37) {
      expect(runner.state).toBe('toTarget');
      expect(bins[0].n).toBe(8);
      expect(bins[0].incoming).toBeGreaterThan(0);
    }
  }
  expect(bins.tray).toMatchObject({ n: 8, incoming: 0 });
});

it('keeps a stable target on ties and redirects a closing counter before movement', () => {
  const { bins, crew, world, tick } = simulation();
  const r = crew.hire();
  world.restaurant = () => false;
  bins.pile.n = 1;
  for (let i = 0; i < 90 && r.state !== 'unload'; i++) tick(1 / 30);
  expect([r.state, r.target]).toEqual(['unload', 'counter']);
  world.restaurant = () => true;
  tick(0);
  expect([r.state, r.target]).toEqual(['unload', 'tray']);
  expect(bins[0].n).toBe(1);
  tick(0.05);
  expect(bins.tray.incoming).toBe(1);
});

it('returns blocked rice only after three seconds and discards it only if the stack filled', () => {
  const { bins, crew, tick } = simulation();
  const r = crew.hire();
  bins.tray.n = 48;
  bins.stack.n = 8;
  for (let i = 0; i < 90 && r.state !== 'unloadRice'; i++) tick();
  expect(r.state).toBe('unloadRice');
  bins.pot.n = bins.pot.cap;
  // Exact binary steps exercise the strict timeout without rounding past it.
  for (let i = 0; i < 96; i++) tick(1 / 32);
  expect([r.state, bins[0].n]).toEqual(['unloadRice', 8]);
  tick(1 / 32);
  expect([r.state, r.bags]).toEqual(['toStack', -1]);
  bins.stack.n = bins.stack.cap - 1;
  for (let i = 0; i < 60; i++) tick(1 / 30);
  expect([bins[0].n, bins.stack.n, bins.stack.incoming, bins.pot.n]).toEqual([0, 40, 0, 48]);
});

it('returns fish after two blocked seconds only when there is rice to fetch', () => {
  const { bins, crew, tick } = simulation();
  const r = crew.hire();
  bins.pile.n = 8;
  for (let i = 0; i < 90 && r.state !== 'unload'; i++) tick();
  expect(r.state).toBe('unload');
  bins.tray.n = bins.tray.cap;
  for (let i = 0; i < 65; i++) tick(1 / 32);
  expect([r.state, bins[0].n]).toEqual(['unload', 8]);
  bins.stack.n = 4;
  tick(0);
  expect([r.state, r.bags]).toEqual(['toPile', -1]);
  tick();
  for (let i = 0; i < 50 && bins[0].n; i++) tick();
  expect([bins[0].n, bins.pile.n, bins.tray.n]).toEqual([0, 8, 48]);
});

it('replays the partial trip with the recorded arrival and subsequent landings', () => {
  const { bins, crew, world, tick } = simulation();
  const r = crew.hire();
  bins.pile.n = 3;
  let frame = 0;
  world.move = () => frame === 1 || frame === 169;
  const events = [];
  for (frame = 1; frame <= 195; frame++) {
    const state = r.state;
    tick();
    if (r.state !== state) events.push([frame, r.state]);
    if (frame === 194) expect(bins.tray.incoming).toBe(1);
  }
  expect(events).toEqual([[1, 'load'], [84, 'toTarget'], [169, 'unload'], [180, 'toPile']]);
  expect(bins.tray).toMatchObject({ n: 3, incoming: 0 });
});
