import { type BufferAttribute, DataTexture, LinearFilter, type Material, Mesh, MeshLambertMaterial, PlaneGeometry, RGBAFormat } from 'three';
import { BEACH } from '../layout';
import { copyOf, type Finished, partOf, pictureOf } from '../models';
import { C } from '../palette';

// How many metres one picture of sand covers.
const REPEAT = { x: 5.5, z: 11 };
const FULL   = 255;

export interface Strip { x0: number; x1: number; z0: number; z1: number }

// Laid by where it lies in the world, so that pieces of sand meet without a step.
export const sandUv = (x: number, z: number): [number, number] => [(x - BEACH.x0) / REPEAT.x, (z - BEACH.z0) / REPEAT.z];

export function drySand(): Finished
{
    const { material } = partOf(copyOf('beachSand'), 'sand') as Mesh<PlaneGeometry, Finished>;

    return material.map ? material.clone() : new MeshLambertMaterial({ color: C.sand });
}

export function wetSand(): Finished
{
    const material = drySand();
    const picture  = pictureOf('sand-wet');

    if (!picture || !material.map)
    {
        return new MeshLambertMaterial({ color: C.wetSand });
    }

    material.map = picture;

    return material;
}

// Its second uv runs from 0 to 1 across the strip and from its south end up, for a picture of its outline.
export function flatSand(strip: Strip, y: number, paint: Material)
{
    const { x0, x1, z0, z1 } = strip;
    const geometry           = new PlaneGeometry(x1 - x0, z1 - z0);
    const uv                 = geometry.attributes.uv as BufferAttribute;
    geometry.setAttribute('uv1', uv.clone());

    for (let i = 0; i < uv.count; i++)
    {
        uv.setXY(i, ...sandUv(x0 + uv.getX(i) * (x1 - x0), z1 - uv.getY(i) * (z1 - z0)));
    }

    const sand = new Mesh(geometry, paint);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    sand.receiveShadow = true;

    return sand;
}

// A picture of how much of the strip is drawn at each place, for its `alphaMap`.
export function outlineOf(strip: Strip, [across, along]: [number, number], share: (x: number, z: number) => number)
{
    const { x0, x1, z0, z1 } = strip;
    const data               = new Uint8Array(across * along * 4);

    for (let row = 0; row < along; row++)
    {
        const z = z1 - (row + 0.5) / along * (z1 - z0);

        for (let column = 0; column < across; column++)
        {
            const x = x0 + (column + 0.5) / across * (x1 - x0);
            const i = (row * across + column) * 4;
            data.fill(Math.round(share(x, z) * FULL), i, i + 3);
            data[i + 3] = FULL;
        }
    }

    const outline = new DataTexture(data, across, along, RGBAFormat);
    outline.channel = 1;
    outline.magFilter = outline.minFilter = LinearFilter;
    outline.needsUpdate = true;

    return outline;
}
