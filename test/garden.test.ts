// The garden tables (stage 2): seats out front, and the waiters who bring the plates out to them.
import { describe, expect, it } from 'vitest';
import { For } from '../src/ecs/diners';
import { stockOf } from '../src/ecs/goods';
import { platesOut } from '../src/ecs/restaurant';
import { PASS } from '../src/ecs/restaurantPlan';
import { bought, loadGame } from './helpers';

type Game = Awaited<ReturnType<typeof loadGame>>;

async function setup(...ids: string[])
{
    const game   = await loadGame({ tiles: bought('sushi', ...ids), mods: { crew: 8 } });
    const garden = await import('../src/garden');

    return { g: game, garden };
}

// Fills the bar's seats, so the next diners go to the garden.
const fillBar = (game: Game) =>
{
    for (const seat2 of game.simulation.restaurant.seats.filter(seat2 => seat2.row === null))
    {
        seat2.diner = {} as never;
    }
};

function plateOwner(game: Game)
{
    const { landed, inbound } = stockOf(game.simulation.restaurant.pass);

    return landed.concat(inbound)[0].get(For)!.diner;
}

function spawn(game: Game, count = 1)
{
    const { restaurant: floor } = game.simulation;

    for (let i = 0; i < count; i++)
    {
        floor.spawnT = 0;
        game.run(0.05);
    }

    floor.spawnT = Infinity;

    return floor.diners.slice(-count);
}

function deliverFish(game: Awaited<ReturnType<typeof loadGame>>, fillets: number)
{
    for (let i = 0; i < fillets; i++)
    {
        game.restaurant.fishTray.receive({ mesh: game.items.newFillet(), dur: 0.6, arc: 1.6 });
    }
}

function fillBelt(game: Awaited<ReturnType<typeof loadGame>>)
{
    const { beltSlots, platePrice } = game.restaurant;

    for (const slot of beltSlots)
    {
        slot.put(game.items.newPlate({ value: platePrice(), premium: false }));
    }
}

