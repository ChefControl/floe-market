import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';

const PANEL                           = { name: 'plankWall', part: 'panel', width: 1.8 };
const HEIGHTS: Record<string, number> = { cragA: 0.95, cragB: 0.7, cragC: 1.1 };
const HIGHEST                         = 0.7;

describe("the cellar's walls and rocks, put together from pieces", () =>
{
    it('lays pieces side by side, stretched a little to fill the wall', async () =>
    {
        await loadGame();
        const { inARow } = await import('../src/cellarWalls/pieces');
        const pieces     = inARow(PANEL, { alongX: false, at: 3.8, from: 1, to: 6 });
        const lengths    = pieces.map(piece => piece.scale.x * PANEL.width);
        expect(pieces).toHaveLength(3);
        expect(lengths[0]).toBeCloseTo(5 / 3);
        expect(pieces[0].position.z - lengths[0] / 2).toBeCloseTo(1);
        expect(pieces[2].position.z + lengths[2] / 2).toBeCloseTo(6);
        expect(pieces.every(piece => piece.position.x === 3.8 && piece.rotation.y === Math.PI / 2)).toBe(true);
    });

    it('stands one post where walls meet, and none inside a door frame', async () =>
    {
        await loadGame();
        const { Group }                  = await import('three');
        const { lowWall, raiseLowWalls } = await import('../src/cellarWalls/low');
        const { FRAMES }                 = await import('../src/cellarWalls/frames');
        const parent                     = new Group();
        const [{ x, z }]                 = FRAMES[0].posts;
        lowWall({ parent, alongX: true, at: 100, from: 100, to: 101.8 });
        lowWall({ parent, alongX: false, at: 100, from: 100, to: 101.8 });
        lowWall({ parent, alongX: true, at: z, from: x - 1.8, to: x });
        raiseLowWalls();
        const triangles: number[] = [];
        parent.traverse(object =>
        {
            if (object instanceof Mesh)
            {
                triangles.push(object.geometry.index!.count / 3);
            }
        });
        // three panels, three posts for the corner's two walls, and one at the free end of the wall at the door
        expect(triangles).toEqual([7]);
    });

    it('never lets a crag stand higher than it may', async () =>
    {
        await loadGame();
        const { crag } = await import('../src/cellarRock/crags');

        for (const roll of [0, 0.4, 0.9])
        {
            const { part, place } = crag({ x: 0, y: 0, z: 0, turn: 1, roll, light: 1, half: 3, highest: HIGHEST });
            expect(new Vector3().setFromMatrixScale(place).y * HEIGHTS[part]).toBeCloseTo(HIGHEST);
        }
    });
});
