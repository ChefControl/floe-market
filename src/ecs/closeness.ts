// How small the cellar's little rooms are: the view comes in closer there, and the player's steps get shorter with it.
import { CLUB_WAY } from './cellarPlan';
import { CARDS, DEN, LOANS, LOO, VIP, type Places } from './floorPlan';
import type { Spot } from './marketPlan';
import type { Player } from './player';

export const CLOSE = { restroom: 0.78, club: 0.55 };

const EDGE    = 0.3;
const EASE    = 2.5;
const SETTLED = 0.005;

interface Room { x0: number; x1: number; z0: number; z1: number }

const CLUB: Room[] = [DEN, LOANS, CARDS, VIP, CLUB_WAY];

export const isInside = ({ x, z }: Spot, room: Room, edge = EDGE) => x > room.x0 - edge && x < room.x1 + edge && z > room.z0 - edge && z < room.z1 + edge;

// 1 anywhere that's big enough.
export function closenessAt({ level, found }: Places, spot: Spot)
{
    if (!level.down)
    {
        return 1;
    }

    if (isInside(spot, LOO, 0))
    {
        return CLOSE.restroom;
    }

    return found.den && isInClub(spot) ? CLOSE.club : 1;
}

function isInClub(spot: Spot)
{
    for (const room of CLUB)
    {
        if (isInside(spot, room))
        {
            return true;
        }
    }

    return false;
}

export function shortenSteps({ places, player }: { places: Places; player: Player }, dt: number)
{
    const closeness = closenessAt(places, player);
    player.stride += (closeness - player.stride) * Math.min(1, dt * EASE);

    if (Math.abs(player.stride - closeness) < SETTLED)
    {
        player.stride = closeness;
    }
}