describe('garden tables', () =>
{
    it('each row seats eight more diners, with a waiter of its own by the serving counter', async () =>
    {
        const { g, garden } = await setup();
        const seats         = g.simulation.restaurant.seats;
        expect(seats).toHaveLength(10);
        g.unlocks.applyUnlock({ id: 'tables' });
        expect(seats.filter(seat2 => seat2.row !== null)).toHaveLength(8);
        expect(garden.waiters).toHaveLength(1);
        g.unlocks.applyUnlock({ id: 'tables2' });
        expect(seats.filter(seat2 => seat2.row !== null)).toHaveLength(16);
        expect(garden.waiters).toHaveLength(2);

        for (const waiter of garden.waiters)
        {
            expect(Math.hypot(waiter.waiter.home.x - PASS.x, waiter.waiter.home.z - PASS.z)).toBeLessThan(1.5);
        }
    });

    it('chefs put garden orders on the serving counter, and the waiter carries them out to diners who eat and pay', async () =>
    {
        const { g, garden }             = await setup('tables');
        const { register, servingPass } = g.restaurant;
        fillBar(g);
        const [diner2] = spawn(g);
        expect(diner2.seat.row).toBe(0);
        g.runUntil(() => diner2.state === 'wait', 30);
        deliverFish(g, 12);

        for (let i = 0; i < 6; i++)
        {
            g.restaurant.ricePot.put(g.items.newRice());
        }

        g.runUntil(() => servingPass.totalCount > 0, 30);
        expect(g.restaurant.beltSlots.filter(slot => slot.totalCount > 0)).toHaveLength(0); // not on the belt
        expect(plateOwner(g)).toBe(diner2);
        g.runUntil(() => garden.waiters[0].tray.totalCount > 0, 10);
        g.runUntil(() => diner2.state === 'leave', 60);
        g.run(1);
        expect(g.cashAt({ cash: register })).toBe(diner2.want * g.restaurant.platePrice()); // paid on the way out
        g.runUntil(() => garden.waiters[0].waiter.state === 'home', 20);
        expect(garden.waiters[0].tray.totalCount).toBe(0);
    });

    it('never takes plates off the belt', async () =>
    {
        const { g, garden } = await setup('tables', 'tables2');
        fillBar(g);
        fillBelt(g);
        spawn(g, 3);
        g.run(15);
        expect(g.restaurant.beltSlots.filter(slot => slot.totalCount > 0)).toHaveLength(30);
        expect(garden.waiters.every(waiter => waiter.tray.totalCount === 0)).toBe(true);
    });

    it('keeps cooking for the garden when the belt is full', async () =>
    {
        const { g } = await setup('tables');
        fillBelt(g);
        deliverFish(g, 12);

        for (let i = 0; i < 6; i++)
        {
            g.restaurant.ricePot.put(g.items.newRice());
        }

        fillBar(g);
        const [diner2] = spawn(g);
        g.runUntil(() => diner2.state === 'leave', 60);
        expect(g.rating.reviews[g.rating.reviews.length - 1]).toBeGreaterThan(1);
    });

    it('a diner stops waiting once their plate is made, so the waiter costs them nothing', async () =>
    {
        const { g, garden } = await setup('tables');
        deliverFish(g, 12);

        for (let i = 0; i < 6; i++)
        {
            g.restaurant.ricePot.put(g.items.newRice());
        }

        fillBar(g);
        const [diner2] = spawn(g);
        g.runUntil(() => diner2.coming > 0, 30);
        const waited = diner2.wait;
        const waiter = garden.waiters[0];
        Object.assign(waiter.waiter.home, { x: 40, z: 40 }); // a waiter who wanders off before picking it up
        g.run(5);
        expect(diner2.wait).toBe(waited);
        expect(diner2.state).toBe('wait');
    });

    it('carries several plates a trip', async () =>
    {
        const { g, garden } = await setup('tables', 'chef', 'chef3');
        fillBar(g);
        const diners = spawn(g, 6);
        // everyone sits down before the kitchen gets anything, so the chefs' plates come out together
        g.runUntil(() => diners.every(diner2 => diner2.state === 'wait'), 30);
        deliverFish(g, 24);

        for (let i = 0; i < 12; i++)
        {
            g.restaurant.ricePot.put(g.items.newRice());
        }

        const waiter = garden.waiters[0];
        g.runUntil(() => waiter.waiter.state === 'out', 30);
        expect(waiter.tray.totalCount).toBeGreaterThan(1);
        expect(waiter.tray.totalCount).toBeLessThanOrEqual(4);
    });

    it('counts plates on the serving counter and the trays when saving', async () =>
    {
        const { g, garden } = await setup('tables');
        deliverFish(g, 12);

        for (let i = 0; i < 6; i++)
        {
            g.restaurant.ricePot.put(g.items.newRice());
        }

        fillBar(g);
        spawn(g, 3);
        g.runUntil(() => g.restaurant.servingPass.totalCount + garden.waiters[0].tray.totalCount > 0, 30);
        g.saveMod.save();
        const saved = JSON.parse(localStorage.getItem('floe-market-v1')!);
        expect(saved.plates).toBe(platesOut(g.simulation.restaurant));
    });

    it('keeps the player out of the tables and the serving counter', async () =>
    {
        const { g } = await setup('tables');
        g.placePlayer(4.5, 19.9);
        g.run(0.05);
        const point = g.standing;
        expect(Math.abs(point.x - 4.5) > 0.44 || Math.abs(point.z - 19.9) > 0.87).toBe(true);
        g.placePlayer(PASS.x, PASS.z + PASS.d / 2 + 0.1);
        g.run(0.05);
        expect(point.z).toBeGreaterThanOrEqual(PASS.z + PASS.d / 2 + 0.3 - 1e-6);
    });
});
