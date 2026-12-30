import { RepeatWrapping, Texture } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Packer } from '../src/models/compact/packer';
import type { Order } from '../src/models/compact/worker';

const BLOCK_BYTES = 16;

// A graphics card that writes each block's number into it, instead of packing.
class Card
{
    lost = false;

    getExtension = () => ({ loseContext: () => undefined });

    getProgramParameter = () => true;
    getShaderParameter = () => true;
    isContextLost = () => this.lost;

    getBufferSubData = (_: number, _start: number, into: Uint8Array) => into.set(Array.from({ length: into.length }, (_unused, i) => Math.floor(i / BLOCK_BYTES)));
}

const cardOf = (card: Card) => new Proxy(card, { get: (own, name) => (name in own ? own[name as keyof Card] : () => ({})) }) as unknown as WebGL2RenderingContext;

const picture = (width: number, height = width) => Object.assign(new Texture(), { image: { width, height }, wrapS: RepeatWrapping, name: 'planks' });

const LEVELS = [{ data: new Uint8Array(BLOCK_BYTES), width: 4, height: 4 }];

class Helper extends EventTarget
{
    static made: Helper[] = [];

    asked: Order[] = [];
    isGone = false;

    constructor()
    {
        super();
        Helper.made.push(this);
    }

    postMessage(order: Order)
    {
        this.asked.push(order);
    }

    terminate()
    {
        this.isGone = true;
    }

    answer()
    {
        for (const { id } of this.asked.splice(0))
        {
            this.dispatchEvent(new MessageEvent('message', { data: { id, levels: LEVELS } }));
        }
    }
}

const asksCome = () => new Promise(done =>
{
    setTimeout(done);
});

describe("a model's picture in a quarter of the graphics memory (models/compact.ts)", () =>
{
    let compact: typeof import('../src/models/compact');

    beforeEach(async () =>
    {
        Helper.made = [];
        vi.stubGlobal('Worker', Helper);
        vi.stubGlobal('ImageBitmap', class
        {});
        vi.stubGlobal('createImageBitmap', (image: object) => Promise.resolve(image));

        vi.stubGlobal('OffscreenCanvas', class
        {
            getContext = () => cardOf(new Card());
        });
        vi.resetModules();
        compact = await import('../src/models/compact');
    });

    afterEach(() =>
    {
        vi.unstubAllGlobals();
    });

    it('lies on a model as before, and the game waits until it has come', async () =>
    {
        const made  = compact.compact(picture(16));
        const start = vi.fn();
        compact.whenPacked(start);
        expect(made).toMatchObject({ isCompressedTexture: true, name: 'planks', wrapS: RepeatWrapping, image: { width: 16, height: 16 }, mipmaps: [], version: 0 });
        await asksCome();
        expect(start).not.toHaveBeenCalled();
        Helper.made[0].answer();
        expect(start).toHaveBeenCalledOnce();
        expect(made).toMatchObject({ mipmaps: LEVELS, version: 1 });
    });

    it('is packed once, however many models wear it', () =>
    {
        const planks = picture(8);
        expect(compact.compact(planks)).toBe(compact.compact(planks));
    });

    it("stays as it was when its size can't be packed", () =>
    {
        const odd = picture(10);
        expect(compact.compact(odd)).toBe(odd);
    });

    it('lets the helper go after the last picture, and gets a new one for more', async () =>
    {
        compact.compact(picture(8));
        compact.endPacking();
        await asksCome();
        expect(Helper.made[0].isGone).toBe(false);
        Helper.made[0].answer();
        expect(Helper.made[0].isGone).toBe(true);
        compact.compact(picture(8));
        await asksCome();
        expect(Helper.made).toHaveLength(2);
    });

    it('says so when the helper fails, and starts the game all the same', async () =>
    {
        const start = vi.fn();
        compact.compact(picture(8));
        compact.whenPacked(start);
        await asksCome();
        Helper.made[0].dispatchEvent(new ErrorEvent('error', { message: 'no card' }));
        expect(start).toHaveBeenCalledOnce();
        expect((await import('../src/errors')).recentErrors.join()).toContain('no card');
    });

    it('leaves the picture as it was without a graphics card that packs', async () =>
    {
        vi.stubGlobal('OffscreenCanvas', undefined);
        vi.resetModules();
        const unpacking = await import('../src/models/compact');
        const planks    = picture(8);
        const start     = vi.fn();
        expect(unpacking.compact(planks)).toBe(planks);
        unpacking.whenPacked(start);
        expect(start).toHaveBeenCalledOnce();
    });
});

describe('the packing itself (models/compact/packer.ts)', () =>
{
    it('cuts each size out of the sheet the card drew them on', () =>
    {
        const levels = new Packer(cardOf(new Card())).start({} as ImageBitmap, 16, 8)();
        const firsts = levels.map(({ data }) => Array.from(data).filter((_, i) => i % BLOCK_BYTES === 0));
        expect(firsts).toEqual([[0, 1, 2, 3, 6, 7, 8, 9], [4, 5], [10], [16], [22]]);
    });

    it('says so when the graphics card stops half way', () =>
    {
        const card    = new Card();
        const collect = new Packer(cardOf(card)).start({} as ImageBitmap, 8, 8);
        card.lost = true;
        expect(collect).toThrow('graphics card stopped');
    });
});
