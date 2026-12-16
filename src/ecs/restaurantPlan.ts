// Where everything in the restaurant is: the bar and its belt, the seats, the garden tables and the ways between them.
import { FY } from './floorPlan';
import { PLATES_PER_BAG, SPAWN_EVERY, type Spot } from './marketPlan';

export { PLATES_PER_BAG, SPAWN_EVERY };

export interface Place extends Spot {
    y: number;
}

export const BAR   = { x: 0, z: 9.0, L: 4.2, R: 1.25 };
export const BAR_H = 0.85;
// How far out from its middle line the bar reaches.
export const BAR_OUT = 1.95;
// How far walkers keep from the furniture.
export const ROOM_TO_PASS = 0.3;

// The kitchen line and the cashier's desk.
export const KITCHEN = { x: 0, z: 2.6, w: 12, d: 1.0, h: 0.8 };
export const DESK    = { x: 6.5, z: 14.3, w: 1.2, d: 0.6 };

const SEAT_R  = 2.45;
const LEDGE_R = 1.7;

// The belt: how many places it has for plates, and seconds for each to reach the next one.
export const SLOTS = 30;
export const STEP  = 1.0;

export const PERIM = 4 * BAR.L + 2 * Math.PI * BAR.R;
export const SP    = PERIM / SLOTS;

// Seconds a diner eats a plate, and waits before giving up.
export const EAT      = 1.5;
export const PATIENCE = 40;

// Seconds a chef slices.
export const SLICE = 0.8;

// The garden's ground, under its tables.
export const GARDEN_Y = 0.02;
export const TABLE_H  = 0.72;

export const STREET   = { x: 0.5, z: 34 };
export const GARDEN   = { x: 0.4, z: 18.6 };
export const GATE     = { x: 0.2, z: 15.6 };
export const ENTRANCE = { x: 0, z: 14.0 };
export const HOME     = [{ x: -0.4, z: 18.6 }, { x: -0.6, z: 34 }];

// The serving counter, where the waiters pick up.
export const PASS = { x: 5.2, z: 15.95, w: 1.7, d: 0.5, h: 0.9 };

export interface SeatPlan {
    pos:   Place;
    h:     number;
    // The belt's place that passes in front of it, or -1 in the garden.
    q:     number;
    // Where their plates go.
    ledge: Place;
    via:   Spot[];
    // Which row of garden tables it's in, or null at the bar. A waiter brings the plates out there.
    row:   number | null;
}

export function barPoint(along: number): Spot
{
    const { x, z, L, R } = BAR;
    let left             = ((along % PERIM) + PERIM) % PERIM;

    if (left < 2 * L)
    {
        return { x: x - L + left, z: z - R };
    }

    left -= 2 * L;

    if (left < Math.PI * R)
    {
        return bend(x + L, -Math.PI / 2 + left / R);
    }

    left -= Math.PI * R;

    return left < 2 * L ? { x: x + L - left, z: z + R } : bend(x - L, Math.PI / 2 + (left - 2 * L) / R);
}

const bend = (x: number, angle: number) => ({ x: x + BAR.R * Math.cos(angle), z: BAR.z + BAR.R * Math.sin(angle) });

export function slotNear(point: Spot)
{
    let nearest  = 0;
    let distance = Infinity;

    for (let i = 0; i < SLOTS; i++)
    {
        const { x, z } = barPoint(i * SP);
        const away     = (x - point.x) ** 2 + (z - point.z) ** 2;

        if (away < distance)
        {
            distance = away;
            nearest = i;
        }
    }

    return nearest;
}

type SeatSpot = [x: number, side: -1 | 1];

const SEAT_X     = [-4.2, -3.15, -2.1, -1.05, 0, 1.05, 2.1, 3.15, 4.2];
const AISLE      = 7.4;
const NORTH_WALK = 5.3;
const SOUTH_WALK = 12.9;

const bothSides = (xs: number[]): SeatSpot[] => xs.flatMap((x): SeatSpot[] => [[x, 1], [x, -1]]);

export const FIRST_SEATS = bothSides(SEAT_X.slice(2, 7));
export const MORE_SEATS  = bothSides([...SEAT_X.slice(0, 2), ...SEAT_X.slice(7)]);

const besideBelt = (x: number) => Math.min(BAR.x + BAR.L, Math.max(BAR.x - BAR.L, x));

export function seatAtBar([x, side]: SeatSpot): SeatPlan
{
    const aisle = x < 0 ? -AISLE : AISLE;

    return {
        pos:   { x, y: FY + 0.25, z: BAR.z + side * SEAT_R },
        h:     side > 0 ? Math.PI : 0,
        q:     slotNear({ x: besideBelt(x), z: BAR.z + side * BAR.R }),
        ledge: { x, y: FY + BAR_H + 0.02, z: BAR.z + side * LEDGE_R },
        via:   side > 0 ? [{ x, z: SOUTH_WALK }] : [{ x: aisle, z: SOUTH_WALK }, { x: aisle, z: NORTH_WALK }, { x, z: NORTH_WALK }],
        row:   null,
    };
}

// Where the chefs stand inside the bar, and which side of it they face.
export const CHEF_SPOTS = [{ x: 0, side: -1 }, { x: -2.4, side: 1 }, { x: 2.4, side: 1 }];

// ---------- the garden ----------
export const ROWS = [
    { side: 1, z: 19.9, xs: [4.5, 5.8, 7.1, 8.4] },
    { side: -1, z: 21.0, xs: [-4.5, -5.8, -7.1, -8.4] },
];

export const SEAT_D = 0.58;
const LANE_D        = 1.15;

export const TURN_X = 3.6;

// From the serving counter to the lanes between each row's tables.
export const ROW_WAY = [[{ x: 4.2, z: 18.45 }, { x: TURN_X, z: 18.75 }], [{ x: 2.4, z: PASS.z + 1.0 }, { x: -TURN_X, z: 18.7 }]];

export function seatsInRow(row: number): SeatPlan[]
{
    const { side, z, xs }   = ROWS[row];
    const seats: SeatPlan[] = [];

    for (const x of xs)
    {
        for (const beside of [-1, 1])
        {
            const lane = z + beside * LANE_D;
            seats.push({
                pos:   { x, y: GARDEN_Y + 0.25, z: z + beside * SEAT_D },
                h:     beside < 0 ? 0 : Math.PI,
                q:     -1,
                ledge: { x, y: GARDEN_Y + TABLE_H + 0.05, z: z + beside * 0.14 },
                via:   [{ x: side * TURN_X, z: lane }, { x, z: lane }],
                row,
            });
        }
    }

    return seats;
}

export const waiterHome = (row: number) => ({ x: PASS.x + (row ? 0.5 : -0.5), z: PASS.z + PASS.d / 2 + 0.55 });

// What's in a walker's way out there, with the first so many rows of tables.
export function gardenBoxes(rows: number)
{
    const boxes = [{ x: PASS.x, z: PASS.z, hx: PASS.w / 2 + ROOM_TO_PASS, hz: PASS.d / 2 + ROOM_TO_PASS }];

    for (const { z, xs } of ROWS.slice(0, rows))
    {
        boxes.push(...xs.map(x => ({ x, z, hx: 0.45, hz: SEAT_D + ROOM_TO_PASS })));
    }

    return boxes;
}
