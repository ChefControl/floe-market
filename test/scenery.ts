import { type InstancedMesh, Matrix4, Mesh, type Object3D, Vector3 } from 'three';
import { vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

export type Game = Awaited<ReturnType<typeof loadGame>>;
export const STAGE2 = bought(...MARKET, 'sushi', ...FLOE_SUSHI);
export const WINTER = 0;
export const SPRING = 1;
export const SUMMER = 2;
export const AUTUMN = 3;

export const meshes = (object: Object3D) =>
{
    const all: Mesh[] = [];
    object.traverse(object2 =>
    {
        if (object2 instanceof Mesh)
        {
            all.push(object2);
        }
    });

    return all;
};

export function corners(object: Object3D)
{
    const out: Vector3[] = [];
    const at             = new Matrix4();
    object.updateWorldMatrix(true, true);

    for (const mesh of meshes(object))
    {
        const point  = mesh.geometry.attributes.position;
        const copies = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1;

        for (let index = 0; index < copies; index++)
        {
            if ((mesh as InstancedMesh).isInstancedMesh)
            {
                (mesh as InstancedMesh).getMatrixAt(index, at);
            }
            else
            {
                at.identity();
            }

            at.premultiply(mesh.matrixWorld);

            for (let i = 0; i < point.count; i++)
            {
                out.push(new Vector3().fromBufferAttribute(point, i).applyMatrix4(at));
            }
        }
    }

    return out;
}

export const named = (game: Game, name: string) => game.render.scene.getObjectByName(name)!;

export async function loadWith(other: 'potato' | 'low' | 'high', save?: Parameters<typeof loadGame>[0])
{
    const get = Storage.prototype.getItem;
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? other : get.call(this, key);
    });
    const game = await loadGame(save);
    spy.mockRestore();

    return game;
}
