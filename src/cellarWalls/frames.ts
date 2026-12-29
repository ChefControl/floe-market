import type { Object3D } from 'three';
import { cellar, CY, parts } from '../cellarFloor';
import { DOORS } from '../layout';
import { type Spot, standing } from '../models/places';

type Door = (typeof DOORS)[number];

const HALF_WIDTH = 0.9;

export interface Frame extends Spot { parent: Object3D; posts: { x: number; z: number }[] }

// The stall door has a frame of its own, and the wing is open to the dining room.
const hasFrame = ({ a, b }: Door) => b !== 'den' && !(a === 'resto' && b === 'wing');

const FRAMED = DOORS.filter(hasFrame);

export const FRAMES = FRAMED.map(frameOf);

function frameOf(door: Door): Frame
{
    const x      = (door.x0 + door.x1) / 2;
    const z      = (door.z0 + door.z1) / 2;
    const parent = groupOf(door);

    if (door.x1 - door.x0 > door.z1 - door.z0)
    {
        return { parent, x, y: CY, z, posts: [{ x: x - HALF_WIDTH, z }, { x: x + HALF_WIDTH, z }] };
    }

    return { parent, x, y: CY, z, turn: Math.PI / 2, posts: [{ x, z: z - HALF_WIDTH }, { x, z: z + HALF_WIDTH }] };
}

function groupOf({ b }: Door)
{
    if (b === 'grow')
    {
        return parts.grow;
    }

    if (b === 'loans' || b === 'vip' || b === 'cards')
    {
        return parts.den;
    }

    return cellar;
}

export function raiseFrames()
{
    for (const parent of new Set(FRAMES.map(frame => frame.parent)))
    {
        parent.add(standing('doorFrame', FRAMES.filter(frame => frame.parent === parent)));
    }
}
