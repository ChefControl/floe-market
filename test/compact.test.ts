import { CompressedTexture, RepeatWrapping, Texture } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compact, endPacking } from '../src/models/compact';
import { Packer } from '../src/models/compact/packer';

const BLOCK_BYTES = 16;

// A graphics card that writes each block's number into it, instead of packing.
class Card
{
    size = 0;
    lost = false;

    getExtension = () => ({ loseContext: () => undefined });

    getProgramParameter = () => true;
    getShaderParameter = () => true;
    isContextLost = () => this.lost;

    bufferData = (_: number, size: number) =>
    {
        this.size = size;
    };

    getBufferSubData = (_: number, _start: number, into: Uint8Array) => into.set(Array.from({ length: into.length }, (_unused, i) => Math.floor(i / BLOCK_BYTES)));
}

const cardOf = (card: Card) => new Proxy(card, { get: (own, name) => (name in own ? own[name as keyof Card] : () => ({})) }) as unknown as WebGL2RenderingContext;

const picture = (width: number, height = width) => Object.assign(new Texture(), { image: { width, height }, wrapS: RepeatWrapping, name: 'planks' });

describe("a model's picture in a quarter of the graphics memory (models/compact.ts)", () =>
{
    let card: Card;

    beforeEach(() =>
    {
        card = new Card();

        vi.stubGlobal('OffscreenCanvas', class
        {
            getContext = () => cardOf(card);
        });
    });

    afterEach(() =>
    {
        card.lost = false;
        endPacking();
    });

    it('is ready once the packing has ended, and lies on a model as before', () =>
    {
        const made = compact(picture(16)) as CompressedTexture;
        expect(made).toBeInstanceOf(CompressedTexture);
        expect(made).toMatchObject({ name: 'planks', wrapS: RepeatWrapping, image: { width: 16, height: 16 }, mipmaps: [] });
        endPacking();
        expect(made.mipmaps.map(({ width, data }) => [width, data.length / BLOCK_BYTES])).toEqual([[16, 16], [8, 4], [4, 1], [2, 1], [1, 1]]);
    });

    it('is packed once, however many models wear it', () =>
    {
        const planks = picture(8);
        expect(compact(planks)).toBe(compact(planks));
    });

    it("stays as it was when its size can't be packed", () =>
    {
        const odd = picture(10);
        expect(compact(odd)).toBe(odd);
    });

    it('says so when the graphics card stops half way', () =>
    {
        compact(picture(8));
        card.lost = true;
        expect(endPacking).toThrow('graphics card stopped');
    });

    it('cuts each size out of the sheet the card drew them on', () =>
    {
        const levels = new Packer(cardOf(card)).start({} as ImageBitmap, 16, 8)();
        const firsts = levels.map(({ data }) => Array.from(data).filter((_, i) => i % BLOCK_BYTES === 0));
        expect(firsts).toEqual([[0, 1, 2, 3, 6, 7, 8, 9], [4, 5], [10], [16], [22]]);
    });
});

describe('without a graphics card that packs', () =>
{
    it('leaves the picture as it was', async () =>
    {
        vi.resetModules();
        const planks    = picture(8);
        const unpacking = await import('../src/models/compact');
        expect(unpacking.compact(planks)).toBe(planks);
        expect(unpacking.endPacking).not.toThrow();
    });
});
