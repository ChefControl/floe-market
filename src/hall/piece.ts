import { Group } from 'three';
import { HALL_BOX } from '../layout';
import { scene } from '../render';

export const MID = (HALL_BOX.z0 + HALL_BOX.z1) / 2;

// A part of the building that the opening scene grows by itself.
export function piece(x: number, z: number)
{
    const group = new Group();
    group.position.set(x, 0, z);
    group.visible = false;
    scene.add(group);

    return group;
}
