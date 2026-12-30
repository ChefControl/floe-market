import { CY } from '../cellarFloor';
import { floorSheet } from '../cellarFloor/sheet';
import { quietly } from '../kit';
import { PREP } from '../layout';
import { pieceOf } from '../models';
import { castNone, placed, still } from '../models/places';

// Just over the prep hall's flagstones.
const ABOVE = CY + 0.003;

export const stoneFloor = () => quietly(() =>
{
    const middle = { x: (PREP.x0 + PREP.x1) / 2, y: ABOVE, z: (PREP.z0 + PREP.z1) / 2 };
    const border = castNone(still([placed(pieceOf('prepStoneFloor', 'border'), middle)]));

    return [floorSheet('stone', PREP, ABOVE), border];
});
