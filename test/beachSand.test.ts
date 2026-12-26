// The beach's sand with its pictures, which the other tests don't have.
import { describe, expect, it, vi } from 'vitest';
import { boxes, withParts } from './madeUpParts';

describe('the sand', () =>
{
    it('wears the picture of dry sand or of wet, each material its own', async () =>
    {
        vi.resetModules();
        const { copyOf, partOf, pictureOf } = await withParts(boxes('sand'));
        const { drySand, wetSand }          = await import('../src/beach/sand');
        const [first, second, wet]          = [drySand(), drySand(), wetSand()];
        expect(first).not.toBe(second);
        expect(first.map).toBeTruthy();
        expect(first.map).toBe(second.map);
        expect(wet.map).toBe(pictureOf('sand-wet'));
        // (an outline or a fade put on one never gets back to the model)
        expect((partOf(copyOf('beachSand'), 'sand') as unknown as { material: unknown }).material).not.toBe(first);
    });

    it('is a plain colour without the art', async () =>
    {
        vi.resetModules();
        const { drySand, wetSand } = await import('../src/beach/sand');
        const { C }                = await import('../src/palette');
        expect([drySand().color.getHex(), wetSand().color.getHex()]).toEqual([C.sand, C.wetSand]);
        expect([drySand().map, wetSand().map]).toEqual([null, null]);
    });
});
