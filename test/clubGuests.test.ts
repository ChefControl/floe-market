// The Undertow's guests: all of them in one drawing for each material, whose pieces follow their bones.
import { Matrix4, Object3D, Sphere, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';

describe("the club's guests", () =>
{
    it('are drawn together, each piece where its bone is', async () =>
    {
        await loadGame();
        const { together } = await import('../src/crowd/together');
        const bones        = [new Object3D(), new Object3D()];
        const offset       = new Matrix4().makeTranslation(0, 2, 0);
        const meshes       = together([
            { model: 'clubFish', part: 'coat', bone: bones[0], colour: 0xFF0000, hasShadow: true },
            { model: 'fishHats', part: 'cap', bone: bones[1], offset },
        ], new Sphere());

        bones[1].position.set(1, 0, 0);
        bones.forEach(bone => bone.updateMatrixWorld());
        meshes[0].skeleton.update();

        const { position, color } = meshes[0].geometry.attributes;
        const last                = position.count - 1;
        const cornerAt            = (index: number) => meshes[0].applyBoneTransform(index, new Vector3().fromBufferAttribute(position, index));
        expect(meshes).toHaveLength(1);
        expect(cornerAt(0)).toEqual(new Vector3(0, 0, 0));
        expect(cornerAt(last)).toEqual(new Vector3(1, 2, 0));
        expect([color.getX(0), color.getY(0), color.getY(last)]).toEqual([1, 0, 1]);
    });

    it('hold their glass upright while the hand rests', async () =>
    {
        await loadGame();
        const { sitter, GLASS_AT_REST } = await import('../src/crowd/figure');
        const { hood, pieces }          = sitter({ head: 'headCarp', coat: 0xFFFFFF }, 0.5, 'wine');
        const glass                     = pieces.find(({ part }) => part === 'wine')!;
        glass.bone.rotation.set(GLASS_AT_REST.sitting, 0, 0);
        hood.updateMatrixWorld(true);
        const up = new Vector3(0, 1, 0).transformDirection(glass.bone.matrixWorld.clone().multiply(glass.offset!));
        expect(up.y).toBeCloseTo(1);
    });

    it('sit in every seat they had before', async () =>
    {
        await loadGame();
        const { crowd } = await import('../src/crowd');
        expect([crowd.audience, crowd.booths, crowd.bar, crowd.talkers, crowd.dancers].map(({ length }) => length)).toEqual([13, 7, 3, 2, 4]);
    });
});
