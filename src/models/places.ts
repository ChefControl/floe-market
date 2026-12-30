import { Group, InstancedMesh, type Mesh, type Object3D, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { copyOf, joined, meshesOf, partOf, pieceOf, without } from '../models';
import { castFromRest, detail, quietly, snowLayer } from '../kit';

export interface Spot {
    x:     number;
    y:     number;
    z:     number;
    turn?: number;
}

const HERE: Spot[] = [{ x: 0, y: 0, z: 0 }];
// So a live picture isn't lost in the glass behind it.
const IN_FRONT = 0.004;

export const standing = (name: string, spots = HERE) => quietly(() => still(spots.map(spot => placed(copyOf(name), spot))));

// A model with the game's own live picture where its painted one was.
export function showing(name: string, screen: Mesh)
{
    return quietly(() =>
    {
        const model = copyOf(name);
        inFrontOf(partOf(model, 'screen'), screen);
        without(model, 'screen');
        const whole = still([model]);
        whole.add(screen);

        return whole;
    });
}

const ahead = new Vector3();

// The game's own words or picture on a flat part, on the side that `words` is already turned to.
export function inFrontOf(part: Object3D, words: Mesh)
{
    ahead.set(0, 0, IN_FRONT).applyQuaternion(words.quaternion);
    words.position.copy(part.position).add(ahead);

    return words;
}

export function placed(model: Object3D, { x, y, z, turn = 0 }: Spot)
{
    model.position.set(x, y, z);
    model.rotation.y = turn;

    return model;
}

// Models that never move, as one mesh for each material, with their snow apart so it can melt.
export function still(models: Object3D[])
{
    const solid = new Group();
    const snow  = new Group();
    solid.add(...models);
    solid.updateMatrixWorld(true);

    for (const model of models)
    {
        const cap = model.getObjectByName('snow');

        if (cap)
        {
            snow.attach(cap);
        }
    }

    const whole = joined(solid);

    for (const mesh of meshesOf(joined(snow)))
    {
        mesh.castShadow = false;
        whole.add(snowLayer(mesh));
    }

    return whole;
}

// Two versions of the same things: `low` is what Low and Potato draw, and what throws the shadow on every setting.
export function plainerOnLow(high: Object3D, low: Object3D)
{
    const fine  = joined(high);
    const plain = joined(low);
    throwShadowOf(plain.children as Mesh[], fine.children as Mesh[]);
    detail(plain, fine);

    return new Group().add(plain, fine);
}

// Still things in many materials, with their shadows drawn in one go.
export function castAsOne(whole: Object3D)
{
    const casting = (whole.children as Mesh[]).filter(mesh => mesh.castShadow);
    throwShadowOf(casting, casting);

    return whole;
}

export function castNone(whole: Object3D)
{
    for (const mesh of meshesOf(whole))
    {
        mesh.castShadow = false;
    }

    return whole;
}

function throwShadowOf(plain: Mesh[], [first, ...rest]: Mesh[])
{
    if (!first)
    {
        return;
    }

    const own = first.geometry.index!.count;
    first.geometry = mergeGeometries([first.geometry, ...plain.map(mesh => mesh.geometry)]);
    castFromRest(first, own);
    first.userData.baked = true;

    for (const mesh of rest)
    {
        mesh.castShadow = false;
        mesh.userData.baked = true;
    }
}

// Copies of a one-mesh piece that move or shrink by themselves. They need a material of their own (docs/graphics.md).
export function many(name: string, part: string, count: number)
{
    const [{ geometry, material }] = meshesOf(pieceOf(name, part));

    return new InstancedMesh(geometry, material.clone(), count);
}
