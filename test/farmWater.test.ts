import { type BufferGeometry, type Group, Mesh, Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { field, running } from '../src/farm/water';
import { choose } from '../src/graphics';

const [LOW, HIGH] = [0, 1];

const shapeOf = (water: Group) => (water.children[LOW] as Mesh).geometry;

function numbers(shape: BufferGeometry, name: string)
{
    return Array.from(shape.attributes[name].array);
}

describe('the farm\'s water (farm/water.ts)', () =>
{
    afterEach(() => choose('high'));

    it('knows how far each point of a field is from its bank', () =>
    {
        const shape = shapeOf(field(4, 8));

        expect(numbers(shape, 'edge')).toEqual([0, 0, 0, 0, 2, 2]);
        expect(numbers(shape, 'normal').filter((_, i) => i % 3 === 1).every(up => up > 0.99)).toBe(true);
    });

    it('stands still on Low and moves on High', () =>
    {
        const water = field(4, 8);
        const shown = () => water.children.map(({ visible }) => visible);

        choose('low');
        expect(shown()).toEqual([true, false]);
        choose('high');
        expect(shown()).toEqual([false, true]);
        expect((water.children[LOW] as Mesh).material).not.toBe((water.children[HIGH] as Mesh).material);
    });

    it('runs along its line, and only turns white where it drops', () =>
    {
        const line  = [new Vector3(0, 1, 0), new Vector3(3, 1, 0), new Vector3(3.1, 0, 0)];
        const flows = numbers(shapeOf(running(line, 0.6)), 'flow');
        const row   = (i: number) => flows.slice(i * 9 + 3, i * 9 + 6);

        expect(row(1)).toEqual([0, 3, 0]);
        expect(row(2)[1]).toBeGreaterThan(4);
        expect(row(2)[2]).toBeGreaterThan(0.9);
    });
});
