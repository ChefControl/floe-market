// The rice side of the chain (stage 2): the terraces, harvesting them and the farmer.
import { describe, expect, it } from 'vitest';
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
});
