import { CompressedTexture, RGBA_BPTC_Format, type Texture } from 'three';
import { note, showErr } from '../errors';
import type { Answer, Order } from './compact/worker';

const FORMAT = 'EXT_texture_compression_bptc';
const BLOCK  = 4;

type Picture = ImageBitmapSource & { width: number; height: number };

const compacted                      = new WeakMap<Texture, Texture>();
const waiting                        = new Map<number, CompressedTexture>();
const whenDone: (() => void)[]       = [];
const helper: { now: Worker | null } = { now: null };
const state                          = { orders: 0, isLast: false };
let canPack: boolean | undefined;

// The same picture in a quarter of the graphics memory, filled in by `whenPacked`, or as it was where the card can't read that.
export function compact(picture: Texture): Texture
{
    const made = compacted.get(picture) ?? packed(picture) ?? picture;
    compacted.set(picture, made);

    return made;
}

export function whenPacked(callback: () => void)
{
    whenDone.push(callback);
    finishIfDone();
}

// No more pictures for now, so the helper can go once it's done.
export function endPacking()
{
    state.isLast = true;
    finishIfDone();
}

function packed(picture: Texture)
{
    const image = picture.image as Picture;
    canPack ??= cardCanPack();

    if (!canPack || !image.width || image.width % BLOCK || image.height % BLOCK)
    {
        return null;
    }

    const copy = wearing(picture, image);
    const id   = state.orders++;
    state.isLast = false;
    waiting.set(id, copy);
    order(id, image).catch(giveUp);

    return copy;
}

function cardCanPack()
{
    const gl  = globalThis.Worker && globalThis.OffscreenCanvas && new OffscreenCanvas(1, 1).getContext('webgl2');
    const can = !!gl?.getExtension(FORMAT);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();

    return can;
}

async function order(id: number, image: Picture)
{
    const bitmap       = image instanceof ImageBitmap ? image : await createImageBitmap(image, { colorSpaceConversion: 'none' });
    const asked: Order = { id, bitmap };
    helper.now ??= newHelper();
    helper.now.postMessage(asked, [bitmap]);
}

function newHelper()
{
    const worker = new Worker(new URL('./compact/worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => fill(data));
    worker.addEventListener('error', giveUp);

    return worker;
}

function wearing(from: Texture, { width, height }: Picture)
{
    const { name, wrapS, wrapT, magFilter, minFilter, anisotropy, colorSpace } = from;
    const copy                                                                 = new CompressedTexture([], width, height, RGBA_BPTC_Format);

    return Object.assign(copy, { name, wrapS, wrapT, magFilter, minFilter, anisotropy, colorSpace });
}

function fill({ id, levels }: Answer)
{
    const picture = waiting.get(id);

    if (picture)
    {
        picture.mipmaps = levels;
        picture.needsUpdate = true;
        waiting.delete(id);
        finishIfDone();
    }
}

function giveUp(cause: unknown)
{
    note(`The pictures couldn't be packed: ${cause instanceof ErrorEvent ? cause.message : String(cause)}`);
    showErr("Some pictures didn't load. Restart to try again.");
    waiting.clear();
    finishIfDone();
}

function finishIfDone()
{
    if (waiting.size)
    {
        return;
    }

    if (state.isLast)
    {
        helper.now?.terminate();
        helper.now = null;
    }

    for (const callback of whenDone.splice(0))
    {
        callback();
    }
}
