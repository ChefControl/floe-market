import { type BufferGeometry, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { pictureOf } from '../models';

const PICTURE_METRES = 6;

export type FloorPicture = 'boards' | 'denBoards' | 'earth' | 'flags' | 'looTiles' | 'parquet' | 'stone' | 'stoneTiles';

interface Area { x0: number; x1: number; z0: number; z1: number }

const paints = new Map<FloorPicture, MeshLambertMaterial>();

// A flat floor with its picture laid by the metre, from the corner at the back left.
export function floorSheet(picture: FloorPicture, { x0, x1, z0, z1 }: Area, y: number)
{
    const width    = x1 - x0;
    const depth    = z1 - z0;
    const geometry = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
    layByTheMetre(geometry, width / 2, depth / 2);
    const mesh = new Mesh(geometry, paintOf(picture));
    mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    mesh.receiveShadow = true;

    return mesh;
}

function layByTheMetre(geometry: BufferGeometry, fromLeft: number, fromBack: number)
{
    const { position, uv } = geometry.attributes;

    for (let i = 0; i < position.count; i++)
    {
        uv.setXY(i, (position.getX(i) + fromLeft) / PICTURE_METRES, (position.getZ(i) + fromBack) / PICTURE_METRES);
    }
}

// Rooms with the same floor share its paint, so they can be drawn together.
function paintOf(picture: FloorPicture)
{
    const paint = paints.get(picture) ?? new MeshLambertMaterial({ map: pictureOf(picture) });
    paints.set(picture, paint);

    return paint;
}
