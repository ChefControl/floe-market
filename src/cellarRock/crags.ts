import { placeOf } from './place';
import type { Stone } from './stones';

const BOULDERS      = ['boulderA', 'boulderB', 'boulderC'];
const BOULDER_WIDTH = 0.7;
const CRAGS         = [
    { part: 'cragA', half: 1.15, height: 0.95 },
    { part: 'cragB', half: 1.3, height: 0.7 },
    { part: 'cragC', half: 0.85, height: 1.1 },
];

interface Rock { x: number; y: number; z: number; turn: number; roll: number; light: number }

const oneOf = <Item>(items: Item[], roll: number) => items[Math.floor(roll * items.length)];

export function boulder({ x, y, z, turn, roll, light, width }: Rock & { width: number }): Stone
{
    const size = width / BOULDER_WIDTH;

    return { part: oneOf(BOULDERS, roll), place: placeOf({ x, y, z, turn, size: [size, size, size] }), light };
}

// Never higher than `highest`, or it would hide the room behind it.
export function crag({ x, y, z, turn, roll, light, half, highest }: Rock & { half: number; highest: number }): Stone
{
    const shape = oneOf(CRAGS, roll);
    const size  = half / shape.half;
    const tall  = Math.min(size, highest / shape.height);

    return { part: shape.part, place: placeOf({ x, y, z, turn, size: [size, tall, size] }), light };
}
