// What stands in the casino's salon and on its quay, and the room each thing takes up on the floor.
import { DECKS, GAMES, SALON, SHIP } from './floorPlan';
import type { Box } from './obstacles';

// From the middle of the ship.
export const BAR     = { x: SALON.x0 + 1.1, z0: -2.75, z1: 2.55, stools: [-2.1, -1.05, 0, 1.05, 2.1] };
export const STOOL_X = BAR.x + 0.55;
// The guests' machines, turned a little towards the room's open side, the far one out from the wall so its player can be seen.
export const SLOT_ROW = { x: SALON.x1 - 0.46, zs: [-2.62, -1.65], out: [0.25, 0], turn: 0.3, half: 0.45 };
export const PALMS    = [[SALON.x1 - 0.26, SALON.side - 0.24]];
// At the front corner of the roulette table.
export const FAN = { x: -6.05, z: -0.6 };
// Half the way through the east wall.
export const DOORWAY = DECKS.stairs.half + 0.2;

export const ROULETTE_TABLE  = { x: GAMES.roulette.x, z: GAMES.roulette.z - 1.65, half: { x: 0.78, z: 0.82 } };
export const BLACKJACK_TABLE = { x: GAMES.blackjack.x, z: GAMES.blackjack.z - 1.75 };
export const SLOT_BANK       = { x: GAMES.slots.x, z: GAMES.slots.z - 2.25, gap: 0.85 };
export const TICKET_BOOTH    = { x: -12.6, z: -4.35, w: 1.3, d: 0.9 };
export const QUAY_CRATES     = { x: -23.3, z: -4.45, w: 1.9, d: 1.0 };

// How near a walker's middle can come to anything.
const ROOM = 0.3;

const ON_THE_QUAY = [TICKET_BOOTH, QUAY_CRATES];

export const harborBoxes    = (): Box[] => ON_THE_QUAY.map(({ x, z, w, d }) => ({ x, z, hx: w / 2 + ROOM, hz: d / 2 + ROOM }));
export const rouletteBoxes  = (): Box[] => [{ x: ROULETTE_TABLE.x, z: ROULETTE_TABLE.z, hx: ROULETTE_TABLE.half.x + 0.06 + ROOM, hz: ROULETTE_TABLE.half.z + 0.06 + ROOM }];
export const blackjackBoxes = (): Box[] => [{ x: BLACKJACK_TABLE.x, z: BLACKJACK_TABLE.z - 0.2, hx: 1.08 + ROOM, hz: 0.6 + ROOM }];
export const slotBoxes      = (): Box[] => [{ x: SLOT_BANK.x, z: SLOT_BANK.z, hx: SLOT_BANK.gap + 0.37 + ROOM, hz: 0.3 + ROOM }];

// The bar with its stools, the slot machines by the wall, the palm, the fan, and the east wall either side of the door.
export function salonBoxes(): Box[]
{
    const along  = (x: number) => SHIP.x + x;
    const across = (z: number) => SHIP.z + z;
    const bar1   = STOOL_X + 0.25;
    const row0   = SLOT_ROW.x - 1.15;
    const rowZ   = [SLOT_ROW.zs[0] - SLOT_ROW.half, SLOT_ROW.zs[SLOT_ROW.zs.length - 1] + SLOT_ROW.half];
    const wall   = { x: along(SALON.x1), hx: 0.08 + ROOM, hz: (SALON.side - DOORWAY) / 2 };

    return [
        { x: along((SALON.x0 + bar1) / 2), z: across((BAR.z0 + BAR.z1) / 2), hx: (bar1 - SALON.x0) / 2 + ROOM, hz: (BAR.z1 - BAR.z0) / 2 + ROOM },
        { x: along((row0 + SALON.x1) / 2), z: across((rowZ[0] + rowZ[1]) / 2), hx: (SALON.x1 - row0) / 2 + ROOM, hz: (rowZ[1] - rowZ[0]) / 2 + ROOM },
        ...PALMS.map(([x, z]) => ({ x: along(x), z: across(z), hx: 0.15 + ROOM, hz: 0.15 + ROOM })),
        { x: along(FAN.x), z: across(FAN.z), hx: 0.25 + ROOM, hz: 0.25 + ROOM },
        { ...wall, z: across(-(DOORWAY + SALON.side) / 2) },
        { ...wall, z: across((DOORWAY + SALON.side) / 2) },
    ];
}
