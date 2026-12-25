// In front of her house, where the player stands in the rain and cries.
import { HOUSE_PATH_Z } from './floorPlan';
import { turnBetween, type Player } from './player';

export const RAIN_PAD = { x: 21.6, z: HOUSE_PATH_Z, r: 0.95 };
export const HER_DOOR = { x: 26.4, z: HOUSE_PATH_Z };
// The front wall of her house, where the yard ends.
export const HER_WALL = HER_DOOR.x - 2;

const TURN = 3;

// Seconds it takes to come down hard, and to stop.
const RAIN_IN  = 2.5;
const RAIN_OUT = 3;

// `rain` is how hard it's raining, 0 to 1.
export interface Home { isCrying: boolean; rain: number }

export const newHome = (): Home => ({ isCrying: false, rain: 0 });

// Standing still there, they turn to face her window.
export function cryAtHome(home: Home, player: Player, dt: number)
{
    home.isCrying = (player.x - RAIN_PAD.x) ** 2 + (player.z - RAIN_PAD.z) ** 2 < RAIN_PAD.r ** 2;

    home.rain = home.isCrying ? Math.min(1, home.rain + dt / RAIN_IN) : Math.max(0, home.rain - dt / RAIN_OUT);

    if (home.isCrying && !player.moving)
    {
        player.h += turnBetween(player.h, Math.atan2(HER_DOOR.x - player.x, HER_DOOR.z - player.z)) * Math.min(1, dt * TURN);
    }
}
