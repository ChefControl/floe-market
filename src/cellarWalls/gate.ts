import { CY, parts } from '../cellarFloor';
import { DOORS, PREP } from '../layout';
import { pieceOf } from '../models';
import { placed, standing, still } from '../models/places';

const door = DOORS.find(({ b }) => b === 'grow')!;

export const GATE_X = (door.x0 + door.x1) / 2;

const SHUT_IN_FRONT = 0.08;
const SWUNG_BEHIND  = 0.4;
// The leaves hang on the door frame's posts.
const HINGE = 0.77;
const SWUNG = Math.PI / 2 - 0.15;

export function shutGate(wallZ: number)
{
    parts.hidden.add(
        standing('stoneWall', [{ x: (PREP.x0 + PREP.x1) / 2, y: CY, z: wallZ }]),
        standing('growGate', [{ x: GATE_X, y: CY, z: wallZ + SHUT_IN_FRONT }]),
    );
}

export function openGate()
{
    const z     = PREP.z0 - SWUNG_BEHIND;
    const left  = placed(pieceOf('growGate', 'leafLeft'), { x: GATE_X - HINGE, y: CY, z, turn: SWUNG });
    const right = placed(pieceOf('growGate', 'leafRight'), { x: GATE_X + HINGE, y: CY, z, turn: -SWUNG });
    parts.grow.add(still([left, right]));
}
