// @vitest-environment node
import { seedBill } from './seedBill';
import { purchase } from './commerceFixture';
import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { migrate } from '../src/ecs/snapshot';
import { Wallet, Reviews } from '../src/ecs/progress';
import { charge, personal } from '../src/ecs/personal';
import { checkInventory, occupancy } from '../src/ecs/inventory';
import { Runner } from '../src/ecs/crew';
import { Pose } from '../src/ecs/motion';
import { Gear } from '../src/ecs/fishing';

const keys =
  'v savedAt money best tiles mods reviews pile back backRice c1 c1c c2 c2c fish rice plates cash boxes tcash field season seasonT fugu level hands ring till presents presentPaid look learnt matkot'
    .split(' ')
    .sort();
const fixture = (...ids: string[]) => ({
  v: 7,
  money: 211,
  best: 311,
  tiles: ids.map((id) => ({ id, done: true, open: true, paid: 0 })),
  season: 1,
  seasonT: 29,
  reviews: [5, 4, 3, 1],
  presents: 5,
  presentPaid: 32,
  matkot: 17,
  learnt: ['fish', 'cash'],
  look: { top: 0xf2b33d },
  fugu: 2,
  till: 73,
});

it.each([
  { ...fixture('pack', 'runner', 'sled'), pile: 9, back: 3, c1: 2, c1c: 14, c2: 6, c2c: 12 },
  {
    ...fixture('sushi', 'paddy', 'farmer', 'porter', 'kiosk', 'tables'),
    fish: 7,
    rice: 2,
    cash: 14,
    boxes: 4,
    tcash: 500,
    plates: 2,
    field: 17,
  },
  { ...fixture('sushi', 'dohyo'), level: 1, hands: { bowl: 1, mbowl: 1, rrice: 2, mush: 1 } },
  { ...fixture('sushi', 'dohyo', 'buyout'), level: 0, pile: 4, backRice: 2, ring: { boughtOut: true } },
])('restores the complete V7 field contract and first decision in a separate world %#', (raw) => {
  const a = createGame({ snapshot: raw });
  const first = a.snapshot(1234);
  expect(Object.keys(first).sort()).toEqual(keys);
  expect(first).toMatchObject({
    savedAt: 1234,
    money: 211,
    best: 311,
    presents: 5,
    presentPaid: 32,
    matkot: 17,
    learnt: ['fish', 'cash'],
    look: { top: 0xf2b33d },
  });
  const b = createGame({ snapshot: JSON.parse(JSON.stringify(first)) });
  expect(b.snapshot(1234)).toEqual(first);
  expect(a.world).not.toBe(b.world);
  for (const g of [a, b]) {
    seedBill(g, 4);
    for (let n = 0; n < 25; n++) g.tick(1 / 60);
    expect(g.world.get(Wallet)!.money).toBe(215);
    checkInventory(g.world);
  }
  expect(b.snapshot(5678)).toEqual(a.snapshot(5678));
  a.stop();
  b.stop();
});
it('keeps the V7 projection of in-flight fish, active recipes and till bills', () => {
  const a = createGame({ seed: 123 });
  a.teleport({ x: -4.5, y: 0.15, z: -5.2 });
  a.tick(1 / 60);
  expect(a.snapshot(1).pile).toBe(3);
  a.stop();
  const g = createGame({ snapshot: { ...fixture('sushi'), fish: 1, rice: 1, cash: 899 } });
  g.tick(1 / 60);
  expect(g.snapshot(1)).toMatchObject({ fish: 1, rice: 1, plates: 0, cash: 899 });
  for (let i = 0; i < 140; i++) g.tick(1 / 60);
  expect(g.snapshot(2)).toMatchObject({ fish: 0, rice: 0, plates: 1, cash: 899 });
  g.stop();
});
it('rebuilds new handles and isolates personal records and retired callbacks', () => {
  const a = createGame({ snapshot: { ...fixture('runner', 'turret'), pile: 7 } });
  const saved = a.snapshot(1);
  const late = a.guard(() => {
    throw Error('stale');
  });
  const b = createGame({ snapshot: saved });
  expect(b.world.query(Runner)).toHaveLength(1);
  expect(b.world.query(Gear)).toHaveLength(1);
  expect(occupancy(b.stores.pile)).toBe(7);
  personal(a.world).gifts.n++;
  saved.look!.top = 0;
  saved.tiles.length = 0;
  expect(b.snapshot(1).presents).toBe(5);
  a.stop();
  late();
  expect(() => a.snapshot(2)).toThrow();
  expect(b.snapshot(2).look!.top).toBe(0xf2b33d);
  b.stop();
});
it('preserves partial charges and rejects duplicate, stale and failed purchases', () => {
  const g = createGame({ money: 1000 });
  expect(purchase(g, 'boots', 500)).toBe(false);
  expect(purchase(g, 'pack', 5)).toBe(true);
  const h = createGame({ snapshot: g.snapshot(1) });
  expect(h.snapshot(1).tiles.find((t) => t.id === 'pack')!.paid).toBe(5);
  expect(purchase(h, 'pack', 500)).toBe(true);
  const prior = h.snapshot(2);
  expect(purchase(h, 'pack', 500)).toBe(false);
  expect(purchase(h, 'runner', -1)).toBe(false);
  expect(h.snapshot(2)).toEqual(prior);
  const t = { paid: 0, cost: 10, done: false };
  expect(() =>
    charge(h.world, t, 10, () => {
      throw Error('spawn');
    }),
  ).toThrow();
  expect(t).toEqual({ paid: 0, cost: 10, done: false });
  expect(h.snapshot(2)).toEqual(prior);
  g.stop();
  h.stop();
});
it('does not mutate migration input or persist a nonfinite number', () => {
  const source = Object.freeze({
    v: 6,
    money: 3,
    tiles: [{ id: 'sushi', done: true }],
    mods: Object.freeze({}),
    best: Infinity,
  });
  expect(migrate(source)).toMatchObject({ money: 30, best: 30, v: 7 });
  expect(() => migrate(null)).toThrow();
});

