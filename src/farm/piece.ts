import { Group } from 'three';
import { scene } from '../render';

// A part of the farm that the opening grows by itself, hidden until then.
export function piece(x: number, z: number)
{
    const group = new Group();
    group.position.set(x, 0, z);
    group.visible = false;
    scene.add(group);

    return group;
}
