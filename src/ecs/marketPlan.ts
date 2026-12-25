// Where the market's and the restaurant's goods are kept, how much each place holds, and how the crew walks between them.

export interface Spot {
    x: number;
    z: number;
}

export const HALL_BOX  = { x0: -10, x1: 10, z0: 1.5, z1: 15.5 };
export const FARM_DOOR = { z0: 2.4, z1: 4.0 };
export const PATH_X    = { x0: -12.3, x1: -11.1 };

export const ROAD1_X   = 9.75;
export const ROAD2_X   = 14.2;
export const ROAD_HALF = 1.3;

export const CAPACITY = { pile: 54, fishTray: 48, ricePot: 48, fieldStack: 40, counter: 48, sled: 48, runner: 8, arms: 6, till: 90, takeout: 24, customer: 12, porter: 18, pass: 15, table: 3, tray: 4, board: 2 };

// Where the player fishes from, and the harpoon and the net.
export const PAD     = { x: -4.5, z: -5.2, r: 1.05 };
export const HARPOON = { x: -6.9, z: -5.9 };
export const NET     = { x: -1.2, z: -10.8 };

export const PILE       = { x: 2.1, z: -5.0 };
export const CHOP       = { x: 0.5, z: -5.6 };
export const PILE_STAND = { x: PILE.x, z: PILE.z + 1.35 };

export const FRONT_STALL  = { x: 3, z: 7.95 };
export const COUNTER_DROP = { x: 3, z: 6.65 };
export const SLED_DROP    = { x: 6.55, z: -1 };
export const FISH_DROP    = { x: 2.6, z: 1.05 };
export const RICE_DROP    = { x: -2.6, z: 1.05 };
export const DROP_REACH   = 1;

const DOOR_Z = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2;

export const FIELD_STACK = { x: (PATH_X.x0 + PATH_X.x1) / 2, z: -0.6 };
export const STACK_STAND = { x: FIELD_STACK.x, z: FIELD_STACK.z - 0.85 };

export const STACK_TO_POT = [
    { x: FIELD_STACK.x, z: DOOR_Z },
    { x: HALL_BOX.x0 + 0.6, z: DOOR_Z },
    { x: -6.8, z: 1.45 },
    { x: RICE_DROP.x, z: RICE_DROP.z - 0.1 },
];

const QUEUE_GAP = 0.6;

export const stackStand = (place: number): Spot => ({ x: STACK_STAND.x, z: STACK_STAND.z - QUEUE_GAP * place });

// Seconds between diners at an ordinary time, and the plates a bag of rice makes.
export const SPAWN_EVERY    = 3.5;
export const PLATES_PER_BAG = 2;

// The squares where levels are bought, in the market and in the restaurant.
export const MARKET_SQUARE = { x: 0.9, z: 5.4 };
export const SUSHI_SQUARE  = { x: -3.6, z: 5.0 };
