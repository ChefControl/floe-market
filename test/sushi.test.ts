import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame, type SaveFixture } from './helpers';

async function open(save: SaveFixture = {})
{
    const game = await loadGame({ tiles: bought('sushi'), ...save });
    game.counters.TAKEOUT.stock.cap = 0;
    game.counters.TAKEOUT.trading.plan.maxQueue = 0;

    return game;
}

describe('opening the restaurant', () =>
{
    it('replaces the counters: their queue pays up and leaves, their fillets and cash move over, rice is planted', async () =>
    {
        const game                                                              = await loadGame({ tiles: bought('sled'), c1: 3, c1c: 12, c2: 2, c2c: 6 });
        const { C1, SLED }                                                      = game.counters;
        const { sushi, ricePot, register, STARTER_RICE, sushiStock, withChefs } = game.restaurant;
        game.runUntil(() => C1.trading.queue[0]?.got > 0);
        const customer = C1.trading.queue[0];
        expect(sushi.built).toBe(false);
        expect(game.simulation.farm.cells).toHaveLength(0);
        game.unlocks.applyUnlock({ id: 'sushi' });
        expect([C1.enabled, SLED.enabled]).toEqual([false, false]);
        expect(C1.trading.queue).toHaveLength(0);
        expect(sushi.built).toBe(true);
        expect(game.simulation.farm.cells).toHaveLength(6); // the starting patch
        expect(sushi.seats).toHaveLength(10);
        expect(sushi.chefs).toHaveLength(1);
        expect(sushi.cooks).toHaveLength(2);
        expect(ricePot.totalCount).toBe(STARTER_RICE); // a delivery of rice, on its way
        game.run(2.5);
        const ss    = sushiStock();
        const boxes = game.counters.TAKEOUT.stock.totalCount;
        expect(game.restaurant.fishTray.totalCount + withChefs().fishWithChefs + ss.plates + boxes).toBe(3 - customer.got + 2); // everything left on the counters, as fish or made up
        expect(game.cashAt({ cash: register })).toBe(12 + 6 + customer.got * 4);
        expect(game.rating.reviews).toHaveLength(0); // closing up isn't the customers' fault
        expect([C1.stock.totalCount, C1.cash.totalCount, SLED.stock.totalCount, SLED.cash.totalCount]).toEqual([0, 0, 0, 0]);
    });
});

describe('the kitchen', () =>
{
    it('a cook tosses a fish slice and a bag of rice to the chef, who makes plates and puts them on the belt', async () =>
    {
        const game                         = await open({ fish: 3, rice: 1 });
        const { sushi, fishTray, ricePot } = game.restaurant;
        sushi.spawnT = Infinity;
        game.run(0.1);
        expect(sushi.cooks.some(cook => cook.t > 0)).toBe(true);
        game.runUntil(() => sushi.slots.some(Boolean), 10);
        game.run(5);
        expect(sushi.slots.filter(Boolean)).toHaveLength(2); // a bag of rice makes two plates, then it's out
        expect(sushi.slots.find(Boolean)!.userData.cargo.value).toBe(300);
        expect([fishTray.totalCount, ricePot.totalCount, sushi.portions]).toEqual([1, 0, 0]);
        expect(sushi.chefs[0].state).toBe('idle');
        expect(sushi.cooks[0].g.arms[1].rotation.x).toBeCloseTo(-0.9);
    });
});

