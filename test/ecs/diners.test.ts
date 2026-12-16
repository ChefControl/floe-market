// The restaurant's diners, belt and waiters in the simulation alone, with nothing to draw them.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { platesOn } from '../../src/ecs/belt';
import { addSeats, owed, type Diner } from '../../src/ecs/diners';
import { createGame, type Game } from '../../src/ecs/game';
import { markFor, nextGardenOrder, shareWithGarden } from '../../src/ecs/gardenOrders';
import { addGoods, landedIn, stockOf, total } from '../../src/ecs/goods';
import { cashIn } from '../../src/ecs/money';
import { platesOut, unpaidMeals, type Restaurant } from '../../src/ecs/restaurant';
import { FIRST_SEATS, PATIENCE, seatAtBar, seatsInRow, SLOTS } from '../../src/ecs/restaurantPlan';
import { hireWaiter } from '../../src/ecs/waiters';
import type { Entity } from '../../src/vendor/koota/index';
import { FACTS } from './delivery';

const TICK  = 1 / 60;
const PRICE = 100;

let game: Game;
let restaurant: Restaurant;
let seen: string[];

beforeEach(() =>
{
    // half the luck means everyone wants two plates
    game = createGame(() => 0.5);
    ({ restaurant } = game);
    restaurant.open = true;
    game.tills.counter.open = false;
    restaurant.spawnT = Infinity;
    seen = [];
    Object.assign(restaurant.watch, { left: (_: Diner, stars: number) => seen.push(`left ${stars}`), gone: () => seen.push('gone') });
});

afterEach(() => game.stop());

function run(seconds: number, { calm = false } = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { steer: () => null, upstairs: true, away: false, calm, market: () => FACTS });
    }
}

function welcome()
{
    restaurant.spawnT = 0;
    run(TICK);
    restaurant.spawnT = Infinity;

    return restaurant.diners[restaurant.diners.length - 1];
}

const addPlate = (stock: Entity) => addGoods({ world: game.world, stock, cargo: { kind: 'plate', value: PRICE } });

function fillBelt(plates = SLOTS)
{
    for (const slot of restaurant.belt.slots.slice(0, plates))
    {
        addPlate(slot);
    }
}

function platesFor(diner: Diner, plates: number)
{
    for (let i = 0; i < plates; i++)
    {
        markFor(addPlate(restaurant.pass), diner);
    }
}

it('a diner walks in, eats what they want off the belt, pays, leaves five stars and goes home', () =>
{
    addSeats(restaurant, FIRST_SEATS.map(seatAtBar));
    fillBelt();
    const diner = welcome();
    run(60);
    expect(seen).toEqual(['left 5', 'gone']);
    expect(diner.want).toBe(2);
    expect(cashIn(game.tills.register.cash)).toBe(2 * PRICE);
    expect([platesOn(restaurant.belt), platesOut(restaurant), unpaidMeals(restaurant)]).toEqual([SLOTS - 2, SLOTS - 2, 0]);
    expect([restaurant.diners, diner.seat.diner, diner.table.isAlive()]).toEqual([[], null, false]);
    expect(game.reviews).toEqual([5]);
});

it('one who gets nothing gives up, pays nothing and leaves one star', () =>
{
    addSeats(restaurant, FIRST_SEATS.map(seatAtBar));
    welcome();
    run(PATIENCE + 25);
    expect(seen[0]).toBe('left 1');
    expect(cashIn(game.tills.register.cash)).toBe(0);
});

it('nobody comes when every seat is taken', () =>
{
    addSeats(restaurant, [seatAtBar([0, 1])]);
    welcome();
    restaurant.spawnT = 0;
    run(TICK);
    expect(restaurant.diners).toHaveLength(1);
    expect(restaurant.spawnT).toBeGreaterThan(0);
});

it('a waiter carries both plates of one diner out in one go: one to eat, one next to it', () =>
{
    addSeats(restaurant, seatsInRow(0));
    const waiter = hireWaiter(restaurant, 0);
    const diner  = welcome();
    run(20);
    expect([diner.state, owed(diner)]).toEqual(['wait', 2]);
    const { wait } = diner;
    platesFor(diner, 2);
    expect(owed(diner)).toBe(0);
    run(TICK);
    expect([waiter.waited > 0, total(waiter.tray), platesOut(restaurant)]).toEqual([true, 2, 2]);

    for (let i = 0; i < 20 / TICK && !landedIn(diner.table); i++)
    {
        run(TICK);
    }

    expect(diner).toMatchObject({ state: 'eat', coming: 0, wait });
    expect(stockOf(diner.table).landed).toHaveLength(2);
    run(20);
    expect(seen).toEqual(['left 5', 'gone']);
    expect([waiter.state, total(waiter.tray)]).toEqual(['home', 0]);
});

it('a plate whose diner has left goes to another who still wants one', () =>
{
    addSeats(restaurant, seatsInRow(0));
    const first  = welcome();
    const second = welcome();
    run(20);
    platesFor(first, 1);
    first.state = 'leave';
    first.path = [{ x: 0, z: 0 }];
    run(TICK);
    expect(second.coming).toBe(1);
    expect(owed(second)).toBe(1);
});

it('the kitchen makes garden plates for whoever has nothing coming first, and takes turns with a bar that is short', () =>
{
    addSeats(restaurant, seatsInRow(0).slice(0, 2));
    const first  = welcome();
    const second = welcome();
    run(20);
    second.wait = first.wait + 1;
    expect(nextGardenOrder(restaurant)).toBe(second);
    platesFor(second, 1);
    expect(nextGardenOrder(restaurant)).toBe(first);
    addSeats(restaurant, [seatAtBar([0, 1])]);
    welcome();
    run(20);
    expect([1, 2, 3, 4].map(() => shareWithGarden(restaurant) !== null)).toEqual([true, false, true, false]);
    fillBelt(1);
    expect([1, 2].map(() => shareWithGarden(restaurant) !== null)).toEqual([true, true]);
});

it('during a scene the belt stands still and nobody loses patience', () =>
{
    addSeats(restaurant, FIRST_SEATS.map(seatAtBar));
    const diner = welcome();
    run(20);
    const { wait }      = diner;
    const { offset, t } = restaurant.belt;
    run(5, { calm: true });
    expect([diner.wait, restaurant.belt.offset, restaurant.belt.t]).toEqual([wait, offset, t]);
});
