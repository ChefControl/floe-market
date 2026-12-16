// The garden tables (stage 2): seats out front, and the waiters who bring the plates out to them.
import { describe, expect, it } from 'vitest';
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
        const saved  = JSON.parse(localStorage.getItem('floe-market-v1')!);
        const onBelt = g.restaurant.beltSlots.filter(slot => slot.totalCount > 0).length;
        expect(saved.plates).toBe(onBelt + g.restaurant.servingPass.totalCount + garden.waiters[0].tray.totalCount);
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
