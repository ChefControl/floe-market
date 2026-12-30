import { CY, type Side } from '../cellarFloor';
import { placeOf } from './place';
import type { Stone } from './stones';

const SHAPES = [
    { upTo: 0.63, width: 0.56, parts: ['short'] },
    { upTo: 0.78, width: 0.7, parts: ['midA', 'midB'] },
    { upTo: Infinity, width: 0.84, parts: ['longA', 'longB'] },
];

// So the row doesn't outshine the rail in front of it.
const DIMMED = 0.82;

const AWAY_FROM_ROOM: Record<Side, number> = { n: Math.PI, s: 0, w: -Math.PI / 2, e: Math.PI / 2 };

interface Block { x: number; z: number; ground: number; side: Side; length: number; nth: number }

// One stone of the row round a room, its front to the room.
export function kerbStone({ x, z, ground, side, length, nth }: Block): Stone
{
    const { width, parts } = SHAPES.find(({ upTo }) => length <= upTo)!;
    const part             = parts[nth % parts.length];
    const place            = placeOf({ x, y: CY + ground, z, turn: AWAY_FROM_ROOM[side], size: [length / width, 1, 1] });

    return { part, place, light: DIMMED };
}
