// In front of her house, where the player stands in the rain and cries.
import { HOUSE_PATH_Z } from './floorPlan';
import { turnBetween, type Player } from './player';

export const RAIN_PAD = { x: 21.6, z: HOUSE_PATH_Z, r: 0.95 };
export const HER_DOOR = { x: 26.4, z: HOUSE_PATH_Z };

const TURN = 3;

export interface Home { isCrying: boolean }

export const newHome = (): Home => ({ isCrying: false });

// Standing still there, they turn to face her window.
export function cryAtHome(home: Home, player: Player, dt: number)
{
    home.isCrying = (player.x - RAIN_PAD.x) ** 2 + (player.z - RAIN_PAD.z) ** 2 < RAIN_PAD.r ** 2;

    if (home.isCrying && !player.moving)
    {
        player.h += turnBetween(player.h, Math.atan2(HER_DOOR.x - player.x, HER_DOOR.z - player.z)) * Math.min(1, dt * TURN);
    }
}
