import { Group, type Mesh, type Object3D } from 'three';
import { copyOf, joined, partOf, without } from './dockModels';
import { seasonLayer } from './kit';
import type { OldLook, Spot } from './oldLooks';
import type { Swatch } from './season';

const SNOWY: Swatch = [1, 0, 0, 0];
const HERE: Spot[]  = [{ x: 0, y: 0, z: 0 }];
// So a live picture isn't lost in the glass behind it.
const IN_FRONT = 0.004;

export function standing(name: string, { parent, spots = HERE, screen }: OldLook)
{
    const models = spots.map(spot => placed(copyOf(name), spot));

    if (screen)
    {
        showOn(models[0], screen);
    }

    parent.add(still(models));
}

export function placed(model: Object3D, { x, y, z, turn = 0 }: Spot)
{
    model.position.set(x, y, z);
    model.rotation.y = turn;

    return model;
}

// The game's own live picture, put where the model's painted one was.
function showOn(model: Object3D, screen: Mesh)
{
    screen.position.copy(partOf(model, 'screen').position);
    screen.position.z += IN_FRONT;
    without(model, 'screen');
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

    for (const mesh of joined(snow).children as Mesh[])
    {
        mesh.castShadow = false;
        whole.add(seasonLayer(mesh, SNOWY));
    }

    return whole;
}
