// Where everything in the cellar is: the stores, the machines, the pot, the soup bar and the rooms past the ring.
import { ARENA, CARDS, CELLAR_Y, type CellarRoom, CRAFT, DEN, DOORS, GROW, KITCHEN, LANDING, LIFT_ROOM, LOANS, LOO, OFFICE_ROOM, PREP, RESTO, ROOMS, VIP, WING } from './floorPlan';
import type { Spot } from './marketPlan';

export type Ing = 'rice' | 'fish' | 'mush';

export interface Pad extends Spot { r: number }
const pad = (x: number, z: number, radius: number): Pad => ({ x, z, r: radius });

const LINE_Z                                        = { rice: 3.0, fish: 6.8 };
const each                                          = (x: number) => ({ rice: { x, z: LINE_Z.rice }, fish: { x, z: LINE_Z.fish } });
export const LIFTS: Record<'rice' | 'fish', Spot>   = each(LIFT_ROOM.x1 - 0.6);
export const STORES: Record<'rice' | 'fish', Spot>  = each(LIFT_ROOM.x0 + 0.95);
export const BINS: Record<'rice' | 'fish', Spot>    = each(LIFT_ROOM.x0 + 0.15);
export const BIN_PADS: Record<'rice' | 'fish', Pad> = { rice: pad(PREP.x1 - 0.1, LINE_Z.rice, 0.55), fish: pad(PREP.x1 - 0.1, LINE_Z.fish, 0.55) };

export const CHUTE = { from: LIFTS.rice.x - 0.48, to: STORES.rice.x + 0.17, y0: 1.48, y1: 0.92 };

export const chuteY = (x: number) => CHUTE.y1 + ((x - CHUTE.to) / (CHUTE.from - CHUTE.to)) * (CHUTE.y0 - CHUTE.y1);

// The ladder up to the dock: its middle, the pad in front that climbs it, and where they stand when they've come down.
export const LADDER_BEAM = 1.0;
// (far enough back that the kitchen's wall and sign don't hide the pad)
export const LADDER      = { x: LANDING.x1 - LADDER_BEAM - 0.2, z: LANDING.z0 + 1.2 };
export const LADDER_PAD  = pad(LADDER.x, LADDER.z + 0.75, 0.6);
export const LADDER_FOOT = { x: LADDER.x - 1.65, y: CELLAR_Y, z: (LANDING.z0 + LANDING.z1) / 2 + 0.4 };

export const MAX_MACHINES = 6;

export function machineAt(ing: Ing, i: number): Spot
{
    if (ing === 'rice')
    {
        return { x: PREP.x0 + 1.0 + i * 1.0, z: PREP.z0 + 0.7 };
    }

    if (ing === 'fish')
    {
        return { x: PREP.x0 + 1.0 + i * 1.0, z: PREP.z1 - 0.7 };
    }

    return { x: GROW.x0 + 1.7 + (i % 3) * 2.8, z: GROW.z1 - 2.7 - Math.floor(i / 3) * 4.0 };
}

export function machinePad(ing: Ing, i: number, count = 1): Pad
{
    if (ing === 'mush')
    {
        const point = machineAt(ing, i);

        return pad(point.x, point.z + 0.95, 0.75);
    }

    const first = machineAt(ing, 0);
    const x     = first.x + (Math.min(MAX_MACHINES, Math.max(1, count)) - 1) / 2;

    return pad(x, ing === 'rice' ? first.z + 1.0 : first.z - 1.0, 0.8);
}

// ---------- the hearth room: the pot, its ledge, the bowl counter ----------
export const HEARTH = { x: KITCHEN.x0 + 4.2, z: KITCHEN.z0 + 0.8, w: 3.2, d: 1.2, h: 0.75 };
export const POT    = { x: HEARTH.x, z: HEARTH.z };

export const LEDGE: Record<Ing, Spot> = {
    rice: { x: HEARTH.x - 0.7, z: HEARTH.z + 1.0 }, fish: { x: HEARTH.x, z: HEARTH.z + 1.0 }, mush: { x: HEARTH.x + 0.7, z: HEARTH.z + 1.0 },
};

