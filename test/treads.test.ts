import { describe, expect, it } from 'vitest';
import { leavePrint, makings, places } from '../src/ground/treads';

const step = (x: number, born: number) => leavePrint({ x, y: 0, z: 40, heading: 0, born }, 1);

const freshest = (born: number) =>
{
    let count = 0;

    for (let i = 1; i < makings.length; i += 2)
    {
        count += makings[i] === born ? 1 : 0;
    }

    return count;
};

describe('prints in the snow', () =>
{
    it('leaves one for each step', () =>
    {
        step(10, 5);
        step(11, 5);
        expect(freshest(5)).toBe(2);
        expect([...places]).toContain(40);
    });

    it('only freshens a print that is stepped in again', () =>
    {
        step(20, 7);
        step(20, 9);
        expect(freshest(7)).toBe(0);
        expect(freshest(9)).toBe(1);
    });
});
