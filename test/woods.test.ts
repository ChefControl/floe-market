import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { PineSpot } from '../src/woods/pines';

const LOW  = 0.1;
const HIGH = 0.9;

async function treesOnAStart(chance: number)
{
    const spots: PineSpot[] = [];
    vi.resetModules();
    vi.doMock('../src/woods/pines', () => ({ pineAt: (_: string, spot: PineSpot) => noted(spots, spot) }));
    vi.spyOn(Math, 'random').mockReturnValue(chance);
    await import('../src/woods');

    return spots;
}

function noted(spots: PineSpot[], spot: PineSpot)
{
    spots.push(spot);

    return new Group();
}

describe('the woods', () =>
{
    it('are the same on every start', async () =>
    {
        const first = await treesOnAStart(LOW);
        expect(first.length).toBeGreaterThan(0);
        expect(await treesOnAStart(HIGH)).toEqual(first);
    });
});
