import { describe, expect, it } from 'vitest';
import { withChefs } from '../src/ecs/marketSave';
import { platesOut } from '../src/ecs/restaurant';
import { STARTER_RICE } from '../src/ecs/stageChange';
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
        const game                  = await loadGame({ tiles: bought('sled'), c1: 3, c1c: 12, c2: 2, c2c: 6 });
        const { C1, SLED }          = game.counters;
        const { ricePot, register } = game.restaurant;
        const { restaurant: floor } = game.simulation;
        game.runUntil(() => C1.trading.queue[0]?.got > 0);
        const customer = C1.trading.queue[0];
        expect(floor.open).toBe(false);
        expect(game.simulation.farm.cells).toHaveLength(0);
        game.unlocks.applyUnlock({ id: 'sushi' });
        expect([C1.enabled, SLED.enabled]).toEqual([false, false]);
        expect(C1.trading.queue).toHaveLength(0);
        expect(floor.open).toBe(true);
        expect(game.simulation.farm.cells).toHaveLength(6); // the starting patch
        expect(floor.seats).toHaveLength(10);
        expect(floor.chefs).toHaveLength(1);
        expect(game.chefs.cooks).toHaveLength(2);
        expect(ricePot.totalCount).toBe(STARTER_RICE); // a delivery of rice, on its way
        game.run(2.5);
        const boxes = game.counters.TAKEOUT.stock.totalCount;
        expect(game.restaurant.fishTray.totalCount + withChefs(floor, 'fish') + platesOut(floor) + boxes).toBe(3 - customer.got + 2); // everything left on the counters, as fish or made up
        expect(game.cashAt({ cash: register })).toBe(12 + 6 + customer.got * 4);
        expect(game.rating.reviews).toHaveLength(0); // closing up isn't the customers' fault
        expect([C1.stock.totalCount, C1.cash.totalCount, SLED.stock.totalCount, SLED.cash.totalCount]).toEqual([0, 0, 0, 0]);
    });
});

describe('the kitchen', () =>
{
    it('a cook tosses a fish slice and a bag of rice to the chef, who makes plates and puts them on the belt', async () =>
    {
        const game                  = await open({ fish: 3, rice: 1 });
        const { fishTray, ricePot } = game.restaurant;
        const { restaurant: floor } = game.simulation;
        floor.spawnT = Infinity;
        game.run(0.1);
        expect(game.chefs.cooks.some(cook => cook.t > 0)).toBe(true);
        game.runUntil(() => game.restaurant.beltSlots.some(slot => slot.totalCount > 0), 10);
        game.run(5);
        expect(game.restaurant.beltSlots.filter(slot => slot.totalCount > 0)).toHaveLength(2); // a bag of rice makes two plates, then it's out
        expect(game.restaurant.beltSlots.find(slot => slot.totalCount > 0)!.all()[0].userData.cargo.value).toBe(300);
        expect([fishTray.totalCount, ricePot.totalCount, floor.portions]).toEqual([1, 0, 0]);
        expect(floor.chefs[0].state).toBe('idle');
        expect(game.chefs.cooks[0].g.arms[1].rotation.x).toBeCloseTo(-0.9);
    });
});

describe('diners', () =>
{
    it('come in through the gate, take plates as they pass, eat, pay at the register, review and go home', async () =>
    {
        const game                   = await open({ plates: 30 });
        const { register, REGISTER } = game.restaurant;
        const { restaurant: floor }  = game.simulation;
        game.runUntil(() => floor.diners.length > 0);
        const diner2 = floor.diners[0];
        const view   = game.diners.viewOf(diner2);
        expect(view.g.position.z).toBeGreaterThan(30); // out on the street
        game.runUntil(() => diner2.state === 'wait', 30);
        expect(view.g.position.y).toBeGreaterThan(0.3); // up on a stool
        game.runUntil(() => diner2.state === 'eat', 30);
        expect(view.bubble.visible).toBe(false);
        game.runUntil(() => diner2.state === 'leave', 30);
        const total = diner2.want * 300;
        expect(game.rating.reviews[0]).toBe(5);
        expect(view.stack).toHaveLength(0);
        game.runUntil(() => game.cashAt({ cash: register }) >= total);
        game.placePlayer(REGISTER.x, REGISTER.z);
        game.run(1);
        expect(game.wallet.money).toBeGreaterThanOrEqual(total);
        game.runUntil(() => !floor.diners.includes(diner2), 40);
        expect(view.g.parent).toBeNull();
    });
});
