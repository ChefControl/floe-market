// @vitest-environment node
import { it, expect } from 'vitest';
import { purchase } from './commerceFixture';
import { createGame } from '../src/game';
import { Control, Pose } from '../src/ecs/motion';
import { Wallet } from '../src/ecs/progress';
import { checkInventory } from '../src/ecs/inventory';
function start(ring: object = {}, level = 1) {
  return createGame({
    seed: 14,
    snapshot: {
      v: 7,
      money: 250000,
      level,
      till: 0,
      tiles: ['roulette', 'slots', 'blackjack', 'sushi', 'dohyo'].map((id) => ({ id, done: true })),
      ring,
    },
  });
}
it('ticks active play, isolates rehearsals and keeps resting worlds still', () => {
  const a = start(),
    b = start({}, 0);
  const prior = a.snapshot(1);
  const estimate = a.fight.forecast();
  b.tick(0.1);
  expect(a.fight.forecast()).toBe(estimate);
  expect(a.snapshot(1)).toEqual(prior);
  a.tick(0.1);
  expect(a.fight.F.t).toBe(0.1);
  expect(b.fight.F.t).toBe(0);
  a.stop();
  b.stop();
});
it('banks a wager on save, settles once on departure and isolates the shoe', () => {
  const a = start({}, 0),
    b = start({}, 0);
  a.teleport(a.layout.GAMES.roulette);
  expect(a.casino.enter('roulette')).toBe(true);
  expect(a.casino.play(500, 'red')).toBe(true);
  const saved = a.snapshot(1);
  expect(a.casino.play(500)).toBe(false);
  a.casino.leave();
  a.casino.leave();
  expect(a.world.get(Wallet)!.money).toBe(saved.money);
  expect(a.world.get(Wallet)!.inFlight).toBe(0);
  expect(b.world.get(Wallet)!.money).toBe(250000);
  a.teleport(a.layout.GAMES.blackjack);
  expect(a.casino.enter('blackjack')).toBe(true);
  expect(a.casino.play(500)).toBe(true);
  const hand = a.snapshot(1);
  a.casino.leave();
  expect(a.snapshot(1)).toEqual(hand);
  checkInventory(a.world);
  a.stop();
  b.stop();
});

