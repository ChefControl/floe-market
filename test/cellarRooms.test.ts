import { type InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';

const TANK_HALF    = 0.6;
const TAIL_BACK    = 0.065;
const STONE_WALL_Z = 0.79;

function placeOf(fish: InstancedMesh, i: number)
{
    const matrix = new Matrix4();
    fish.getMatrixAt(i, matrix);

    return new Vector3().setFromMatrixPosition(matrix);
}

describe("the cellar's rooms, furnished", () =>
{
    it('swims each fish up and down the tank, its tail behind it', async () =>
    {
        await loadGame();
        const { tankFish, swimTank } = await import('../src/cellarOffice/fish');
        const [bodies, tails]        = tankFish.children as InstancedMesh[];
        const reached                = { front: 0, back: 0 };

        for (let time = 0; time < 30; time += 0.1)
        {
            swimTank(0.1);

            for (let i = 0; i < bodies.count; i++)
            {
                const body = placeOf(bodies, i);
                expect(placeOf(tails, i).distanceTo(body)).toBeCloseTo(TAIL_BACK);
                reached.front = Math.max(reached.front, body.z);
                reached.back = Math.min(reached.back, body.z);
            }
        }

        expect(bodies.count).toBe(6);
        expect(reached.front).toBeGreaterThan(TANK_HALF - 0.1);
        expect(reached.front).toBeLessThan(TANK_HALF);
        expect(reached.back).toBeCloseTo(-reached.front, 1);
    });

    it("keeps the prep hall's back panels in front of the stone wall till the grow room's found", async () =>
    {
        await loadGame();
        const { parts }                      = await import('../src/cellar');
        const { PREP }                       = await import('../src/layout');
        const { backPanels, keepOnBackWall } = await import('../src/cellarCrew/wainscot');
        const boards                         = PREP.z0 - 0.232;
        const back                           = backPanels();
        expect(boards + back.position.z).toBeGreaterThan(STONE_WALL_Z);
        parts.hidden.visible = false;
        keepOnBackWall();
        expect(back.position.z).toBe(0);
    });
});
