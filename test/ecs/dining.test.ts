// A restaurant at work, from a save: its seats, its waiters, and what its diners pay.
import { expect, it } from 'vitest';
import { platesOn } from '../../src/ecs/belt';
import type { Diner } from '../../src/ecs/diners';
import { addGoods, lastIn, total } from '../../src/ecs/goods';
import { cashIn } from '../../src/ecs/money';
import type { Restaurant } from '../../src/ecs/restaurant';
import { BAR, PASS, SLOTS } from '../../src/ecs/restaurantPlan';
import { bought, type SaveFixture } from '../saves';
import { Playing } from './playing';

const PLATE         = 300;
const PREMIUM_PLATE = 480;
const PREMIUM_BOX   = 560;
const LAST          = 0.999;

// With the kiosk shut, so every plate is for the diners.
function open(save: SaveFixture = {})
{
    const play                           = new Playing({ tiles: bought('sushi'), ...save });
    const { restaurant, reviews, tills } = play.game;

    return { play, restaurant, reviews, register: tills.register.cash };
}

function fillTheBar({ seats }: Restaurant)
{
    for (const seat of seats)
    {
        if (seat.row === null)
        {
            Object.assign(seat, { diner: {} });
        }
    }
}

function sendIn(play: Playing, diners: number)
{
    const { restaurant } = play.game;

    for (let i = 0; i < diners; i++)
    {
        restaurant.spawnT = 0;
        play.run(0.05);
    }

    restaurant.spawnT = Infinity;
}

// Its ends are round.
const isOnBar = ({ x, z }: Diner) => Math.hypot(Math.max(0, Math.abs(x - BAR.x) - BAR.L), z - BAR.z) < BAR.R;

const isSatIn = ({ state, x, z, seat }: Diner) => state !== 'walk' && Math.hypot(x - seat.pos.x, z - seat.pos.z) < 0.01;

it('a diner left waiting gives up with one star, paying for what they ate, and those who ate nothing pay nothing', () =>
{
    const { play, restaurant, reviews, register } = open({ plates: 1 });
    play.runUntil(() => restaurant.diners.length > 0);
    restaurant.diners[0].want = 4;
    restaurant.spawnT = Infinity;
    play.runUntil(() => reviews.length > 0, 70);
    expect(reviews[0]).toBe(1);
    play.run(2);
    expect(cashIn(register)).toBe(PLATE);
    restaurant.spawnT = 0;
    play.runUntil(() => reviews.length > 2, 120);
    play.run(2);
    expect(cashIn(register)).toBe(PLATE);
});

it('seats and chefs come as they are bought, each chef with a part of the belt, and the premium menu costs more', () =>
{
    const { play, restaurant } = open({ tiles: bought('sushi', 'kiosk'), fish: 2, rice: 2 });
    const { kiosk, belt }      = restaurant;
    restaurant.spawnT = kiosk.spawnT = Infinity;
    play.unlock('seats', 'chef', 'chef3', 'premium');
    expect([restaurant.seats.length, new Set(restaurant.chefs.map(({ q }) => q)).size, kiosk.price]).toEqual([18, 3, PREMIUM_BOX]);
    play.runUntil(() => platesOn(belt) > 0 && kiosk.stock.landed.length > 0, 15);
    expect(lastIn(belt.slots.find(slot => slot.landed.length)!)!.cargo.value).toBe(PREMIUM_PLATE);
    expect(lastIn(kiosk.stock)!.cargo.value).toBe(PREMIUM_BOX);
});

it('diners find their way to the extra seats, round either end of the bar', () =>
{
    const { play, restaurant } = open({ tiles: bought('sushi', 'seats'), plates: 30 });
    const extra                = restaurant.seats.slice(10);
    const reached              = new Set<unknown>();
    play.luck = () => LAST;
    play.runUntil(() =>
    {
        for (const diner of restaurant.diners)
        {
            expect(isOnBar(diner)).toBe(false);

            if (extra.includes(diner.seat) && isSatIn(diner))
            {
                reached.add(diner.seat);
            }
        }

        return reached.size === extra.length;
    }, 120);
    expect(extra).toHaveLength(8);
});

it('each row of tables seats eight more, with a waiter of its own by the serving counter', () =>
{
    const { play, restaurant } = open();
    const { seats, waiters }   = restaurant;
    const inGarden             = () => seats.filter(({ row }) => row !== null).length;
    expect([seats.length, inGarden(), waiters.length]).toEqual([10, 0, 0]);
    play.unlock('tables');
    expect([inGarden(), waiters.length]).toEqual([8, 1]);
    play.unlock('tables2');
    expect([inGarden(), waiters.length]).toEqual([16, 2]);

    for (const { home } of waiters)
    {
        expect(Math.hypot(home.x - PASS.x, home.z - PASS.z)).toBeLessThan(1.5);
    }
});

it('a waiter never takes plates off the belt', () =>
{
    const { play, restaurant } = open({ tiles: bought('sushi', 'tables'), plates: SLOTS });
    fillTheBar(restaurant);
    sendIn(play, 1);
    play.run(20);
    expect(restaurant.diners[0].state).toBe('wait');
    expect([platesOn(restaurant.belt), total(restaurant.pass) + total(restaurant.waiters[0].tray)]).toEqual([SLOTS, 0]);
});

it('a waiter carries several plates a trip, and the save counts the ones on their way', () =>
{
    const { play, restaurant } = open({ tiles: bought('sushi', 'tables', 'chef', 'chef3'), mods: { crew: 8 } });
    const { stores }           = play.game;
    const [waiter]             = restaurant.waiters;
    fillTheBar(restaurant);
    sendIn(play, 6);
    play.runUntil(() => restaurant.diners.every(({ state }) => state === 'wait'), 30);

    for (let i = 0; i < 12; i++)
    {
        addGoods(stores.ricePot, { kind: 'rice' });
        addGoods(stores.fishTray, { kind: 'fish' });
        addGoods(stores.fishTray, { kind: 'fish' });
    }

    play.runUntil(() => waiter.state === 'out', 30);
    expect(total(waiter.tray)).toBeGreaterThan(1);
    expect(total(waiter.tray)).toBeLessThanOrEqual(4);
    expect(play.saved().plates).toBe(platesOn(restaurant.belt) + total(restaurant.pass) + total(waiter.tray));
});