import { Activity } from '../src/ecs/activity';
import { cellarPlan } from '../src/ecs/cellarPlan';
import { backpack } from '../src/ecs/crew';
import { Cargo, Stack, select, LocatedIn } from '../src/ecs/inventory';
import { Tipsy, RingIncome, Till } from '../src/ecs/progress';
import { Casino } from '../src/ecs/casino';
type G = ReturnType<typeof start>;
function steps(g: G, n: number) {
  for (let i = 0; i < n; i++) g.tick(1 / 60);
}
function visit(g: G, p: { x: number; z: number }) {
  g.teleport({ ...p, y: g.layout.CELLAR_Y });
}
it('moves the same ingredient through a rack into stock and consumes it in a recipe', () => {
  const g = start({ quiet: true, pantry: { fish: 4 } });
  const pad = cellarPlan(g.layout),
    bag = backpack(g.player);
  visit(g, pad.BIN_PADS.rice);
  steps(g, 33);
  const first = bag.get(Stack)!.landed[0];
  expect(first.get(Cargo)!.kind).toBe('rice');
  visit(g, pad.machinePad('rice', 0, 1));
  steps(g, 40);
  const store = first.targetFor(LocatedIn)!;
  expect(store).toBeDefined();
  expect(store).not.toBe(bag);
  steps(g, Math.ceil(g.fight.mach('rice').time * 60) + 80);
  expect(first.get(Cargo)!.kind).toBe('rrice');
  expect(first.targetFor(LocatedIn)).toBe(bag);
  visit(g, pad.POT_PAD);
  steps(g, 90);
  expect(g.fight.F.cooked.length).toBeGreaterThan(0);
  expect(g.world.has(first)).toBe(false);
  checkInventory(g.world);
  g.stop();
});
it('interleaves live and copied fights and discards a rehearsal error before committing', () => {
  const a = start({ hires: { washer: true, salter: true, cook: true, attendant: true } }),
    b = start();
  const snapshot = a.snapshot(0),
    count = a.world.entities.length;
  let sideEffects = 0;
  a.fight.on.cooked = () => sideEffects++;
  const source = a.fight.you.now;
  a.fight.you.now = () => ({
    x: 0,
    z: 0,
    cap: 5,
    speed: 1,
    get carry(): never {
      throw Error('interrupted');
    },
  });
  expect(() => a.fight.forecast()).toThrow('interrupted');
  a.fight.you.now = source;
  const estimated = a.fight.idleRate();
  expect(estimated).toBeGreaterThan(0);
  const result = a.fight.forecast();
  b.tick(0.05);
  expect(a.fight.forecast()).toBe(result);
  expect(a.snapshot(0)).toEqual(snapshot);
  expect(a.world.entities.length).toBe(count);
  expect(sideEffects).toBe(0);
  a.floor(false);
  steps(a, Math.ceil((2 * 60) / estimated));
  expect(a.world.get(RingIncome)!.idle).toBe(estimated);
  expect(a.snapshot(1).money).toBeGreaterThan(snapshot.money);
  a.stop();
  b.stop();
});
it('preserves first bowl price and hands over the last actual bowl', () => {
  const g = createGame({
    snapshot: {
      v: 7,
      level: 1,
      tiles: [
        { id: 'sushi', done: true },
        { id: 'dohyo', done: true },
      ],
      hands: { bowl: 1, mbowl: 1 },
    },
  });
  const e = select(backpack(g.player), 'bowl')!;
  visit(g, cellarPlan(g.layout).BAR_PAD);
  steps(g, 1);
  expect(e.get(Cargo)!.mush).toBe(true);
  expect(g.fight.F.stall[0]).toBe(false);
  expect(e.targetFor(LocatedIn)).not.toBe(backpack(g.player));
  checkInventory(g.world);
  g.stop();
});
it('settles a loan and a chip claim once, enforces table limits and holds the gong coin', () => {
  const g = start({
    beaten: 2,
    den: { door: true, way: true, book: true, met: { tommy: true, harry: true, eddie: true } },
    piles: { bar: 4 },
  });
  const a = g.activity,
    pad = cellarPlan(g.layout);
  expect(a.borrow(10)).toBe(false);
  visit(g, { x: pad.CLUB_DOOR.x, z: (pad.CLUB_DOOR.z0 + pad.CLUB_DOOR.z1) / 2 });
  expect(a.enterClub()).toBe(false);
  visit(g, pad.BOOTH_PADS.harry);
  expect(a.borrow(10)).toBe(true);
  expect(a.borrow(10)).toBe(false);
  g.fight.on.earn(10, 'bowls');
  expect(g.fight.F.den.loan.owed).toBe(10);
  expect(a.repay()).toBe(true);
  expect(a.repay()).toBe(false);
  visit(g, pad.CHIP_SPOT);
  steps(g, 30);
  expect(g.snapshot(0).money).toBe(261000);
  steps(g, 20);
  expect(g.snapshot(0).money).toBe(261000);
  visit(g, pad.DRINK_PAD);
  expect(a.drink('house')).toBe(true);
  expect(a.drink('house')).toBe(false);
  steps(g, 100);
  expect(g.world.get(Tipsy)!.t).toBeGreaterThan(11);
  visit(g, pad.BOOTH_PADS.tommy);
  for (let i = 0; i < 3; i++) {
    expect(a.deal(1000)).toBe(true);
    const queen = g.world.get(Activity)!.monte!.round.queen;
    expect(a.pick(queen)).toBe(false);
    steps(g, 330);
    expect(a.pick(queen)).toBe(true);
    expect(a.deal(1000)).toBe(false);
    steps(g, 85);
    expect(a.pick(queen)).toBe(false);
  }
  expect(a.deal(1000)).toBe(false);
  visit(g, pad.BOOTH_PADS.eddie);
  expect(a.fix(1)).toBe(true);
  expect(a.fix(1)).toBe(false);
  visit(g, pad.GONG_PAD);
  expect(a.gong()).toBe(true);
  const time = g.fight.F.t;
  expect(a.dismiss()).toBe(false);
  steps(g, 320);
  expect(g.fight.F.t).toBe(time);
  expect(a.dismiss()).toBe(true);
  steps(g, 1);
  expect(g.fight.F.t).toBeGreaterThan(time);
  g.stop();
});
import { cutTimes } from '../src/ecs/show';

