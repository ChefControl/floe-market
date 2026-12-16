// What the player's hands do in the simulation alone: no models, no page.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, landedIn, stockOf, total, type Kind } from '../../src/ecs/goods';
import { payPart, restHands, waitToPay } from '../../src/ecs/hands';
import { CAPACITY, COUNTER_DROP, FISH_DROP, PILE, RICE_DROP, type Spot } from '../../src/ecs/marketPlan';
import { cashIn, payInto } from '../../src/ecs/money';
import type { MarketFacts } from '../../src/ecs/runners';
import type { Entity } from '../../src/vendor/koota/index';

const TICK                = 1 / 60;
const MARKET: MarketFacts = { restaurantOpen: false, counterOpen: true, sledOpen: false, fieldBuilt: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };
const RESTAURANT          = { ...MARKET, restaurantOpen: true, counterOpen: false };
const AWAY                = { x: -5, z: 0 };
const TOSS                = { duration: 0.35, height: 1 };

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

afterEach(() => game.stop());

function stock(into: Entity, kind: Kind, count: number)
{
    for (let i = 0; i < count; i++)
    {
        addGoods({ world: game.world, stock: into, cargo: { kind } });
    }
}

function standAt({ x, z }: Spot, seconds: number, market = MARKET)
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        Object.assign(game.player, { x, z });
        game.tick(TICK, { steer: () => null, upstairs: true, away: false, calm: true, market: () => market });
    }
}

it('fills the arms from the pile a few at a time, and no further than they hold', () =>
{
    stock(game.stores.pile, 'fish', 10);
    standAt(PILE, 0.1);
    expect(total(game.hands.arms)).toBe(2);
    standAt(PILE, 1);
    expect([landedIn(game.hands.arms), landedIn(game.stores.pile)]).toEqual([CAPACITY.arms, 10 - CAPACITY.arms]);
});

it('puts fish on an open counter only, and nothing once the restaurant has taken over', () =>
{
    stock(game.hands.arms, 'fish', 3);
    standAt(COUNTER_DROP, 1, { ...MARKET, counterOpen: false });
    standAt(COUNTER_DROP, 1, { ...MARKET, restaurantOpen: true });
    expect(landedIn(game.hands.arms)).toBe(3);
    standAt(COUNTER_DROP, 1);
    expect([landedIn(game.hands.arms), landedIn(game.stores.counter)]).toEqual([0, 3]);
});

it('gives the chefs fish and rice each in their own place', () =>
{
    stock(game.hands.arms, 'rice', 1);
    stock(game.hands.arms, 'fish', 2);
    stock(game.hands.arms, 'rice', 1);
    standAt(FISH_DROP, 1, RESTAURANT);
    expect([landedIn(game.stores.fishTray), landedIn(game.stores.ricePot), total(game.hands.arms)]).toEqual([2, 0, 2]);
    standAt(RICE_DROP, 1, RESTAURANT);
    expect([landedIn(game.stores.ricePot), total(game.hands.arms)]).toEqual([2, 0]);
});

it('picks nothing up after throwing things away, until they step out of reach', () =>
{
    stock(game.stores.pile, 'fish', 10);
    standAt(PILE, 0.1);
    const held = total(game.hands.arms);
    game.hands.tossed = true;
    standAt(PILE, 1);
    expect(total(game.hands.arms)).toBe(held);
    standAt(AWAY, 0.1);
    standAt(PILE, 1);
    expect(total(game.hands.arms)).toBe(CAPACITY.arms);
});

it('leaves what is upstairs alone while down in the cellar', () =>
{
    stock(game.stores.pile, 'fish', 10);
    game.places.stage.n = 3;
    game.places.level.down = true;
    standAt(PILE, 1);
    expect(total(game.hands.arms)).toBe(0);
});

it('counts cash as theirs from the moment they collect it, and spends it once it lands', () =>
{
    const { tills, wallet } = game;
    payInto({ world: game.world, cash: tills.counter.cash, values: [4, 6.5], toss: TOSS, gap: 0.04 });
    standAt(AWAY, 1);
    standAt(tills.counter.at, 0.05);
    expect(wallet).toMatchObject({ money: 0, inFlight: 10.5 });
    standAt(AWAY, 1);
    expect(wallet).toMatchObject({ money: 10.5, inFlight: 0, best: 10.5, gains: 2 });
    expect(stockOf(game.hands.pocket)).toMatchObject({ landed: [], inbound: [] });
});

it('still collects what is left on a closed till', () =>
{
    const { sled } = game.tills;
    payInto({ world: game.world, cash: sled.cash, values: [6], toss: TOSS, gap: 0 });
    standAt(AWAY, 1);
    standAt(sled.at, 1);
    expect(game.wallet.money).toBe(6);
});

it('puts what a full till has no room for on its top bill', () =>
{
    const { cash }  = game.tills.counter;
    const { world } = game;
    const full      = Array.from({ length: CAPACITY.till }, () => 1);
    expect(payInto({ world, cash, values: full, toss: TOSS, gap: 0 })).not.toContain(null);
    // with every bill still in the air there's no top one yet, so this one has to fit
    expect(payInto({ world, cash, values: [5], toss: TOSS, gap: 0 })).not.toContain(null);
    standAt(AWAY, 1);
    expect(payInto({ world, cash, values: [7], toss: TOSS, gap: 0 })).toEqual([null]);
    expect([total(cash), cashIn(cash)]).toEqual([CAPACITY.till + 1, CAPACITY.till + 5 + 7]);
});

it('pays a price in parts, as fast as they come, down to the last of their money', () =>
{
    const { hands, wallet } = game;
    const price             = { cost: 90, paid: 0 };
    const pay               = () => payPart(hands, price, wallet);
    wallet.money = 5;
    expect([pay(), pay(), price.paid, wallet.money]).toEqual([true, false, 2, 3]);
    waitToPay(hands, 1);
    expect([pay(), pay(), pay(), price.paid, wallet.money]).toEqual([true, true, false, 5, 0]);
    restHands(hands, 'pay');
    expect(hands.wait.pay).toBe(0);
});