describe('diners', () =>
{
    it('come in through the gate, take plates as they pass, eat, pay at the register, review and go home', async () =>
    {
        const game                          = await open({ plates: 30 });
        const { sushi, register, REGISTER } = game.restaurant;
        game.runUntil(() => sushi.diners.length > 0);
        const diner2 = sushi.diners[0];
        expect(diner2.g.position.z).toBeGreaterThan(30); // out on the street
        game.runUntil(() => diner2.state === 'wait', 30);
        expect(diner2.g.position.y).toBeGreaterThan(0.3); // up on a stool
        game.runUntil(() => diner2.state === 'eat', 30);
        expect(diner2.bubble.visible).toBe(false);
        game.runUntil(() => diner2.state === 'leave', 30);
        const total = diner2.want * 300;
        expect(game.rating.reviews[0]).toBe(5);
        expect(diner2.stack).toHaveLength(0);
        game.runUntil(() => game.cashAt({ cash: register }) >= total);
        game.placePlayer(REGISTER.x, REGISTER.z);
        game.run(1);
        expect(game.wallet.money).toBeGreaterThanOrEqual(total);
        game.runUntil(() => !sushi.diners.includes(diner2), 40);
        expect(diner2.g.parent).toBeNull();
    });

    it('a diner left waiting gives up with 1★, paying for what they ate', async () =>
    {
        const game                = await open({ plates: 1 });
        const { sushi, register } = game.restaurant;
        game.runUntil(() => sushi.diners.length > 0);
        sushi.diners[0].want = 4;
        sushi.spawnT = Infinity; // just the one, so the plate is theirs
        game.runUntil(() => game.rating.reviews.length > 0, 70);
        expect(game.rating.reviews[0]).toBe(1);
        game.runUntil(() => game.cashAt({ cash: register }) === 300);
        sushi.spawnT = 0;
        game.runUntil(() => game.rating.reviews.length > 2, 120); // the next ones eat nothing and leave without paying
        game.run(2);
        expect(game.cashAt({ cash: register })).toBe(300);
    });

    it('fold bills into the top one when the register is full', async () =>
    {
        const game         = await open({ plates: 30, cash: 300 });
        const { register } = game.restaurant;
        register.cap = register.items.length;
        game.runUntil(() => game.cashAt({ cash: register }) > 300, 60);
        expect(register.items).toHaveLength(1);
    });
});

describe('restaurant upgrades', () =>
{
    it('more seats, more chefs and the premium menu', async () =>
    {
        const game        = await loadGame({ tiles: bought('sushi', 'kiosk'), fish: 2, rice: 2 });
        const { sushi }   = game.restaurant;
        const { TAKEOUT } = game.counters;
        sushi.spawnT = Infinity;
        TAKEOUT.trading.plan.maxQueue = 0;
        game.unlocks.applyUnlock({ id: 'seats' });
        expect(sushi.seats).toHaveLength(18);
        game.unlocks.applyUnlock({ id: 'chef' });
        game.unlocks.applyUnlock({ id: 'chef3' });
        expect(sushi.chefs).toHaveLength(3);
        expect(new Set(sushi.chefs.map(chef => chef.q)).size).toBe(3); // each puts plates on its own stretch of belt
        game.unlocks.applyUnlock({ id: 'premium' });
        expect(TAKEOUT.price).toBe(560);
        game.runUntil(() => sushi.slots.some(Boolean) && TAKEOUT.stock.items.length > 0, 15);
        expect(sushi.slots.find(Boolean)!.userData.cargo.value).toBe(480);
        expect(TAKEOUT.stock.items[0].userData.cargo.value).toBe(560);
    });

    it('diners find their way to the extra seats, round either end of the bar', async () =>
    {
        const game      = await open({ tiles: bought('sushi', 'seats'), plates: 30 });
        const { sushi } = game.restaurant;
        const extra     = sushi.seats.slice(10);
        vi.spyOn(Math, 'random').mockReturnValue(0.999); // always pick the last free seat
        const reached = new Set<unknown>();
        game.runUntil(() =>
        {
            for (const seat of extra)
            {
                if (seat.diner && seat.diner.state !== 'walk' && seat.diner.g.position.distanceTo(seat.pos) < 0.01)
                {
                    reached.add(seat);
                }
            }

            return reached.size === extra.length;
        }, 120);
        expect(reached.size).toBe(extra.length);
    });
});