import upgrades from '../src/ecs/upgrades.json' with { type: 'json' };
import { CounterState } from '../src/ecs/service';
it('uses upgraded prices, delays handover one second and starts a live kitchen with six bags', () => {
  const base = {
    ...fixture('pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'runner2', 'net'),
    money: 15000,
    c1: 2,
    mods: { fillets: 2 },
  };
  const g = createGame({ snapshot: base });
  expect(g.stores.counter.get(CounterState)!.price).toBe(6);
  expect(purchase(g, 'sushi', 12000)).toBe(true);
  expect(purchase(g, 'sushi', 12000)).toBe(false);
  expect(occupancy(g.stores.pot)).toBe(6);
  expect(occupancy(g.stores.counter)).toBe(2);
  for (let n = 0; n < 59; n++) g.tick(1 / 60);
  expect(occupancy(g.stores.counter)).toBe(2);
  g.tick(1 / 60);
  expect(occupancy(g.stores.counter)).toBe(0);
  const h = createGame({ snapshot: g.snapshot(1) });
  expect(occupancy(h.stores.pot)).toBe(6);
  h.stop();
  g.stop();
});
it('crosses all three stages, climbs back and restarts in one module graph', () => {
  const g = createGame({ money: 2000000000 });
  for (const tile of upgrades) {
    if (tile.stage === 1 && !tile.always) {
      if (tile.stars) g.world.get(Reviews)!.splice(0, 20, ...Array(20).fill(5));
      g.tick(1 / 60);
      expect(purchase(g, tile.id, tile.cost), tile.id).toBe(true);
    }
  }
  expect(g.buyMod('specials')).toBe(false);
  expect(purchase(g, 'paddy', 9999999)).toBe(false);
  for (let i = 0; i < 400; i++) g.tick(1 / 60);
  for (const tile of upgrades) {
    if (tile.stage === 2 && !tile.always) {
      if (tile.gold) {
        expect(g.answer(true)).toBe(false);
        g.teleport({ ...g.layout.HATCH_AT, y: 0.15 });
        g.tick(1 / 60);
        expect(g.answer(false)).toBe(false);
        for (let i = 0; i < 135; i++) g.tick(1 / 60);
        expect(g.player.get(Pose)!.x).toBe(g.layout.HATCH_AT.x - 0.5);
        expect(g.nightfall(true)).toBe(true);
        for (let i = 0; i < 760; i++) g.tick(1 / 60);
        expect(g.answer(false)).toBe(true);
        expect(g.buyMod('specials')).toBe(false);
        for (let i = 0; i < 75; i++) g.tick(1 / 60);
        expect(g.answer(true)).toBe(false);
        g.teleport({ x: 0, z: 0, y: 0.15 });
        g.tick(1 / 60);
        g.teleport({ ...g.layout.HATCH_AT, y: 0.15 });
        for (let i = 0; i < 51; i++) g.tick(1 / 60);
        expect(g.answer(true)).toBe(false);
        for (let i = 0; i < 830; i++) g.tick(1 / 60);
        expect(g.answer(true)).toBe(true);
        expect(purchase(g, 'dohyo', 1000000)).toBe(false);
        for (let i = 0; i < 135; i++) g.tick(1 / 60);
      }
      g.tick(1 / 60);
      expect(purchase(g, tile.id, tile.cost), tile.id).toBe(true);
    }
  }
  expect(g.snapshot(5).level).toBe(0);
  expect(g.fight.nextBoss()).toBe(g.fight.PRACTICE);
  expect(g.fight.F.quiet).toBe(true);
  for (let n = 0; n < 380; n++) g.tick(1 / 60);
  expect(g.snapshot(5).level).toBe(1);
  const land = g.layout.LANDING;
  g.tick(1 / 60);
  g.teleport({ x: land.x1 - 1.95, z: (land.z0 + land.z1) / 2, y: g.layout.CELLAR_Y });
  for (let i = 0; i < 75; i++) g.tick(1 / 60);
  expect(g.snapshot(6).level).toBe(0);
  const saved = g.snapshot(7);
  g.stop();
  const h = createGame({ snapshot: saved });
  expect(h.snapshot(7).tiles).toEqual(saved.tiles);
  h.stop();
  const fresh = createGame();
  expect(fresh.snapshot(8).tiles.every((t) => !t.done)).toBe(true);
  fresh.stop();
});
it('maintains independent beach rally and best scores without a renderer', () => {
  const g = createGame({ snapshot: { ...fixture('sushi'), matkot: 0 } });
  g.teleport({ x: 10.6, z: -11.3, y: 0 });
  expect(g.play()).toBe(true);
  for (let i = 0; i < 110; i++) g.tick(1 / 60);
  expect(g.swing()).toBe(true);
  for (let i = 0; i < 260; i++) g.tick(1 / 60);
  expect(g.snapshot(1).matkot).toBe(1);
  g.stop();
});

it('repairs damaged ring data and retires saved fight commands', () => {
  const a = createGame({
    snapshot: {
      ...fixture('sushi', 'dohyo'),
      level: 1,
      ring: { counter: 5, den: null },
      hands: { mbowl: 1 },
    },
  });
  const b = createGame({ snapshot: a.snapshot(10) });
  const before = b.snapshot(10);
  const old = a.fight.resetFight;
  expect(a.fight.F.counter).toEqual([]);
  a.floor(false);
  expect(a.fight.F.counter).toEqual([true]);
  checkInventory(a.world);
  a.stop();
  expect(() => old()).toThrow('Session ended');
  expect(b.snapshot(10)).toEqual(before);
  b.stop();
});

import { Cargo, select } from '../src/ecs/inventory';
it('rebuilds a big cash stack, learns older lessons and finishes a partial present', () => {
  const g = createGame({ snapshot: { ...fixture('turret'), learnt: null, c1c: 400, presentPaid: 99 } });
  expect(g.snapshot(1).learnt).toContain('harpoon');
  expect(occupancy(g.stores.walkCash)).toBe(60);
  const restored = createGame({ snapshot: g.snapshot(1) });
  restored.teleport({ x: 5.3, z: 6.55, y: 0.15 });
  restored.tick(1 / 60);
  restored.teleport({ x: 0, z: 0, y: 0.15 });
  for (let i = 0; i < 16; i++) restored.tick(1 / 60);
  expect(restored.snapshot(1)).toMatchObject({ money: 375, c1c: 236 });
  restored.stop();
  expect(select(g.stores.walkCash)!.get(Cargo)!.value).toBe(164);
  g.teleport({ x: 20.3, z: 7.6, y: 0 });
  g.tick(1 / 60);
  expect(g.snapshot(2)).toMatchObject({ money: 210, presents: 6, presentPaid: 0 });
  g.stop();
});
it('requires practice, installs repeatable machines and returns the till once after the last boss', () => {
  const source = { ...fixture('sushi', 'dohyo'), level: 1, money: 10000000, till: 432 };
  const g = createGame({ snapshot: source });
  expect(purchase(g, 'washer', 15000)).toBe(false);
  expect(purchase(g, 'buyout', 7000000)).toBe(false);
  expect(g.buyMod('bowls')).toBe(false);
  expect(purchase(g, 'rack', 10000)).toBe(true);
  expect(purchase(g, 'rack', 10000)).toBe(false);
  expect(g.fight.F.lines.rice.n).toBe(2);
  const saved = g.snapshot(2);
  g.stop();
  const h = createGame({ snapshot: { ...saved, ring: { ...(saved.ring as object), beaten: 5 } } });
  expect(purchase(h, 'washer', 15000)).toBe(true);
  expect(h.fight.F.hires.washer).toBe(true);
  expect(purchase(h, 'rack', 15000)).toBe(true);
  expect(h.fight.F.lines.rice.n).toBe(3);
  const prior = h.snapshot(3).money;
  expect(purchase(h, 'buyout', 7000000)).toBe(true);
  expect(purchase(h, 'buyout', 7000000)).toBe(false);
  expect(h.snapshot(4)).toMatchObject({ till: 0, money: prior - 7000000 + 432, ring: { boughtOut: true } });
  h.stop();
});

it('keeps a damaged unfinished purchase payable and rejects full rosters before charging', () => {
  const g = createGame({ snapshot: { v: 7, money: 100, tiles: [{ id: 'pack', paid: 45 }] } });
  expect(purchase(g, 'pack', 30)).toBe(true);
  expect(g.snapshot(1).money).toBe(99);
  g.stop();
  const h = createGame({
    runners: 3,
    snapshot: {
      v: 7,
      money: 1000,
      tiles: [
        { id: 'pack', done: true },
        { id: 'turret', done: true },
        { id: 'runner', open: true },
      ],
    },
  });
  expect(purchase(h, 'runner', 1)).toBe(false);
  expect(h.snapshot(1).money).toBe(1000);
  h.stop();
});

it('collects the restored register and releases restored buyout funds exactly once', () => {
  const g = createGame({ snapshot: { ...fixture('sushi'), cash: 300 } });
  g.teleport({ x: 5, z: 13.7, y: 0.15 });
  for (let i = 0; i < 16; i++) g.tick(1 / 60);
  expect(g.snapshot(1)).toMatchObject({ cash: 0, money: 511 });
  g.stop();
  const h = createGame({
    snapshot: { ...fixture('sushi', 'dohyo'), level: 1, till: 5100, money: 7000000, ring: { beaten: 5 } },
  });
  expect(purchase(h, 'buyout', 7000000)).toBe(true);
  const bought = h.snapshot(2);
  h.stop();
  const again = createGame({ snapshot: bought });
  expect(purchase(again, 'buyout', 7000000)).toBe(false);
  expect(again.snapshot(3)).toMatchObject({ till: 0, money: 5100 });
  again.stop();
});