export const POT_PAD = pad(HEARTH.x, HEARTH.z + 1.95, 0.9);
export const COOK_AT = { x: HEARTH.x + 1.45, z: HEARTH.z + 1.6 };

export const COUNTER     = { x: KITCHEN.x1 - 0.65, z: KITCHEN.z1 - 0.75 };
export const COUNTER_PAD = pad(COUNTER.x - 0.95, COUNTER.z, 0.5);

export const CHIP_SPOT = { x: KITCHEN.x0 + 0.5, z: KITCHEN.z0 + 2.0 };

export const BAR = (() =>
{
    const x0 = 0.2;
    const x1 = ARENA.x1 + 0.2;
    const z0 = 3.65;
    const z1 = ARENA.z1 + 0.04;

    return { x0, x1, z0, z1, d: 0.7, top: 0.95, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
})();

export const FLAP = { z0: BAR.z1 - 0.9, z1: BAR.z1 };

export const BAR_PAD = pad(2.2, 5.6, 0.8);

export const fromBar = (point: Spot) => Math.hypot(Math.max(BAR.x0 - point.x, 0, point.x - BAR.x1), Math.max(BAR.z0 - point.z, 0, point.z - BAR.z1));

export const nearBar = (point: Spot): Spot => ({ x: Math.min(BAR.x1, Math.max(BAR.x0, point.x)), z: Math.min(BAR.z1, Math.max(BAR.z0, point.z)) });

export const inSquare = (point: Spot) => point.x > BAR.x0 + BAR.d - 0.1 && point.x < KITCHEN.x0 - 0.05 && point.z > BAR.z0 + BAR.d - 0.1 && point.z < BAR.z1 + 0.1;

export const BAR_PLACES: Spot[] = (() =>
{
    const { x0, x1, z0, d } = BAR;
    const ROWS              = 0.17;
    const GAP               = 0.4;
    const WEST              = 7;
    const from              = FLAP.z0 - 0.15;

    const rows = ({ count, first2, dir, gap, at }: { count: number; first2: number; dir: number; gap: number; at: (time: number, side: number) => Spot }) =>
        Array.from({ length: count * 2 }, (_, i) => at(first2 + dir * (Math.floor(i / 2) * gap + (i % 2) * gap / 2), i % 2 ? 1 : -1));

    return [
        ...rows({ count: WEST, first2: from, dir: -1, gap: (from - (z0 + d + 0.1)) / (WEST - 0.5), at: (z, scale) => ({ x: x0 + d / 2 + scale * ROWS, z }) }),
        ...rows({ count: 8, first2: x0 + 0.15, dir: 1, gap: GAP, at: (x, scale) => ({ x, z: z0 + d / 2 + scale * ROWS }) }),
    ].filter(point => point.x < x1 - 0.1);
})();

export const BAR_SPOTS: Spot[] = (() =>
{
    // (none on the north side's east end: the sake barrels stand there; and none outside the flap, to keep it clear)
    const { x0, z0 } = BAR;
    const OUT        = 0.35;

    return [
        ...[0.75, 1.45, 2.15].map(x => ({ x, z: z0 - OUT })),
        ...[4.25, 4.9, 5.55, 6.2].map(z => ({ x: x0 - OUT, z })),
    ];
})();

export const FLOOR = { x0: ARENA.x0 + 0.7, x1: ARENA.x1 - 0.5, z0: 3.9, z1: ARENA.z1 - 0.3 };

export const GONG     = { x: -5.3, z: 4.3 };
export const GONG_PAD = pad(GONG.x, GONG.z + 1.3, 0.85);
export const CASHIER  = { x: ARENA.x1 - 0.55, z: -5.2 };

export const WATCH = pad(0.7, -5.6, 0.7);

export const TEPPO  = { x: 2.6, z: -8.5 };
export const CORNER = { x: 1.0, z: -0.4 };

export const TUNNEL_W = 1.3;
export const TUNNEL_D = 5;

export const TUNNELS = [
    { side: 'w' as const, at: 6.2, mouth: { x: ARENA.x0 + 0.5, z: 6.2 }, deep: { x: ARENA.x0 - TUNNEL_D + 0.6, z: 6.2 } },
    { side: 'n' as const, at: -11.9, mouth: { x: -11.9, z: ARENA.z0 + 0.5 }, deep: { x: -11.9, z: ARENA.z0 - TUNNEL_D + 0.6 } },
];

export const BENCH     = { x: CRAFT.x0 + 0.55, z: (CRAFT.z0 + CRAFT.z1) / 2, w: 1.0, d: 2.4 };
export const BENCH_PAD = { x: BENCH.x + 1.65, z: BENCH.z };
// Each room whose upgrades the bench sells (all of them at the bench now, so a room's tiles point there).
export type MenuRoom = 'prep' | 'grow' | 'hearth' | 'venue';
export const ROOM_MENUS: Record<MenuRoom, Spot> = { prep: BENCH_PAD, grow: BENCH_PAD, hearth: BENCH_PAD, venue: BENCH_PAD };

export const ARCH_HALF = 1.0;
export const ARCHES    = [DEN.x0 + 6.75, DEN.x0 + 8.75, DEN.x0 + 10.75];
export type Booth = 'eddie' | 'harry' | 'tommy';

export const BOOTHS: Record<Booth, Spot & { face: number }> = {
    eddie: { x: VIP.x0 + 0.72, z: (VIP.z0 + VIP.z1) / 2, face: Math.PI / 2 },
    harry: { x: LOANS.x0 + 0.75, z: LOANS.z0 + 2.1, face: Math.PI / 2 },
    tommy: { x: CARDS.x0 + 0.75, z: (CARDS.z0 + CARDS.z1) / 2, face: Math.PI / 2 },
};

export const DESKS = {
    eddie: { x: VIP.x0 + 1.55, z: (VIP.z0 + VIP.z1) / 2, r: 0.45, h: 0.76 },
    harry: { x: LOANS.x0 + 1.6, z: LOANS.z0 + 2.1, w: 0.7, d: 1.4, h: 0.78 },
    tommy: { x: CARDS.x0 + 1.45, z: (CARDS.z0 + CARDS.z1) / 2, w: 1.2, d: 0.6, h: 0.76 },
};

export const BOOTH_PADS: Record<Booth, Pad> = {
    eddie: pad(DESKS.eddie.x + DESKS.eddie.r + 0.65, DESKS.eddie.z, 0.6),
    harry: pad(DESKS.harry.x + DESKS.harry.w / 2 + 0.7, DESKS.harry.z, 0.6),
    tommy: pad(DESKS.tommy.x + DESKS.tommy.d / 2 + 0.75, DESKS.tommy.z, 0.6),
};

export const GUARDS = [{ x: DESKS.eddie.x + DESKS.eddie.r + 0.5, z: BOOTHS.eddie.z - 1.05, face: 0.75 }, { x: DESKS.eddie.x + DESKS.eddie.r + 0.5, z: BOOTHS.eddie.z + 1.0, face: Math.PI / 2 + 0.45 }];

export const LEDGER = {
    clerk:  { x: LOANS.x0 + 0.6, z: LOANS.z1 - 0.62 }, desk:   { x: LOANS.x0 + 1.22, z: LOANS.z1 - 0.62, w: 0.55, d: 0.95, h: 0.74 },
    safe:   { x: LOANS.x0 + 0.42, z: LOANS.z0 + 0.4 }, files:  { x: LOANS.x0 + 1.25, n: 3, z: LOANS.z0 + 0.26 },
    hats:   { x: LOANS.x1 - 0.32, z: LOANS.z0 + 0.38 }, cooler: { x: LOANS.x1 - 0.3, z: LOANS.z0 + 1.15 }, kelp:   { x: LOANS.x1 - 0.38, z: LOANS.z1 - 0.36 },
};

export const DEN_BAR = { x0: DEN.x0 + 0.25, x1: ARCHES[0] - ARCH_HALF - 0.15, front: DEN.z0 + 1.15, d: 0.55, h: 1.05 };
export const BARMAN  = { x: (DEN_BAR.x0 + DEN_BAR.x1) / 2 + 0.3, z: DEN.z0 + 0.3 };

export const BAR_STOOLS: Spot[] = [-1.45, -0.9, 0.85, -2.6, 1.35, 1.95].map(dx => ({ x: BARMAN.x + dx, z: DEN_BAR.front + 0.45 }));

export const GUS = BAR_STOOLS[3];

export const DRINK_PAD = pad(BARMAN.x, DEN_BAR.front + 0.95, 0.4);

export const WALL_BOOTHS = [
    { x: DEN.x0, z: DEN.z0 + 5.0, into: Math.PI / 2 }, { x: DEN.x0, z: DEN.z1 - 2.6, into: Math.PI / 2 },
    { x: DEN.x0 + 2.3, z: DEN.z1, into: Math.PI }, { x: DEN.x0 + 4.45, z: DEN.z1, into: Math.PI }, { x: DEN.x1 - 3.1, z: DEN.z1, into: Math.PI },
];

export const BOOTH_TABLE = 0.55;
export const BOOTH_SEAT  = 0.62;

export const inBooth = (second: (typeof WALL_BOOTHS)[number], across: number, out: number) =>
    ({ x: second.x + across * Math.cos(second.into) + out * Math.sin(second.into), z: second.z - across * Math.sin(second.into) + out * Math.cos(second.into) });

export const BOOTH_SEATS = WALL_BOOTHS.map(second => [-1, 1].map(scale => ({ ...inBooth(second, scale * BOOTH_SEAT, BOOTH_TABLE), face: second.into - scale * Math.PI / 2 })));

export const SNUG = { ...BOOTH_SEATS[0][1], table: inBooth(WALL_BOOTHS[0], 0, BOOTH_TABLE) };

export const BANDSTAND = { x0: ARCHES[0] - ARCH_HALF + 0.05, x1: DEN.x1 - 0.15, z0: DEN.z0, z1: DEN.z0 + 2.2, h: 0.42 };
export const STAGE     = { x: (BANDSTAND.x0 + BANDSTAND.x1) / 2, z: BANDSTAND.z1, r: 0.85, h: BANDSTAND.h };

export const BAND = {
    piano:   { x: BANDSTAND.x0 + 0.38, z: BANDSTAND.z0 + 0.9, face: Math.PI / 2 },
    drums:   { x: BANDSTAND.x0 + 2.3, z: BANDSTAND.z0 + 0.45, face: 0.15 },
    vibes:   { x: BANDSTAND.x0 + 3.25, z: BANDSTAND.z0 + 0.65, face: 0 },
    bass:    { x: BANDSTAND.x1 - 0.6, z: BANDSTAND.z0 + 0.8, face: -0.45 },
    trumpet: { x: STAGE.x - 1.35, z: BANDSTAND.z1 - 0.4, face: 0.3 },
    sax:     { x: STAGE.x + 1.35, z: BANDSTAND.z1 - 0.45, face: -0.3 },
} satisfies Record<string, Spot & { face: number }>;

export const DANCE           = { x: STAGE.x, z: STAGE.z, r: 2.05 };
export const DANCERS: Spot[] = [{ x: STAGE.x - 1.25, z: STAGE.z + 1.3 }, { x: STAGE.x + 1.3, z: STAGE.z + 1.25 }];

export const AUDIENCE = [
    ...[-0.95, -0.32, 0.3, 0.8].map(first2 => ({ a: first2, d: 3.0, seats: 2 })), ...[-0.62, -0.05, 0.5].map(first2 => ({ a: first2, d: 4.3, seats: 3 })),
].map(({ a, d, seats }) => ({ x: STAGE.x - 0.8 + Math.sin(a) * d, z: STAGE.z + Math.cos(a) * d, r: seats === 2 ? 0.28 : 0.34, h: 0.72, a, seats }));

export const AUDIENCE_CHAIRS = AUDIENCE.flatMap(time => (time.seats === 2 ? [-0.95, 0.95] : [-1.15, 0, 1.15]).map(distance =>
{
    const x = time.x + Math.sin(time.a + distance) * (time.r + 0.27);
    const z = time.z + Math.cos(time.a + distance) * (time.r + 0.27);

    return { x, z, face: Math.atan2(STAGE.x - x, STAGE.z - z) };
}));

export const LOUNGE = {
    z:    DEN.z1 - 3.8, x0:   DEN.x0 + 2.0,
    gaps: [[VIP.x1 - 2.85, VIP.x1 - 1.05], [DEN.x1 - 1.2, DEN.x1]] as [number, number][],
};

export const CHAT = { x: DEN.x0 + 3.0, z: DEN.z0 + 4.5, a: { x: DEN.x0 + 2.5, z: DEN.z0 + 4.5, face: Math.PI / 2 }, b: { x: DEN.x0 + 3.5, z: DEN.z0 + 4.6, face: -Math.PI / 2 } };

export const WAITER_ROUND: (Spot & { stop?: boolean })[] = [
    { x: DEN_BAR.x1 - 1.1, z: DEN_BAR.front + 1.25, stop: true }, { x: DEN.x0 + 4.5, z: LOUNGE.z - 0.6 }, { x: VIP.x1 - 1.95, z: LOUNGE.z },
    { x: VIP.x1 - 1.95, z: DEN.z1 - 2.4, stop: true }, { x: DEN.x0 + 4.45, z: DEN.z1 - 1.7, stop: true }, { x: VIP.x1 - 2.4, z: DEN.z1 - 3.0 },
    { x: VIP.x1 - 2.4, z: LOUNGE.z }, { x: DEN.x0 + 4.5, z: LOUNGE.z - 0.6 },
];

export const DEN_TABLES = {
    rail: { x: DEN.x0 + 3.6, z: LOUNGE.z + 0.6 },
} satisfies Record<string, Spot>;

export const COAT_SPOT = { x: DEN.x1 - 1.45, z: DEN.z1 - 0.55, face: Math.PI + 0.6 };
export const BARRELS   = { x: DEN.x1 - 0.6, z: DEN.z1 - 0.8 };

export const CLUB_DOOR = (() =>
{
    const distance = DOORS.find(time => time.b === 'den')!;

    return { x: (distance.x0 + distance.x1) / 2, z0: distance.z0, z1: distance.z1 };
})();
export const CLUB_WAY = { x0: DEN.x1, x1: LOO.x0, z0: CLUB_DOOR.z0, z1: CLUB_DOOR.z1 };

export const MAMA_COUNTER = { x0: -0.3, x1: 3.2, z0: 8.7, z1: 9.75, h: 1.0 };
export const MAMA         = { x: 0.9, z: 8.3 };
export const TILL         = { x: 1.75, z: (MAMA_COUNTER.z0 + MAMA_COUNTER.z1) / 2 };
export const RISE         = { x: 2.75, z: (MAMA_COUNTER.z0 + MAMA_COUNTER.z1) / 2 };

export const MAMA_CHIPS     = { x: RESTO.x0 + 0.5, z: RESTO.z0 + 1.2 };
export const STOOLS: Spot[] = [0.15, 0.85, 1.55, 2.25, 2.95].map(x => ({ x, z: MAMA_COUNTER.z1 + 0.42 }));

export const TABLES: Spot[] = [
    { x: -2.1, z: 10.6 },
    // (none in front of the doorway through to the cookware shop)
    ...[4.5, 8.0, 9.6].map(x => ({ x, z: WING.z0 + 1.0 })),
    ...[3.0, 5.0, 7.0, 9.0].map(x => ({ x, z: WING.z1 - 1.0 })),
];
export const TABLE_SEAT = 0.62;

export const STALLS     = { x: LOO.x0 + 1.35, a: { z0: LOO.z0 - 0.15, z1: CLUB_DOOR.z0 - 0.13 }, b: { z0: CLUB_DOOR.z0 - 0.1, z1: CLUB_DOOR.z1 + 0.35 } };
export const STALL_DOOR = { z0: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 - 0.4, z1: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 + 0.4 };

export const STALL = { x0: LOO.x0, x1: STALLS.x, z0: STALLS.b.z0, z1: STALLS.b.z1 };

export const BASINS: Spot[] = [{ x: -0.95, z: LOO.z0 + 0.25 }, { x: -0.15, z: LOO.z0 + 0.25 }];

export const SHOP3 = BENCH_PAD;
// Mr. Fugu at his desk, and where to stand for a word with him.
export const OFFICE_MIDDLE = { x: (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, z: -7.9 };
export const DESK_PAD      = pad(OFFICE_MIDDLE.x, OFFICE_MIDDLE.z + 2.35, 0.8);

export const OFFICE_DOOR = { x: (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, z: OFFICE_ROOM.z1 - 1.2 };

// ---------- where the crew stand when there's nothing to do ----------
export const HOME = {
    washer:    { x: PREP.x0 + 0.9, z: PREP.z0 + 2.3 }, salter:    { x: PREP.x0 + 0.9, z: PREP.z1 - 2.3 },
    picker:    { x: (GROW.x0 + GROW.x1) / 2 + 1.6, z: GROW.z1 - 0.9 }, cook:      COOK_AT, attendant: { x: COUNTER_PAD.x - 0.5, z: KITCHEN.z1 - 0.35 },
} as const;

export const MOTOR_AT = { x: COUNTER.x - 0.8, z: COUNTER.z - 0.1 };
// Where a hire goes when there's nothing to do.
export const homeOf = (role: keyof typeof HOME, slide: boolean) => (role === 'attendant' && slide ? MOTOR_AT : HOME[role]);

// ---------- getting about ----------
type Rect = typeof ARENA;

export function roomAt(point: Spot): CellarRoom
{
    let best: CellarRoom = 'arena';
    let bd               = Infinity;

    for (const [cellarRoom, radius] of Object.entries(ROOMS) as [CellarRoom, Rect][])
    {
        const dx = Math.max(radius.x0 - point.x, 0, point.x - radius.x1);
        const dz = Math.max(radius.z0 - point.z, 0, point.z - radius.z1);

        if (dx * dx + dz * dz < bd)
        {
            bd = dx * dx + dz * dz;
            best = cellarRoom;
        }
    }

    return best;
}

function mouth(time: (typeof DOORS)[number], room: CellarRoom): Spot
{
    const radius = ROOMS[room];
    const cl     = (value: number, first2: number, second: number) => Math.max(first2 + 0.5, Math.min(second - 0.5, value));

    return { x: cl((time.x0 + time.x1) / 2, radius.x0, radius.x1), z: cl((time.z0 + time.z1) / 2, radius.z0, radius.z1) };
}

// The hearth room's doorway into the soup square: the only way in or out of it, and no way into the rest of the arena.
const SQUARE_DOOR = DOORS.find(distance => distance.a === 'kitchen' && distance.b === 'arena')!;

function doorsBetween(from: CellarRoom, to: CellarRoom)
{
    const prev                     = new Map<CellarRoom, [CellarRoom, (typeof DOORS)[number]] | null>([[from, null]]);
    const cellarRoom: CellarRoom[] = [from];

    while (cellarRoom.length)
    {
        const cellarRoom2 = cellarRoom.shift()!;

        if (cellarRoom2 === to)
        {
            break;
        }

        for (const distance of DOORS)
        {
            if (distance === SQUARE_DOOR)
            {
                continue;
            }

            const chooseOther = () =>
            {
                if (distance.a === cellarRoom2)
                {
                    return distance.b;
                }

                if (distance.b === cellarRoom2)
                {
                    return distance.a;
                }

                return null;
            };

            const other = chooseOther();

            if (other && !prev.has(other))
            {
                prev.set(other, [cellarRoom2, distance]);
                cellarRoom.push(other);
            }
        }
    }

    const out: [CellarRoom, CellarRoom, (typeof DOORS)[number]][] = [];

    for (let row = to; prev.get(row); row = prev.get(row)![0])
    {
        out.unshift([prev.get(row)![0], row, prev.get(row)![1]]);
    }

    return out;
}

export function cellarWay(point: Spot, second: Spot): Spot[]
{
    const inA    = inSquare(point);
    const inB    = inSquare(second);
    const hearth = mouth(SQUARE_DOOR, 'kitchen');
    const square = mouth(SQUARE_DOOR, 'arena');

    if (inB && !inA)
    {
        return [...cellarWay(point, hearth), square, { x: second.x, z: second.z }];
    }

    if (inA && !inB)
    {
        return [square, hearth, ...cellarWay(hearth, second)];
    }

    const way: Spot[] = [];

    for (const [r0, r1, distance] of doorsBetween(roomAt(point), roomAt(second)))
    {
        way.push(mouth(distance, r0), mouth(distance, r1));
    }

    way.push({ x: second.x, z: second.z });

    return way;
}
