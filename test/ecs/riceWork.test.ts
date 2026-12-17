// The terraces, the farmer and the rice porter at work, from a save.
import { describe, expect, it } from 'vitest';
import { FARM_HOME, isRipe, type Cell } from '../../src/ecs/farm';
import { FARM_DOOR, inHall } from '../../src/ecs/floorPlan';
import { lastIn, removeGoods, total } from '../../src/ecs/goods';
import { bought } from '../saves';
import { Playing } from './playing';

const RIPENS       = 30.1;
const PATCH_GROW   = 15;
const WITHIN_REACH = 1.4;
const FIELD_GROW   = 30;

it('the first patch ripens in 15 seconds, and 30 as part of a terrace, however well trained the kitchen is', () =>
{
    const play   = new Playing({ tiles: bought('sushi'), mods: { crew: 8 } });
    const [cell] = play.game.farm.cells;
    cell.grow = 0;
    play.run(PATCH_GROW - 0.2);
    expect(isRipe(cell)).toBe(false);
    play.run(0.3);
    expect(isRipe(cell)).toBe(true);
    play.unlock('paddy');
    cell.grow = 0;
    play.run(1);
    expect(cell.grow).toBeCloseTo(1 / FIELD_GROW, 2);
});

describe('the farmer', () =>
{
    it('sweeps the ripe clumps either side of the one they came for in the same cut', () =>
    {
        const play                        = new Playing({ tiles: bought('sushi', 'paddy', 'farmer') });
        const { farm: { cells, farmer } } = play.game;

        for (const cell of cells)
        {
            cell.grow = 1;
        }

        // from the middle of a row, with one on either side
        const beside = (at: Cell) => cells.filter(cell => cell !== at && cell.z === at.z && Math.abs(cell.x - at.x) < WITHIN_REACH);
        const middle = cells.find(cell => beside(cell).length === 2)!;
        Object.assign(farmer!, { x: middle.x, z: middle.z });
        play.runUntil(() => farmer!.state === 'cut', 20);
        play.runUntil(() => farmer!.state === 'seek', 2);
        expect([middle, ...beside(middle)].filter(isRipe)).toEqual([]);
    });

    it('goes home when nothing is ripe', () =>
    {
        const play              = new Playing({ tiles: bought('sushi', 'paddy', 'farmer') });
        const { cells, farmer } = play.game.farm;
        play.run(RIPENS);
        play.runUntil(() => farmer!.state === 'cut', 20);

        for (const cell of cells)
        {
            cell.grow = 0;
            cell.taken = false;
        }

        play.run(8);
        expect(farmer).toMatchObject({ x: expect.closeTo(FARM_HOME.x, 1), z: expect.closeTo(FARM_HOME.z, 1) });
    });
});

describe('the rice porter', () =>
{
    function withPorter(field: number, rice = 0)
    {
        const play = new Playing({ tiles: bought('sushi', 'paddy', 'porter'), field, rice });
        // nobody to cook for, and a chef who never starts
        play.game.restaurant.spawnT = Infinity;
        play.game.restaurant.chefs[0].state = 'fetch';

        return { play, porter: play.game.farm.porter!, stores: play.game.stores };
    }

    it('carries harvested rice in through the farm door to the kitchen line, and goes back for more', () =>
    {
        const { play, porter, stores } = withPorter(3);
        play.runUntil(() => inHall(porter), 20);
        expect(porter.z).toBeGreaterThan(FARM_DOOR.z0);
        expect(porter.z).toBeLessThan(FARM_DOOR.z1);
        play.runUntil(() => stores.ricePot.landed.length === 3, 20);
        play.runUntil(() => porter.state === 'load', 40);
    });

    it('carries up to 18 bags a trip', () =>
    {
        const { play, porter } = withPorter(30);
        play.runUntil(() => porter.state === 'toPot', 10);
        expect(total(porter.back)).toBe(18);
    });

    it('waits with its load while the pot is full', () =>
    {
        const { play, porter, stores } = withPorter(8, 48);
        play.runUntil(() => porter.state === 'unload', 40);
        play.run(2);
        expect(total(porter.back)).toBe(8);
        removeGoods(lastIn(stores.ricePot)!);
        play.run(1);
        expect(total(porter.back)).toBe(7);
    });
});
