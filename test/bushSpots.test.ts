import { describe, expect, it } from 'vitest';
import { bushReach, bushSize, clearSpot, isInDrift } from '../src/woods/bushSpots';
import { HEAPS } from '../src/ground/snowPlaces';

const ROAD_EDGE  = 5;
const MOST_APART = 7 / 6;

const pastTheRoad = (x: number) => x > ROAD_EDGE;

describe('the round bushes', () =>
{
    it('are 0.6 to 1.2 times the size of the model, with no side stretched more than a sixth further than another', () =>
    {
        for (const rolls of [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 1]] as [number, number, number][])
        {
            const scale = bushSize(rolls);
            expect(scale[0]).toBeCloseTo(rolls[0] ? 1.2 : 0.6);
            expect(Math.max(...scale) / Math.min(...scale)).toBeLessThanOrEqual(MOST_APART);
        }
    });

    it('stay where they were rolled if nothing is in the way', () =>
    {
        expect(clearSpot({ x: -33, z: 30, reach: 1, isClear: () => true })).toEqual([-33, 30]);
    });

    it('move aside until all of them is off the road', () =>
    {
        const reach = bushReach(bushSize([1, 0, 0]));
        const [x]   = clearSpot({ x: ROAD_EDGE + 0.1, z: 33, reach, isClear: pastTheRoad })!;
        expect(x - reach).toBeGreaterThanOrEqual(ROAD_EDGE);
    });

    it('move off a drift', () =>
    {
        const [{ x, z }] = HEAPS;
        expect(isInDrift([x, z], 0)).toBe(true);
        expect(isInDrift(clearSpot({ x, z, reach: 1, isClear: () => true })!, 1)).toBe(false);
    });

    it('are left out where there is no room at all', () =>
    {
        expect(clearSpot({ x: 0, z: 0, reach: 1, isClear: () => false })).toBeNull();
    });
});
