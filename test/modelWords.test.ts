import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { written } from '../src/models/words';

const CORNERS_OF_TWO = 8;

function flatPart()
{
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(CORNERS_OF_TWO * 3), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(CORNERS_OF_TWO * 2), 2));

    return new Mesh(geometry, new MeshBasicMaterial());
}

const cornersOf = ({ geometry }: Mesh, square: number) => Array.from({ length: 4 }, (_, i) =>
    [geometry.attributes.uv.getX(square * 4 + i), geometry.attributes.uv.getY(square * 4 + i)]);

describe("the game's words on a model's flat part", () =>
{
    it('shows the next word on each square, and leaves the shared shape as it was', () =>
    {
        const part   = flatPart();
        const shared = part.geometry;
        const ink    = new MeshBasicMaterial();
        const words  = written(part, ink, { first: 0, across: 2, down: 1 });
        expect(cornersOf(words, 0)).toEqual([[0, 0], [0.5, 0], [0.5, 1], [0, 1]]);
        expect(cornersOf(words, 1)).toEqual([[0.5, 0], [1, 0], [1, 1], [0.5, 1]]);
        expect(words.material).toBe(ink);
        expect(shared.attributes.uv.getX(1)).toBe(0);
    });

    it('takes a word from further down a list, counted from the top', () =>
    {
        const words = written(flatPart(), new MeshBasicMaterial(), { first: 1, across: 1, down: 4 });
        expect(cornersOf(words, 0)).toEqual([[0, 0.5], [1, 0.5], [1, 0.75], [0, 0.75]]);
    });
});
