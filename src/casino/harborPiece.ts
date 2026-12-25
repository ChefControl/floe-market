import { Group, type Object3D } from 'three';
import { scene } from '../render';

// A group standing in the harbour, which things are put into by their places in the world.
export function piece(x: number, z: number)
{
    const group = new Group();
    group.position.set(x, 0, z);
    scene.add(group);

    return group;
}

export function put<Item extends Object3D>({ group, object, x, y, z }: { group: Group; object: Item; x: number; y: number; z: number })
{
    object.position.set(x - group.position.x, y, z - group.position.z);
    group.add(object);

    return object;
}
