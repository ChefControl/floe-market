import { CanvasTexture, CompressedTexture, Group, type Material, Mesh, type Object3D, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { endPacking } from './compact';
import { compactPicture, type Finished, meshesOf, type Solid } from '../models';

interface Cell { x: number; y: number; size: number }

// Joined models with their square pictures as one, so each finish is drawn in one go.
export function inOnePicture(whole: Object3D)
{
    const meshes   = meshesOf(whole);
    const pictures = [...new Set(meshes.map(pictureOf))].filter(isPainting);
    const others   = meshes.filter(mesh => !isPainting(pictureOf(mesh)));

    if (!pictures.length)
    {
        return whole;
    }

    const { cells, across } = laidOut(pictures);
    const picture           = painted(cells, across);
    const together          = new Group();

    for (const mesh of others)
    {
        together.add(mesh);
    }

    for (const alike of byFinish(meshes.filter(mesh => !others.includes(mesh))))
    {
        const shapes = alike.map(mesh => movedTo(mesh, cells.get(pictureOf(mesh)!)!, across));
        const joined = new Mesh(mergeGeometries(shapes), wearing(alike[0].material as Finished, picture));
        joined.castShadow = alike[0].castShadow;
        joined.receiveShadow = true;
        together.add(joined);
    }

    return together;
}

const pictureOf = ({ material }: Solid) => (material as Finished).map;

// The game's own words are the other way up, and stay on a picture of their own. A compact picture can't be copied from any more.
const isPainting = (picture: Texture | null): picture is Texture => !!picture && !picture.flipY && !(picture instanceof CompressedTexture) && !!(picture.image as { width?: number } | null)?.width;

function byFinish(meshes: Solid[])
{
    const finishes = new Map<string, Solid[]>();

    for (const mesh of meshes)
    {
        const { name, side } = mesh.material;
        const key            = `${name} ${side}`;
        const alike          = finishes.get(key) ?? [];
        finishes.set(key, alike);
        alike.push(mesh);
    }

    return finishes.values();
}

const sizeOf = (picture: Texture) => (picture.image as { width: number }).width;

// Biggest first, along a curve that fills one square after the other, so nothing is left between them.
export function laidOut(pictures: Texture[])
{
    const cells   = new Map<Texture, Cell>();
    const ordered = [...pictures].sort((one, other) => sizeOf(other) - sizeOf(one));
    let filled    = 0;

    for (const picture of ordered)
    {
        const size = sizeOf(picture);
        cells.set(picture, { size, ...squareAt(filled / size ** 2, size) });
        filled += size ** 2;
    }

    return { cells, across: 2 ** Math.ceil(Math.log2(filled) / 2) };
}

function squareAt(count: number, size: number)
{
    let [x, y] = [0, 0];

    for (let left = count, step = size; left >= 1; left = Math.floor(left / 4), step *= 2)
    {
        x += (left % 2) * step;
        y += (Math.floor(left / 2) % 2) * step;
    }

    return { x, y };
}

function painted(cells: Map<Texture, Cell>, across: number)
{
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = across;
    const context = canvas.getContext('2d')!;

    for (const [picture, { x, y }] of cells)
    {
        context.drawImage(picture.image as CanvasImageSource, x, y);
    }

    const texture = new CanvasTexture(canvas);
    texture.flipY = false;

    const kept = compactPicture(texture);
    endPacking();

    return kept;
}

function wearing(from: Finished, picture: Texture): Material
{
    const copy = from.clone();
    copy.map = picture;
    copy.emissiveMap = from.emissiveMap && picture;

    return copy;
}

function movedTo({ geometry }: Solid, { x, y, size }: Cell, across: number)
{
    const { uv } = geometry.attributes;

    for (let i = 0; i < uv.count; i++)
    {
        uv.setXY(i, (x + uv.getX(i) * size) / across, (y + uv.getY(i) * size) / across);
    }

    return geometry;
}
