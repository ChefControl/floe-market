// What the player's hands do in the simulation alone: no models, no page.
import { beforeEach, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total, type Kind, type Stock } from '../../src/ecs/goods';
import { payPart, restHands, waitToPay } from '../../src/ecs/hands';
import { CAPACITY, COUNTER_DROP, FISH_DROP, PILE, RICE_DROP, type Spot } from '../../src/ecs/marketPlan';
import { cashIn, payInto } from '../../src/ecs/money';
import { IDLE } from './idle';

const TICK       = 1 / 60;
const MARKET     = { counter: true, restaurant: false };
const RESTAURANT = { counter: false, restaurant: true };
const AWAY       = { x: -5, z: 0 };
const TOSS       = { duration: 0.35, height: 1 };

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

function stock(into: Stock, kind: Kind, count: number)
{
    for (let i = 0; i < count; i++)
    {
        addGoods(into, { kind });
    }
}

function standAt({ x, z }: Spot, seconds: number, open = MARKET)
{
    game.tills.counter.open = open.counter;
    game.restaurant.open = open.restaurant;

    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        Object.assign(game.player, { x, z });
        game.offer.isPlaying = true;
        game.tick(TICK, IDLE);
    }
}

it('fills the arms from the pile a few at a time, and no further than they hold', () =>
{
    stock(game.stores.pile, 'fish', 10);
    standAt(PILE, 0.1);
    expect(total(game.hands.arms)).toBe(2);
    standAt(PILE, 1);
    expect([game.hands.arms.landed.length, game.stores.pile.landed.length]).toEqual([CAPACITY.arms, 10 - CAPACITY.arms]);
});

it('puts fish on an open counter only, and nothing once the restaurant has taken over', () =>
{
    stock(game.hands.arms, 'fish', 3);
    standAt(COUNTER_DROP, 1, { counter: false, restaurant: false });
    standAt(COUNTER_DROP, 1, { counter: true, restaurant: true });
    expect(game.hands.arms.landed.length).toBe(3);
    standAt(COUNTER_DROP, 1);
    expect([game.hands.arms.landed.length, game.stores.counter.landed.length]).toEqual([0, 3]);
});

it('gives the chefs fish and rice each in their own place', () =>
{
    stock(game.hands.arms, 'rice', 1);
    stock(game.hands.arms, 'fish', 2);
    stock(game.hands.arms, 'rice', 1);
    standAt(FISH_DROP, 1, RESTAURANT);
    expect([game.stores.fishTray.landed.length, game.stores.ricePot.landed.length, total(game.hands.arms)]).toEqual([2, 0, 2]);
    standAt(RICE_DROP, 1, RESTAURANT);
    expect([game.stores.ricePot.landed.length, total(game.hands.arms)]).toEqual([2, 0]);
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
    payInto({ cash: tills.counter.cash, values: [4, 6.5], toss: TOSS, gap: 0.04 });
    standAt(AWAY, 1);
    standAt(tills.counter.at, 0.05);
    expect(wallet).toMatchObject({ money: 0, inFlight: 10.5 });
    standAt(AWAY, 1);
    expect(wallet).toMatchObject({ money: 10.5, inFlight: 0, best: 10.5, gains: 2 });
    expect(game.hands.pocket).toMatchObject({ landed: [], inbound: [] });
});

it("collects from the restaurant's register and the kiosk's till", () =>
{
    const { register, takeout } = game.tills;
    game.places.stage.n = 2;

    for (const { at, cash } of [register, takeout])
    {
        payInto({ cash, values: [5], toss: TOSS, gap: 0 });
        standAt(AWAY, 1);
        standAt(at, 1, RESTAURANT);
        expect(total(cash)).toBe(0);
    }

    expect(game.wallet.money).toBe(10);
});

it('still collects what is left on a closed till', () =>
{
    const { sled } = game.tills;
    payInto({ cash: sled.cash, values: [6], toss: TOSS, gap: 0 });
    standAt(AWAY, 1);
    standAt(sled.at, 1);
    expect(game.wallet.money).toBe(6);
});

it('puts what a full till has no room for on its top bill', () =>
{
    const { cash } = game.tills.counter;
    const full     = Array.from({ length: CAPACITY.till }, () => 1);
    expect(payInto({ cash, values: full, toss: TOSS, gap: 0 })).not.toContain(null);
    // with every bill still in the air there's no top one yet, so this one has to fit
    expect(payInto({ cash, values: [5], toss: TOSS, gap: 0 })).not.toContain(null);
    standAt(AWAY, 1);
    expect(payInto({ cash, values: [7], toss: TOSS, gap: 0 })).toEqual([null]);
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
