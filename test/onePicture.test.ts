import { BoxGeometry, Group, Mesh, MeshLambertMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { inOnePicture, laidOut } from '../src/models/onePicture';

const square = (width: number) => Object.assign(new Texture(), { image: { width, height: width }, flipY: false });

const words = () => Object.assign(new Texture(), { image: { width: 512, height: 512 } });

const finished = (name: string, map: Texture | null) => new Mesh(new BoxGeometry(), new MeshLambertMaterial({ name, map }));

describe('the pictures of several models as one (models/onePicture.ts)', () =>
{
    it('lays them out without a gap or an overlap', () =>
    {
        const pictures          = [256, 1024, 512, 256, 512, 1024, 256, 1024, 256, 512].map(square);
        const { cells, across } = laidOut(pictures);
        const taken             = new Set<string>();
        expect(across).toBe(2048);

        for (const { x, y, size } of cells.values())
        {
            for (let i = 0; i < size; i += 256)
            {
                for (let j = 0; j < size; j += 256)
                {
                    const place = `${x + i} ${y + j}`;
                    expect(taken).not.toContain(place);
                    expect(Math.max(x + i, y + j)).toBeLessThan(across);
                    taken.add(place);
                }
            }
        }
    });

    it('is one mesh for each finish, each shape showing its own part of the picture', () =>
    {
        const whole = inOnePicture(new Group().add(finished('Wood', square(512)), finished('Wood', square(512)), finished('Lamp', square(512)), finished('Ink', words())));
        const names = whole.children.map(mesh => (mesh as Mesh<BoxGeometry, MeshLambertMaterial>).material.name);
        expect(names.sort()).toEqual(['Ink', 'Lamp', 'Wood']);
        const wood    = whole.children.find(mesh => ((mesh as Mesh).material as MeshLambertMaterial).name === 'Wood') as Mesh;
        const { uv }  = wood.geometry.attributes;
        const columns = new Set(Array.from({ length: uv.count }, (_, i) => uv.getX(i)));
        expect(columns).toEqual(new Set([0, 0.5, 1]));
    });

    it('leaves things without a picture as they are', () =>
    {
        const whole = new Group().add(finished('Wood', null));
        expect(inOnePicture(whole)).toBe(whole);
    });
});