function playCuts(g: G) {
  steps(g, 52);
  let frame = 0;
  for (const t of cutTimes()) {
    steps(g, Math.round(t * 60) - frame);
    frame = Math.round(t * 60);
    g.activity.cook({ kind: 'press' });
  }
  steps(g, 38);
}
it('judges cooking inputs over time across saves and applies its tier exactly once', () => {
  const g = start();
  visit(g, cellarPlan(g.layout).POT_PAD);
  expect(g.activity.startShow()).toBe(true);
  expect('submitStep' in g.activity).toBe(false);
  expect(g.activity.cook({ kind: 'press' })).toBe(false);
  expect(g.activity.cook({ kind: 'aim', x: 0, z: 0 })).toBe(false);
  playCuts(g);
  expect(g.fight.F.show!.got[0]).toEqual([1, 1, 1, 1, 1]);
  expect(g.fight.F.t).toBe(0);
  const h = createGame({ snapshot: g.snapshot(1) });
  g.stop();
  visit(h, cellarPlan(h.layout).POT_PAD);
  expect(h.activity.startShow()).toBe(true);
  const { cook } = h.activity;
  steps(h, 52);
  for (let i = 0; i < 5; i++) {
    expect(cook({ kind: 'aim', x: 0, z: 0 })).toBe(true);
    expect(cook({ kind: 'aim', x: 0, z: 0 })).toBe(false);
    steps(h, 76);
  }
  function untilPlay(step: number) {
    for (let i = 0; i < 300 && !(h.fight.F.show!.step === step && h.activity.cookingPhase() === 'play'); i++)
      steps(h, 1);
    expect(h.fight.F.show!.step).toBe(step);
  }
  untilPlay(2);
  for (const target of h.fight.F.show!.lines) {
    expect(cook({ kind: 'press' })).toBe(true);
    steps(h, Math.round((60 * (Math.sqrt(0.16 ** 2 + 1.2 * target) - 0.16)) / 0.6));
    expect(cook({ kind: 'release' })).toBe(true);
    steps(h, 37);
  }
  untilPlay(3);
  expect(cook({ kind: 'takeLadle', x: 2, z: 0 })).toBe(false);
  expect(cook({ kind: 'takeLadle', x: 0, z: 0 })).toBe(true);
  for (let i = 0; i < 337; i++) {
    cook({ kind: 'circle', angle: (i * 0.9 * 2 * Math.PI) / 60 });
    steps(h, 1);
  }
  const final = createGame({ snapshot: h.snapshot(2) });
  visit(final, cellarPlan(final.layout).POT_PAD);
  expect(final.activity.startShow()).toBe(true);
  steps(final, 55);
  expect(final.fight.F.bonus.pct).toBe(50);
  final.stop();
  steps(h, 55);
  expect(cook({ kind: 'press' })).toBe(false);
  expect(h.fight.F.bonus.pct).toBe(50);
  expect(h.activity.startShow()).toBe(false);
  h.stop();
});
it('pays passive upstairs receipts only after buyout', () => {
  const g = start({ boughtOut: true });
  g.world.get(Till)!.seconds.push(10, 20);
  steps(g, 65);
  expect(g.snapshot(1).money).toBe(250016);
  g.stop();
});
it('resolves slot results without a panel and guards input after teardown', () => {
  const g = start({}, 0);
  g.teleport(g.layout.GAMES.slots);
  expect(g.casino.enter('slots')).toBe(true);
  expect(g.casino.play(1)).toBe(false);
  expect(g.casino.play(500)).toBe(true);
  const value = g.snapshot(0).money;
  steps(g, 112);
  expect(g.world.get(Casino)!.hand).toBeNull();
  expect(g.world.get(Wallet)!.money).toBe(value);
  g.stop();
  expect(g.casino.play(500)).toBe(false);
});

