import { Group } from 'three';
import { pieceOf } from '../models';
import { placed } from '../models/places';

const KINDS = ['A', 'B', 'C'];
const WIDE  = ['A', 'B'];
const BIG   = 1;

export interface BoulderSpot { x: number; y: number; z: number; scale: number; turn: number }

// One of the three boulders, with the snow that lies on it in winter.
export function boulder({ x, y, z, scale, turn }: BoulderSpot, i: number)
{
    const kinds = scale > BIG ? WIDE : KINDS;
    const kind  = kinds[i % kinds.length];
    const snow  = pieceOf('springBoulders', `snow${kind}`);
    const model = new Group().add(pieceOf('springBoulders', `rock${kind}`), snow);
    snow.name = 'snow';
    model.scale.setScalar(scale);

    return placed(model, { x, y, z, turn });
}
