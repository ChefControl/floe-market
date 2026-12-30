import { CompressedTexture, RGBA_BPTC_Format, type Texture } from 'three';
import { note } from '../errors';
import { type Level, Packer } from './compact/packer';

const FORMAT = 'EXT_texture_compression_bptc';
const BLOCK  = 4;

// More than these would take too much memory at once.
const MOST_WAITING = 48;

type Picture = TexImageSource & { width: number; height: number };

const compacted               = new WeakMap<Texture, Texture>();
const waiting: (() => void)[] = [];
let packer: Packer | null | undefined;

// The same picture in a quarter of the graphics memory, ready after `endPacking`, or as it was where the card can't read that.
export function compact(picture: Texture): Texture
{
    const made = compacted.get(picture) ?? packed(picture) ?? picture;
    compacted.set(picture, made);

    return made;
}

// Collects what's still being packed, and gives back what the packing itself needed.
export function endPacking()
{
    while (waiting.length)
    {
        waiting.shift()!();
    }

    packer?.end();
    packer = packer && undefined;
}

function packed(picture: Texture)
{
    const image = picture.image as Picture;

    if (packer === undefined)
    {
        packer = newPacker();
    }

    if (!packer || !image.width || image.width % BLOCK || image.height % BLOCK)
    {
        return null;
    }

    const copy    = wearing(picture, image);
    const collect = packer.start(image, image.width, image.height);
    letGo(image);
    waiting.push(() => fill(copy, collect()));

    if (waiting.length > MOST_WAITING)
    {
        waiting.shift()!();
    }

    return copy;
}

function newPacker()
{
    const gl = globalThis.OffscreenCanvas && new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false });

    if (!gl?.getExtension(FORMAT))
    {
        return null;
    }

    try
    {
        return new Packer(gl);
    }
    catch (cause)
    {
        note(String(cause));

        return null;
    }
}

function wearing(from: Texture, { width, height }: Picture)
{
    const { name, wrapS, wrapT, magFilter, minFilter, anisotropy, colorSpace } = from;
    const copy                                                                 = new CompressedTexture([], width, height, RGBA_BPTC_Format);

    return Object.assign(copy, { name, wrapS, wrapT, magFilter, minFilter, anisotropy, colorSpace });
}

function fill(picture: CompressedTexture, levels: Level[])
{
    picture.mipmaps = levels;
    picture.needsUpdate = true;
}

// The unpacked picture is four times as big in the computer's own memory too.
function letGo(image: Picture)
{
    if (globalThis.ImageBitmap && image instanceof ImageBitmap)
    {
        image.close();
    }
}