it('gates casino access by arrival, distance and passes and prevents repeat charges during service', () => {
  const g = createGame({
    snapshot: {
      v: 7,
      money: 5000,
      tiles: [
        { id: 'pack', done: true },
        { id: 'turret', done: true },
      ],
    },
  });
  expect(purchase(g, 'roulette', 150)).toBe(true);
  expect(purchase(g, 'slots', 250)).toBe(false);
  steps(g, 775);
  expect(g.layout.casinoBoat.docked).toBe(true);
  expect(g.casino.enter('roulette')).toBe(false);
  g.teleport(g.layout.GAMES.slots);
  expect(g.casino.enter('slots')).toBe(false);
  const t = g.world.get(Casino)!;
  g.teleport({ x: g.layout.SHIP.x + t.waiter.x, z: g.layout.SHIP.z + t.waiter.z, y: g.layout.UPPER });
  expect(g.casino.champagne()).toBe(true);
  expect(g.casino.champagne()).toBe(false);
  steps(g, 310);
  expect(t.drinkTime).toBe(-1);
  expect(g.snapshot(1).money).toBe(4825);
  g.stop();
});
it('does not reroll a loan, pending chips or debt on save and restart', () => {
  const g = start({
    beaten: 2,
    den: { door: true, way: true, book: true, met: { tommy: true, harry: true, eddie: true } },
  });
  visit(g, cellarPlan(g.layout).BOOTH_PADS.harry);
  expect(g.activity.borrow(10)).toBe(true);
  g.fight.on.earn(5, 'bowls');
  const restored = createGame({ snapshot: g.snapshot(1) });
  g.stop();
  expect(restored.fight.F.den.loan.owed).toBe(11.5);
  visit(restored, cellarPlan(restored.layout).BOOTH_PADS.harry);
  expect(restored.activity.borrow(10)).toBe(false);
  expect(restored.activity.repay()).toBe(true);
  expect(restored.fight.F.piles.bar).toBe(3.5);
  expect(restored.snapshot(2).money).toBe(248500);
  restored.stop();
});
it('closes an unattended blackjack hand once after the grace period', () => {
  const g = start({}, 0);
  g.teleport(g.layout.GAMES.blackjack);
  expect(g.casino.enter('blackjack')).toBe(true);
  expect(g.casino.cut(80)).toBe(true);
  expect(g.casino.cut(80)).toBe(false);
  expect(g.casino.play(500)).toBe(true);
  const saved = g.snapshot(1);
  g.teleport({ x: 0, z: 0, y: 0.15 });
  steps(g, 605);
  expect(g.world.get(Casino)!.active).toBeNull();
  expect(g.world.get(Wallet)!.money).toBe(saved.money);
  expect(g.world.get(Wallet)!.inFlight).toBe(0);
  const reloaded = createGame({ snapshot: saved });
  expect(reloaded.snapshot(2).money).toBe(saved.money);
  g.stop();
  reloaded.stop();
});

