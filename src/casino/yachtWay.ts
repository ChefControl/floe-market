// The yacht's way in from the open sea, for what's drawn of her and round her. When she comes is up to src/ecs/casinoBoat.ts.
import { course } from '../course';
import { SAIL } from '../ecs/casinoBoat';
import { hullHalf, SHIP } from '../layout';
import { V, type XZ } from '../util';

export interface YachtPlace extends XZ { turn: number }

// How far off the quay she stops, before she comes alongside.
const OFF = 3;

const IN = course([V(SHIP.x - 18, 0, -27), V(SHIP.x - 18, 0, SHIP.z - OFF - 3), V(SHIP.x - 9, 0, SHIP.z - OFF), V(SHIP.x, 0, SHIP.z - OFF)]);

export const smooth = (factor: number) => factor * factor * (3 - 2 * factor);

// Sets `place` to where she is this many seconds after setting sail. She's built with her bow to the east.
export function placeYacht(place: YachtPlace, time: number)
{
    if (time < SAIL.in)
    {
        const { x, z, dx, dz } = IN(1 - (1 - time / SAIL.in) ** 2);
        place.x = x;
        place.z = z;
        place.turn = Math.atan2(-dz, dx);

        return;
    }

    const across = Math.min(1, (time - SAIL.in) / SAIL.alongside);
    place.x = SHIP.x;
    place.z = SHIP.z - OFF * (1 - smooth(across));
    place.turn = 0;
}

// How far a point is from her side, bow or stern: 0 anywhere under her.
export function gapToYacht({ x: shipX, z: shipZ, turn }: YachtPlace, { x, z }: XZ)
{
    const east  = x - shipX;
    const south = z - shipZ;
    const along = east * Math.cos(turn) - south * Math.sin(turn);
    const aside = Math.abs(east * Math.sin(turn) + south * Math.cos(turn));
    const ends  = Math.max(0, along - SHIP.bow, -SHIP.half - along);

    return Math.hypot(ends, Math.max(0, aside - hullHalf(Math.min(along, SHIP.bow))));
}
