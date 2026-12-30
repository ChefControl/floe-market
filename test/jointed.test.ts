import { Group, type SkinnedMesh, Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withModels } from './madeUpModels';

async function creature()
{
    const { copyOf }  = await withModels();
    const { jointed } = await import('../src/models/jointed');
    const home        = new Group();
    const body        = new Group();
    const arm         = new Group();
    home.add(body);
    body.add(arm);
    arm.position.set(1, 0, 0);
    const skin = jointed(copyOf('bollard'), { body, shaft: arm }, { home });

    return { home, body, arm, skin };
}

describe('a creature drawn as one mesh (models/jointed.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('is one mesh for each material, whatever hangs on how many bones', async () =>
    {
        const { skin } = await creature();
        expect(skin.children.length).toBeLessThanOrEqual(2);
        expect((skin.children[0] as SkinnedMesh).isSkinnedMesh).toBe(true);
    });

    it('goes where its bones go, wherever it stands', async () =>
    {
        const { home, body, skin } = await creature();
        home.position.set(5, 0, 0);
        body.position.set(0, 2, 0);
        home.updateMatrixWorld(true);
        const mesh = skin.children[0] as SkinnedMesh;
        mesh.skeleton.update();
        const at = new Vector3().setFromMatrixPosition(mesh.matrixWorld.clone().multiply(mesh.matrixWorld.clone().fromArray(mesh.skeleton.boneMatrices!)));
        expect(at.toArray()).toEqual([5, 2, 0]);
    });

    it('is nothing without the models, and its bones still stand', async () =>
    {
        const { jointed } = await import('../src/models/jointed');
        const { copyOf }  = await import('../src/models');
        const home        = new Group();
        expect(jointed(copyOf('bollard'), { body: home }, { home }).children).toHaveLength(0);
    });
});
