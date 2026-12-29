import { HEARTH } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { CELLAR_Y } from '../layout';
import { copyOf } from '../models';
import { castAsOne, placed, still } from '../models/places';

const TO_THE_WALL = 0.85;

// The stove under the great pot, and the prep counter behind it.
export function hearth()
{
    return quietly(() => castAsOne(still([
        placed(copyOf('hearthStove'), { x: HEARTH.x, y: CELLAR_Y, z: HEARTH.z }),
        placed(copyOf('prepBoardCounter'), { x: HEARTH.x, y: CELLAR_Y, z: HEARTH.z - TO_THE_WALL }),
    ])));
}