it('holds the book, door and introductions until acknowledged, including the first loan', () => {
  const g = start({ beaten: 2, den: { book: false, door: false, way: false } });
  const pad = cellarPlan(g.layout),
    office = g.layout.OFFICE_ROOM;
  visit(g, { x: (office.x0 + office.x1) / 2, z: -7.9 + 2.35 });
  const a = g.activity;
  expect(a.enterClub()).toBe(true);
  expect(a.pocket()).toBe(false);
  steps(g, 50);
  expect(a.pocket()).toBe(true);
  steps(g, 24);
  const door = pad.CLUB_DOOR;
  visit(g, { x: pad.STALL.x1 + 0.25, z: (door.z0 + door.z1) / 2 });
  expect(a.enterClub()).toBe(true);
  steps(g, 360);
  expect(g.fight.F.den.way).toBe(false);
  steps(g, 205);
  expect(g.fight.F.den.way).toBe(true);
  visit(g, pad.BOOTH_PADS.harry);
  steps(g, 1);
  expect(a.borrow(10)).toBe(false);
  expect(a.advanceMeet()).toBe(false);
  steps(g, 49);
  for (let i = 0; i < 5; i++) expect(a.advanceMeet()).toBe(true);
  expect(a.borrow(10)).toBe(true);
  const next = createGame({ snapshot: g.snapshot(1) });
  expect(next.fight.F.den.met.harry).toBe(true);
  next.stop();
  g.stop();
});
it('cannot act during the deal or from outside the table, but can go all in', () => {
  const g = start({}, 0);
  g.teleport(g.layout.GAMES.blackjack);
  expect(g.casino.enter('blackjack')).toBe(true);
  expect(g.casino.play(500)).toBe(true);
  expect(g.casino.act('stand')).toBe(false);
  steps(g, 205);
  g.teleport({ x: 0, z: 0, y: 0.15 });
  expect(g.casino.act('stand')).toBe(false);
  g.teleport(g.layout.GAMES.blackjack);
  g.casino.act('no');
  g.casino.act('stand');
  steps(g, 700);
  expect(g.world.get(Casino)!.hand).toBeNull();
  g.casino.leave();
  g.teleport(g.layout.GAMES.slots);
  expect(g.casino.enter('slots')).toBe(true);
  g.world.get(Wallet)!.money = 501;
  expect(g.casino.play(501)).toBe(true);
  g.stop();
});
it('can empty a full kitchen pack without a view', () => {
  const g = start();
  const pad = cellarPlan(g.layout);
  visit(g, pad.BIN_PADS.rice);
  steps(g, 70);
  visit(g, { x: g.layout.KITCHEN.x0 + 0.5, z: g.layout.KITCHEN.z1 - 0.5 });
  expect(g.service.toss()).toBeGreaterThan(0);
  steps(g, 50);
  expect(backpack(g.player).get(Stack)!.landed).toHaveLength(0);
  checkInventory(g.world);
  g.stop();
});
it('keeps prior scores when resuming cuts and holds purchases', () => {
  const g = start({ show: { step: 0, got: [[0.5, -1, -1, -1, -1], [], [], []], lines: [] } });
  visit(g, cellarPlan(g.layout).POT_PAD);
  expect(g.activity.startShow()).toBe(true);
  playCuts(g);
  expect(g.fight.F.show!.got[0]).toEqual([0.5, 1, 1, 1, 1]);
  expect(purchase(g, 'rack', 100)).toBe(false);
  g.activity.stopShow();
  g.stop();
});

it.each([1, -1])('reopens a pre-doorman save from side %i and admits the player to the booths', (side) => {
  const g = start({ beaten: 2 }),
    pad = cellarPlan(g.layout),
    door = pad.CLUB_DOOR;
  expect(g.fight.F.den.way).toBe(true);
  expect(g.fight.F.den.door).toBe(false);
  visit(g, { x: door.x + side, z: (door.z0 + door.z1) / 2 });
  steps(g, 1);
  expect(g.fight.F.den.door).toBe(side < 0);
  steps(g, 55);
  expect(g.fight.F.den.door).toBe(true);
  visit(g, pad.BOOTH_PADS.harry);
  steps(g, 55);
  for (let i = 0; i < 5; i++) expect(g.activity.advanceMeet()).toBe(true);
  expect(g.activity.borrow(10)).toBe(true);
  const h = createGame({ snapshot: g.snapshot(1) });
  expect(h.fight.F.den.door).toBe(true);
  expect(h.fight.F.den.met.harry).toBe(true);
  h.stop();
  g.stop();
});

import { finishSpin, moveMoney } from '../src/ecs/casino';
import { startRound as slotsRound } from '../src/ecs/slots';
import { startRound as rouletteRound } from '../src/ecs/roulette';

for (const key of ['slots', 'roulette'] as const) {
  it.each([30, 60])('settles both clocks for ' + key + ' at exactly the same tick at %i Hz', (hz) => {
    const game = start({}, 0),
      view = start({}, 0);
    try {
      game.teleport(game.layout.GAMES[key]);
      expect(game.casino.enter(key)).toBe(true);
      expect(game.casino.play(500)).toBe(true);
      const { round, moves } = (
        key === 'slots' ? slotsRound(500, 250000, () => 0) : rouletteRound('green', 500, 250000, () => 0)
      )!;
      const table = { owed: 0, spin: { t: 0, round } };
      moveMoney(view.world, table, moves);
      const end = Math.round(hz * (key === 'slots' ? 1.8 : 5.6));
      for (let i = 1; i < end; i++) {
        game.casino.tick(1 / hz);
        expect(finishSpin(view.world, table, key, 1 / hz)).toBeUndefined();
      }
      expect(game.world.get(Casino)!.hand).not.toBeNull();
      game.casino.tick(1 / hz);
      expect(finishSpin(view.world, table, key, 1 / hz)?.round).toBe(round);
      expect(game.world.get(Casino)!.hand).toBeNull();
      expect(table.owed).toBe(0);
      expect(finishSpin(view.world, table, key, 1 / hz)).toBeUndefined();
    } finally {
      game.stop();
      view.stop();
    }
  });
}

