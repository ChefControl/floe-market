import { BoxGeometry, Group, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadGame } from './helpers';

const KINDS = 3;

// Every one has snow with a picture of its own, as two different models do.
function snowy()
{
    return Array.from({ length: KINDS }, () =>
    {
        const stone = new Mesh(new BoxGeometry(), new MeshLambertMaterial({ name: 'Plain' }));
        const snow  = new Mesh(new BoxGeometry(), new MeshLambertMaterial({ name: 'Snow' }));
        snow.name = 'snow';

        return new Group().add(stone, snow);
    });
}

function countSnow(whole: Object3D)
{
    let count = 0;

    whole.traverse(object =>
    {
        if (object instanceof Mesh && object.material.name === 'Snow')
        {
            count++;
        }
    });

    return count;
}

describe('snow on things that never move', () =>
{
    beforeEach(async () =>
    {
        await loadGame();
    });

    it('stays on all of them when their snow differs', async () =>
    {
        const { still } = await import('../src/models/places');

        expect(countSnow(still(snowy()))).toBe(KINDS);
    });

    it('stays on all of those that Low draws plainer too', async () =>
    {
        const { twoLooks } = await import('../src/hall/twoLooks');

        expect(countSnow(twoLooks(snowy()))).toBe(KINDS);
    });
});
