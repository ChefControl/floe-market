import { Group, type Object3D } from 'three';
import type { Hung } from '../models/jointed';

type Three = [number, number, number];

export function boneAt(parent: Object3D, place: Three, turn: Three = [0, 0, 0])
{
    const bone = new Group();
    bone.position.set(...place);
    bone.rotation.set(...turn);
    parent.add(bone);

    return bone;
}

// How far a joint is turned at rest, which is how the model was made.
export interface Joint { bone: Group; x: number; z: number }

interface Chain { from: Object3D; count: number; length: number; x: number; z?: number }

// A tentacle, a whisker or a tail: each joint at the end of the one before.
export function chainOf({ from, count, length, x, z = 0 }: Chain)
{
    const joints: Joint[] = [];
    let parent            = from;

    for (let i = 0; i < count; i++)
    {
        const bone = boneAt(parent, [0, i ? -length : 0, 0], [x, 0, z]);
        joints.push({ bone, x, z });
        parent = bone;
    }

    return joints;
}

export function swing({ bone, x, z }: Joint, byX: number, byZ: number)
{
    bone.rotation.set(x + byX, 0, z + byZ);
}

// The model's parts are called tail1, tail2 and so on.
export function numbered(name: string, joints: Joint[]): Hung
{
    return Object.fromEntries(joints.map(({ bone }, i) => [`${name}${i + 1}`, bone]));
}