it('ignores unrelated money while the cash lesson has no till to collect', () => {
  const game = createGame({ snapshot: { v: 7, learnt: ['fish', 'pick', 'sell'], money: 20, c1c: 0 } });
  try {
    game.tick(1 / 60);
    game.world.get(Wallet)!.money += 500;
    game.tick(1 / 60);
    expect(game.snapshot(0).learnt).not.toContain('cash');
  } finally {
    game.stop();
  }
});

it('centers a beach player and releases a cancelled rally without losing the record', () => {
  const g = createGame({ snapshot: { v: 7, tiles: [{ id: 'sushi', done: true }], season: 2 } });
  g.teleport({ x: 10.6, y: 0, z: -10.9 });
  expect(g.play()).toBe(true);
  expect(g.player.get(Pose)!.z).toBe(-11.3);
  expect(g.player.get(Control)!.held).toBe(true);
  steps(g, 110);
  expect(g.swing()).toBe(true);
  expect(g.cancelRally()).toBe(true);
  steps(g, 1);
  expect(g.player.get(Control)!.held).toBe(false);
  expect(g.snapshot(1).matkot).toBe(1);
  expect(g.cancelRally()).toBe(false);
  g.stop();
});

it('interrupts the password, tape and introduction without granting an unfinished milestone', () => {
  let g = start({ beaten: 2, den: { book: true, door: false, way: false } });
  const pad = cellarPlan(g.layout);
  const front = { x: pad.STALL.x1 + 0.25, z: (pad.CLUB_DOOR.z0 + pad.CLUB_DOOR.z1) / 2 };
  function reload() {
    const snapshot = g.snapshot(1);
    g.stop();
    g = createGame({ snapshot });
    expect(g.player.get(Control)!.held).toBe(false);
  }
  for (const ticks of [35, 315]) {
    visit(g, front);
    expect(g.activity.enterClub()).toBe(true);
    steps(g, ticks);
    expect(g.layout.gates.torn).toBe(true);
    expect(g.layout.gates.doorOpen).toBe(false);
    reload();
    expect(g.fight.F.den.way).toBe(false);
    expect(g.fight.F.den.book).toBe(true);
  }
  visit(g, front);
  steps(g, 570);
  expect(g.fight.F.den.way).toBe(true);
  visit(g, pad.BOOTH_PADS.harry);
  steps(g, 55);
  expect(g.activity.advanceMeet()).toBe(true);
  reload();
  expect(g.fight.F.den.met.harry).toBe(false);
  visit(g, pad.BOOTH_PADS.harry);
  steps(g, 55);
  for (let i = 0; i < 5; i++) expect(g.activity.advanceMeet()).toBe(true);
  expect(g.fight.F.den.met.harry).toBe(true);
  g.stop();
});

it('retains the original blackjack hand on return and settles once when changing floors', () => {
  const g = start({}, 0),
    pad = g.layout.GAMES.blackjack;
  const t = g.world.get(Casino)!;
  g.teleport(pad);
  expect(g.casino.enter('blackjack')).toBe(true);
  expect(g.casino.play(500)).toBe(true);
  const h = t.hand;
  g.teleport({ ...pad, z: pad.z + 2 });
  steps(g, 60);
  expect(t.blackjack.seat.wait).toBeGreaterThan(8.9);
  g.teleport(pad);
  steps(g, 1);
  expect(t.blackjack.seat.wait).toBe(0);
  expect(t.hand).toBe(h);
  const saved = g.snapshot(1);
  g.floor(true);
  steps(g, 1);
  expect(t.active).toBeNull();
  expect(t.blackjack.round?.phase).toBe('done');
  expect(g.world.get(Wallet)!.money).toBe(saved.money);
  expect(g.world.get(Wallet)!.inFlight).toBe(0);
  expect(g.casino.leave()).toBe(false);
  steps(g, 20);
  expect(g.world.get(Wallet)!.money).toBe(saved.money);
  g.stop();
});
