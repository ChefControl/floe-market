// Where things stand in the casino yacht's salon, and the chips its tables take.
import { inSalon, SALON, SHIP, type Places, type StageN } from './floorPlan';
import type { Spot } from './marketPlan';

// Each stage earns about ten times as much as the one before, so its chips are ten times bigger.
export const CHIPS: Record<StageN, number[]> = { 1: [5, 25, 100, 500], 2: [50, 250, 1000, 5000], 3: [500, 2500, 10_000, 50_000] };

// The restroom stall, its door, and the toilet. All from the middle of the ship.
export const STALL  = { x0: 2.0, x1: SALON.x1 - 0.06, z0: 1.45, z1: SALON.side - 0.06, h: 1.7 };
export const DOOR   = { z0: 1.98, z1: 2.7, h: 1.55 };
export const DOOR_Z = (DOOR.z0 + DOOR.z1) / 2;
export const SEAT   = 0.42;
export const SIT    = { x: STALL.x1 - 0.52, z: DOOR_Z, rise: SEAT - 0.335 };

export const CRY_PAD   = { x: STALL.x0 - 0.62, z: DOOR_Z };
export const SHAME_PAD = { x: SALON.x0 + 2.6, z: 2.34 };

// The waiter's beat, from end to end.
export const BEAT = { x0: SALON.x0 + 2.4, x1: STALL.x0 - 1.1, z: SALON.side - 0.9 };

const PAD_REACH = 0.6;

export interface Standing extends Spot { y: number }

const isOnPad = (places: Places, player: Standing, pad: Spot) =>
    inSalon(places, player) && (player.x - SHIP.x - pad.x) ** 2 + (player.z - SHIP.z - pad.z) ** 2 < PAD_REACH * PAD_REACH;

export const isByTheStall = (places: Places, player: Standing) => isOnPad(places, player, CRY_PAD);
export const isAtTheWall  = (places: Places, player: Standing) => isOnPad(places, player, SHAME_PAD);
