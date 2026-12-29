import type { Object3D } from 'three';
import { type Finished, meshesOf } from '../models';

const LIT = 0.85;

// Lanterns and bulbs glow by themselves down here, more than the models do up in the daylight.
export function litUp(group: Object3D)
{
    for (const { material } of meshesOf(group))
    {
        if (material.name === 'Lamp')
        {
            (material as Finished).emissive.setScalar(LIT);
        }
    }

    return group;
}
