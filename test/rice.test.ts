// The rice side of the chain (stage 2): the terraces, harvesting them, the farmer and the rice porter.
import { describe, expect, it } from 'vitest';
import { FARM_HOME } from '../src/ecs/farm';
import { bought, loadGame } from './helpers';

const ripen = (game: Awaited<ReturnType<typeof loadGame>>) => game.run(30.1);

describe('terraces', () =>
{
    it('start as a small patch by the farm door, and are planted one at a time', async () =>
    {
        const game            = await loadGame({ tiles: bought('sushi') });
        const { farm: field } = game.simulation;
        expect(field.cells).toHaveLength(6);
        expect(field.cells.every(cell => cell.x > -15 && cell.z > 1)).toBe(true); // the bottom terrace's corner nearest the door
        game.unlocks.applyUnlock({ id: 'paddy' });
        expect(field.cells).toHaveLength(18);
        expect(field.cells.every(cell => game.rice.viewOf(cell).g.position.y === game.layout.TERRACES[0].top)).toBe(true);
        game.unlocks.applyUnlock({ id: 'plot2' });
        game.unlocks.applyUnlock({ id: 'plot3' });
        expect(field.cells).toHaveLength(54);
        expect(field.planted).toEqual([0, 1, 2]);
    });

    it('grow rice the player harvests by wading through it', async () =>
    {
        const game            = await loadGame({ tiles: bought('sushi', 'paddy') });
        const { farm: field } = game.simulation;
        const cell            = field.cells[0];
        expect(game.rice.viewOf(cell).heads.visible).toBe(false);
        ripen(game);
        expect(field.cells.every(x => x.grow >= 1 && game.rice.viewOf(x).heads.visible)).toBe(true);
        game.placePlayer(cell.x, cell.z);
        game.run(0.5);
        expect(game.player.back.count('rice')).toBeGreaterThan(0);
        expect(cell.grow).toBeLessThan(1); // replanted
    });
});

describe('the starting patch', () =>
{
    it('grows just fast enough for the first customers, and terraces at a set pace, upgrades or not', async () =>
    {
        const game                            = await loadGame({ tiles: bought('sushi'), mods: { crew: 8 } });
        const { farm: field }                 = game.simulation;
        const { SPAWN_EVERY, PLATES_PER_BAG } = game.restaurant;
        // six bags of two plates each, ripening as fast as diners eat them at five stars: one every 3.5s / 1.4, two plates each
        const grow = field.cells.length * PLATES_PER_BAG / (2 * 1.4 / SPAWN_EVERY);
        expect(grow).toBeCloseTo(15);
        const cell = field.cells[0];
        cell.grow = 0;
        game.run(1);
        expect(cell.grow).toBeCloseTo(1 / grow, 2); // even with the kitchen crew fully upgraded
        game.unlocks.applyUnlock({ id: 'paddy' });
        cell.grow = 0;
        game.run(1);
        expect(cell.grow).toBeCloseTo(1 / 30, 2); // planted with the rest of the terrace, it grows with it
    });
});

describe('farmer', () =>
{
    it('harvests ripe rice onto the stack on the path', async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'paddy', 'plot2', 'farmer') });
        ripen(game);
        game.runUntil(() => game.rice.fieldStack.items.length >= 3, 20);
        expect(game.rice.riceFarmer()!.g.parent).not.toBeNull();
    });

    it('works the upper terraces too, standing on them', async () =>
    {
        const game   = await loadGame({ tiles: bought('sushi', 'paddy', 'plot2', 'farmer') });
        const farmer = game.rice.riceFarmer()!;
        game.simulation.farm.cells.slice(0, 18).forEach(cell =>
        {
            cell.grow = -2;
        }); // the bottom terrace won't be ripe for a while
        ripen(game);
        game.runUntil(() => farmer.worker.state === 'cut', 20);
        expect(farmer.g.position.y).toBeCloseTo(game.layout.TERRACES[1].top);
    });

    it('sweeps the ripe clumps either side of the one they came for in the same cut', async () =>
    {
        const game   = await loadGame({ tiles: bought('sushi', 'paddy', 'farmer') });
        const farmer = game.rice.riceFarmer()!;
        ripen(game);
        game.runUntil(() => farmer.worker.state === 'cut', 20);
        game.runUntil(() => farmer.worker.state === 'seek', 2);
        expect(game.rice.fieldStack.totalCount).toBeGreaterThanOrEqual(2);
    });

    it('waits by the last plant when the stack is full, and goes home when nothing is ripe', async () =>
    {
        const game   = await loadGame({ tiles: bought('sushi', 'paddy', 'farmer'), field: 40 });
        const farmer = game.rice.riceFarmer()!;
        ripen(game);
        game.runUntil(() => farmer.worker.state === 'cut', 20);
        game.run(2);
        expect(farmer.worker.state).toBe('cut');
        expect(game.rice.fieldStack.items).toHaveLength(40);
        game.rice.fieldStack.take();
        game.runUntil(() => farmer.worker.state === 'seek');
        game.simulation.farm.cells.forEach(cell =>
        {
            cell.grow = 0;
        });
        game.run(6);
        expect(farmer.g.position.distanceTo(game.util.V(FARM_HOME.x, farmer.g.position.y, FARM_HOME.z))).toBeLessThan(0.1);
    });
});

describe('rice porter', () =>
{
    it('carries harvested rice in through the farm door to the kitchen line', async () =>
    {
        const game        = await loadGame({ tiles: bought('sushi', 'paddy', 'porter'), field: 3 });
        const { ricePot } = game.restaurant;
        game.restaurant.sushi.spawnT = Infinity;
        game.restaurant.sushi.chefs[0].state = 'fetch'; // keep the chef from using it
        const porter = game.rice.ricePorter()!;
        let indoors  = false;
        game.runUntil(() =>
        {
            indoors ||= game.layout.inHall(porter.g.position);

            return ricePot.items.length === 3;
        }, 40);
        expect(indoors).toBe(true);
        game.runUntil(() => porter.worker.state === 'load', 40); // and heads back for more
    });

    it('carries up to 18 bags a trip', async () =>
    {
        const game   = await loadGame({ tiles: bought('sushi', 'paddy', 'porter'), field: 30 });
        const porter = game.rice.ricePorter()!;
        game.runUntil(() => porter.worker.state === 'toPot', 10);
        expect(porter.back.totalCount).toBe(18);
    });

    it('waits with its load while the pot is full', async () =>
    {
        const game   = await loadGame({ tiles: bought('sushi', 'paddy', 'porter'), field: 8, rice: 48 });
        const porter = game.rice.ricePorter()!;
        game.restaurant.sushi.chefs[0].state = 'fetch';
        game.runUntil(() => porter.worker.state === 'unload', 40);
        game.run(2);
        expect(porter.back.totalCount).toBe(8);
    });
});
