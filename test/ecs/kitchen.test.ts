// The chefs in the simulation alone, with nothing to draw them.
import { beforeEach, expect, it } from 'vitest';
import { platesOn } from '../../src/ecs/belt';
import { addSeats } from '../../src/ecs/diners';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, lastIn, total, type Kind, type Stock } from '../../src/ecs/goods';
import { hireChef, type Chef } from '../../src/ecs/kitchen';
import { saveGoods } from '../../src/ecs/marketSave';
import { platesOut, type Restaurant } from '../../src/ecs/restaurant';
import { seatsInRow, SLOTS } from '../../src/ecs/restaurantPlan';
import { IDLE } from './idle';

const TICK = 1 / 60;

let game: Game;
let restaurant: Restaurant;
let chef: Chef;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    ({ restaurant } = game);
    restaurant.open = true;
    restaurant.spawnT = Infinity;
    game.tills.counter.open = false;
    chef = hireChef(restaurant);
});

function run(seconds: number, { calm = false } = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.offer.isPlaying = calm;
        game.tick(TICK, IDLE);
    }
}

function fill(stock: Stock, kind: Kind, pieces: number)
{
    for (let i = 0; i < pieces; i++)
    {
        addGoods(stock, { kind, value: 1 });
    }
}

function stockUp(fish: number, rice: number)
{
    fill(game.stores.fishTray, 'fish', fish);
    fill(game.stores.ricePot, 'rice', rice);
}

it('a bag of rice and two fish make two plates for the belt', () =>
{
    stockUp(3, 1);
    run(TICK);
    expect([chef.state, restaurant.portions, total(chef.board)]).toEqual(['fetch', 1, 2]);
    run(10);
    expect([platesOn(restaurant.belt), total(game.stores.fishTray), total(game.stores.ricePot)]).toEqual([2, 1, 0]);
    expect([chef.state, restaurant.portions]).toEqual(['idle', 0]);
});

it('a save made while they work puts the fish and rice back, or counts the plate, and never both', () =>
{
    stockUp(1, 1);
    const seen = new Set<string>();

    for (let i = 0; i < 4 / TICK; i++)
    {
        run(TICK);
        const { fish, rice } = saveGoods(game);
        seen.add(JSON.stringify([fish, rice, platesOut(restaurant)]));
    }

    expect([...seen]).toEqual(['[1,1,0]', '[0,0,1]']);
});

it('with the belt full a chef holds the plate, until the garden wants it', () =>
{
    restaurant.belt.slots.forEach(slot => fill(slot, 'plate', 1));
    stockUp(1, 1);
    run(6);
    expect([chef.state, platesOut(restaurant)]).toEqual(['ready', SLOTS + 1]);
    addSeats(restaurant, seatsInRow(0));
    restaurant.spawnT = 0;
    run(TICK);
    restaurant.spawnT = Infinity;
    run(20);
    expect([chef.state, total(restaurant.pass), restaurant.diners[0].coming]).toEqual(['idle', 1, 1]);
});

it('a box and a plate take turns from the start, while the kiosk wants boxes', () =>
{
    const { kiosk } = restaurant;
    kiosk.till.open = true;
    kiosk.spawnT = kiosk.passT = Infinity;
    const made: string[] = [];
    Object.assign(restaurant.kitchenWatch, { boxed: () => made.push('box'), plated: () => made.push('plate') });
    stockUp(4, 2);
    run(20);
    expect(made).toEqual(['box', 'plate', 'box', 'plate']);
    expect([total(kiosk.stock), platesOn(restaurant.belt)]).toEqual([2, 2]);
});

it('packs every other one as a box while the kiosk wants them, at the prices of the moment', () =>
{
    const { kiosk } = restaurant;
    kiosk.till.open = true;
    kiosk.spawnT = kiosk.passT = Infinity;
    stockUp(12, 6);
    run(40);
    expect([total(kiosk.stock), platesOn(restaurant.belt)]).toEqual([4, 8]);
    expect(lastIn(kiosk.stock)!.cargo.value).toBe(kiosk.price);
    restaurant.premium = true;
    stockUp(1, 1);
    run(6);
    const prices = restaurant.belt.slots.flatMap(slot => slot.landed.map(plate => plate.cargo.value));
    expect(new Set(prices)).toEqual(new Set([300, 480]));
});

it('when a scene starts mid-toss the fish still lands, but nobody slices until it is over', () =>
{
    stockUp(1, 1);
    run(TICK);
    run(3, { calm: true });
    expect(chef.state).toBe('slice');
    const { t: seconds } = chef;
    run(3, { calm: true });
    expect(chef.t).toBe(seconds);
    run(2);
    expect(platesOn(restaurant.belt)).toBe(1);
});
