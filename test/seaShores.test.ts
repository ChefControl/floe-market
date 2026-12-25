import { describe, expect, it } from 'vitest';
import { SAIL } from '../src/ecs/casinoBoat';
import { shoreUniforms, yachtAfloat } from '../src/sea/shores';

const { uHull, uWake } = shoreUniforms;

describe('what the sea knows of the yacht (sea/shores.ts)', () =>
{
    it('leaves her wake as she comes in, and none once she lies at the quay', () =>
    {
        yachtAfloat({ x: -30, z: -20, turn: 0 }, 0);
        expect(uHull.value.toArray()).toEqual([-30, -20, 1, 0]);
        expect(uWake.value).toBe(1);

        yachtAfloat({ x: -16, z: -6, turn: 0 }, SAIL.in);
        expect(uWake.value).toBe(0);

        yachtAfloat({ x: -16, z: -6, turn: 0 }, Infinity);
        expect(uWake.value).toBe(0);
    });
});
