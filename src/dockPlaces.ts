import { Group, type Mesh, type Object3D } from 'three';
import { copyOf, joined, partOf, without } from './dockModels';
import { quietly, seasonLayer } from './kit';
import type { Swatch } from './season';

export interface Spot {
    x:     number;
    y:     number;
    z:     number;
    turn?: number;
}

const SNOWY: Swatch = [1, 0, 0, 0];
const HERE: Spot[]  = [{ x: 0, y: 0, z: 0 }];
// So a live picture isn't lost in the glass behind it.
const IN_FRONT = 0.004;

export const standing = (name: string, spots = HERE) => quietly(() => still(spots.map(spot => placed(copyOf(name), spot))));

// A model with the game's own live picture where its painted one was.
export function showing(name: string, screen: Mesh)
{
    return quietly(() =>
    {
        const model = copyOf(name);
        screen.position.copy(partOf(model, 'screen').position);
        screen.position.z += IN_FRONT;
        without(model, 'screen');
        const whole = still([model]);
        whole.add(screen);

        return whole;
    });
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

    for (const mesh of joined(snow).children as Mesh[])
    {
        mesh.castShadow = false;
        whole.add(seasonLayer(mesh, SNOWY));
    }

    return whole;
}
