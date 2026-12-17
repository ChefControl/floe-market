// The bins, and throwing away what's in the player's arms.
import { CELLAR_STAGE, CELLAR_Y, FY, KITCHEN, PREP, TERRACES, type Places, type StageN } from './floorPlan';
import { clearLanded } from './goods';
import type { Hands } from './hands';
import type { Spot } from './marketPlan';
import type { Player } from './player';

const REACH = 1.1;

export interface BinSpot extends Spot {
    y:     number;
    stage: StageN;
    down:  boolean;
}

export const CELLAR_BINS: BinSpot[] = [
    { x: KITCHEN.x0 + 0.5, y: CELLAR_Y, z: KITCHEN.z1 - 0.5, stage: CELLAR_STAGE, down: true },
    { x: PREP.x1 - 0.55, y: CELLAR_Y, z: PREP.z1 - 0.55, stage: CELLAR_STAGE, down: true },
];

export const BIN_SPOTS: BinSpot[] = [
    { x: 2.65, y: FY, z: -5.95, stage: 1, down: false },
    { x: -11.7, y: 0.06, z: -2.6, stage: 2, down: false },
    { x: -12.65, y: TERRACES[0].top, z: 4.7, stage: 2, down: false },
    ...CELLAR_BINS,
];

export function binNear({ stage, level }: Places, { x, z }: Spot)
{
    for (const bin of BIN_SPOTS)
    {
        if (bin.down === level.down && stage.n >= bin.stage && (x - bin.x) ** 2 + (z - bin.z) ** 2 < REACH * REACH)
        {
            return bin;
        }
    }

    return null;
}

interface Thrower { hands: Hands; places: Places; player: Player }

// The bin that what's in their arms would go in now.
export function binToUse({ hands, places, player }: Thrower)
{
    return player.holds.size || !hands.arms.landed.length ? null : binNear(places, player);
}

// They pick nothing up again until they've stepped away.
export function throwAway(thrower: Thrower)
{
    const { hands } = thrower;

    if (binToUse(thrower))
    {
        clearLanded(hands.arms);
        hands.tossed = true;
    }
}
