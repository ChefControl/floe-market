// What's in a walker's way in the cellar right now, room by room.
import { CELLAR_BINS } from './bins';
import type { Cellar } from './cellar';
import {
    AUDIENCE, AUDIENCE_CHAIRS, BANDSTAND, BAR, BAR_STOOLS, BARRELS, BASINS, BENCH, BOOTHS, CASHIER, CHAT, CLUB_DOOR, COAT_SPOT, COUNTER, DANCERS, DEN_BAR, DEN_TABLES, DESKS, FLAP, GONG, GUARDS, HEARTH, inBooth,
    LEDGER, LOUNGE, machineAt, MAMA_COUNTER, MAX_MACHINES, STAGE, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES, TEPPO, WALL_BOOTHS, type Ing,
} from './cellarPlan';
import {
    BACK_STAND, CABINET, CRATES, CROCK, DAIS, DONABE, DRUMS, GUESTS, KOMO, LINE_RAMP, PLANT, POTS, RACK, RAIL_STOOLS, RING, SACKS, SHELF, SHOWCASE, STEAMERS, TANK, TANSU, VAULT, VIP_Z, WEST_STAND,
} from './cellarFurniture';
import { isInScene, isShut, isTapeUp, type ClubWay } from './clubWay';
import { DEN, KITCHEN, LOANS, LOO, RESTO, VIP } from './floorPlan';
import type { Spot } from './marketPlan';
import type { Obstacles } from './obstacles';

// A box's middle, and how far it reaches each way.
export type Block = [x: number, z: number, hx: number, hz: number];

export type Machines = Record<Ing, number>;

interface Below { cellar: Cellar; clubWay: ClubWay }

const ING: Ing[] = ['rice', 'fish', 'mush'];

// How full the venue is built: stands along two walls, then a tier behind them and the drums, then the cushions by the ring.
const STANDS   = 1;
const TIER     = 2;
const CUSHIONS = 3;

// How far open the bar's flap is before the player can walk through.
const OPEN_ENOUGH = 0.7;

export const isFlapOpen = ({ flap }: Cellar) => flap > OPEN_ENOUGH;

// Turned this much, a booth's longer along the wall it's on than out from it.
const SIDEWAYS = 0.5;

const block   = ({ x, z }: Spot, hx: number, hz = hx): Block => [x, z, hx, hz];
const between = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }, roomX = 0, roomZ = roomX): Block => [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + roomX, (z1 - z0) / 2 + roomZ];

const NEAR_BAR = 0.22;

const BAR_FRONT: Block = [(BAR.x0 + BAR.x1) / 2, BAR.z0 + BAR.d / 2, (BAR.x1 - BAR.x0) / 2 + NEAR_BAR, BAR.d / 2 + NEAR_BAR];
const BAR_SIDE: Block  = [BAR.x0 + BAR.d / 2, (BAR.z0 + FLAP.z0) / 2, BAR.d / 2 + NEAR_BAR, (FLAP.z0 - BAR.z0) / 2 + NEAR_BAR];
const THE_FLAP: Block  = [BAR.x0 + BAR.d / 2, (FLAP.z0 + FLAP.z1) / 2, BAR.d / 2 + NEAR_BAR, (FLAP.z1 - FLAP.z0) / 2];

const ALONG_THE_BAR: Block[] = [
    block(GONG, 1.15, 0.45), block(CASHIER, 0.65, 1.3), block(TEPPO, 0.5), block(KOMO, 0.5, 1.45),
];

// The line's ramp, hood to top.
const RAMP: Block = [LINE_RAMP.x, (LINE_RAMP.foot - 0.65 + BAR.z0) / 2, 0.38, (BAR.z0 - LINE_RAMP.foot + 0.65) / 2];

const KITCHENS: Block[] = [
    // the hearth and the counter behind it, and the bowl counter
    [HEARTH.x, (KITCHEN.z0 + HEARTH.z + HEARTH.d / 2 + 0.6) / 2, HEARTH.w / 2 + 0.3, (HEARTH.z + HEARTH.d / 2 + 0.6 - KITCHEN.z0) / 2 + 0.3],
    block(COUNTER, 0.75, 0.95),
    block(SACKS, 0.45, 0.6),
    ...CELLAR_BINS.map(bin => block(bin, 0.65)),
    // the cookware shop
    block(BENCH, BENCH.w / 2 + 0.1, BENCH.d / 2 + 0.1),
    block(TANSU, 0.7, 0.5), block(CRATES, 0.95, 0.45), block(DONABE, 0.85, 0.5), block(SHELF, 0.4, 0.95),
    block(SHOWCASE, 1.15, 0.45), block(STEAMERS, 0.75, 0.4), block(POTS, 0.85, 0.45), block(CROCK, 0.45),
];

const LAST_STOOL = STOOLS[STOOLS.length - 1];

const RESTAURANT: Block[] = [
    between({ ...MAMA_COUNTER, z0: RESTO.z0 }, 0.2),
    between({ x0: STOOLS[0].x, x1: LAST_STOOL.x, z0: STOOLS[0].z, z1: STOOLS[0].z }, 0.35),
    ...TABLES.map(table => block(table, TABLE_SEAT + 0.35, 0.6)),
    [RESTO.x0 + 0.42, RESTO.z0 + 0.3, 0.4, 0.3],
    ...BASINS.map(basin => block(basin, 0.4, 0.35)),
    // the stalls, with a doorway into the second
    between({ x0: LOO.x0, x1: STALLS.x, ...STALLS.a }, 0.15),
    between({ x0: STALLS.x, x1: STALLS.x, z0: STALLS.b.z0, z1: STALL_DOOR.z0 }, 0.15, 0.1),
    between({ x0: STALLS.x, x1: STALLS.x, z0: STALL_DOOR.z1, z1: STALLS.b.z1 }, 0.15, 0.1),
    between({ x0: LOO.x0, x1: STALLS.x, z0: STALLS.b.z1, z1: STALLS.b.z1 }, 0.15),
    [LOO.x0 + 0.62, STALLS.b.z1 - 0.23, 0.35, 0.25],
];

const THE_TAPE: Block = between({ x0: STALLS.x, x1: STALLS.x, ...STALL_DOOR }, 0.15, 0);

const OFFICE: Block[] = [
    between(DAIS, 0.3), block(VAULT, 0.9, 0.85), ...GUESTS.map(chair => block(chair, 0.5)),
    block(CABINET, 0.6, 0.7), block(TANK, 0.6, 1.05), block(PLANT, 0.55), block(RACK, 0.4),
];

// ---------- the club ----------
const { eddie: EDDIE, harry: HARRY, tommy: TOMMY } = DESKS;

const CLUB: Block[] = [
    between({ x0: BANDSTAND.x0, x1: BANDSTAND.x1, z0: DEN.z0, z1: BANDSTAND.z1 + 0.3 }, 0.15),
    ...WALL_BOOTHS.map(wallBooth),
    ...loungeRail(),
    ...eddies(), ...harrys(), ...tommys(),
    between({ x0: DEN_BAR.x0, x1: DEN_BAR.x1, z0: DEN.z0, z1: DEN_BAR.front }, 0.25, 0.2),
    ...BAR_STOOLS.concat(RAIL_STOOLS).map(stool => block(stool, 0.38)),
    ...Object.values(DEN_TABLES).map(table => block(table, 0.6)),
    block(COAT_SPOT, 0.3),
    ...AUDIENCE.map(table => block(table, table.r + 0.08)),
    ...AUDIENCE_CHAIRS.map(chair => block(chair, 0.22)),
    block(CHAT, 0.3), block(CHAT.a, 0.22), block(CHAT.b, 0.22),
    ...DANCERS.map(dancer => block(dancer, 0.5)),
    [STAGE.x, STAGE.z + STAGE.r / 2, STAGE.r + 0.15, STAGE.r / 2 + 0.15],
    block(BARRELS, 0.5, 0.85),
];

const CLUB_DOOR_SHUT: Block = [CLUB_DOOR.x, (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2, 0.2, (CLUB_DOOR.z1 - CLUB_DOOR.z0) / 2];

// All the way out to its benches' ends.
function wallBooth(booth: typeof WALL_BOOTHS[number]): Block
{
    return Math.abs(Math.sin(booth.into)) > SIDEWAYS ? block(inBooth(booth, 0, 0.5), 0.62, 1) : block(inBooth(booth, 0, 0.5), 1, 0.62);
}

function loungeRail()
{
    const rail: Block[] = [];
    const ends          = [LOUNGE.x0, ...LOUNGE.gaps.flat()];

    for (let i = 0; i + 1 < ends.length; i += 2)
    {
        rail.push([(ends[i] + ends[i + 1]) / 2, LOUNGE.z, (ends[i + 1] - ends[i]) / 2 + 0.05, 0.1]);
    }

    return rail;
}

function eddies(): Block[]
{
    const east = EDDIE.x + EDDIE.r + 0.2;

    return [
        [(VIP.x0 + east) / 2, EDDIE.z, (east - VIP.x0) / 2, 1.15],
        ...GUARDS.map(guard => block(guard, 0.32)),
        [EDDIE.x + 0.25, EDDIE.z + EDDIE.r + 0.55, 0.25, 0.25], [VIP.x1 - 0.35, VIP.z0 + 0.35, 0.3, 0.3], [VIP.x1 - 0.42, VIP.z1 - 0.42, 0.4, 0.4],
    ];
}

function harrys(): Block[]
{
    const { files, desk, hats, cooler, kelp } = LEDGER;
    const filesEnd                            = files.x + (files.n - 1) * 0.58 + 0.26;
    const deskEnd                             = desk.x + desk.w / 2;
    const deskTop                             = desk.z - desk.d / 2 - 0.2;

    return [
        block(HARRY, HARRY.w / 2 + 0.2, HARRY.d / 2 + 0.2),
        [LOANS.x0 + 0.5, HARRY.z, 0.55, HARRY.d / 2 + 0.1],
        [(LOANS.x0 + filesEnd) / 2, LOANS.z0 + 0.28, (filesEnd - LOANS.x0) / 2 + 0.2, 0.48],
        [(LOANS.x0 + deskEnd) / 2, (deskTop + LOANS.z1) / 2, (deskEnd - LOANS.x0) / 2 + 0.2, (LOANS.z1 - deskTop) / 2],
        block(hats, 0.32), block(cooler, 0.36), block(kelp, 0.4),
    ];
}

function tommys(): Block[]
{
    const him = Math.hypot(BOOTHS.tommy.x - TOMMY.x, BOOTHS.tommy.z - TOMMY.z);

    return [
        turned({ x0: -TOMMY.w / 2 - 0.2, x1: TOMMY.w / 2 + 0.2, z0: -him - 0.75, z1: TOMMY.d / 2 + 0.2 }),
        turned({ x0: -TOMMY.w / 2 - 0.7, x1: -TOMMY.w / 2 - 0.1, z0: -0.15, z1: 0.45 }),
    ];
}

// He sits at an angle: `x0` to `x1` is along his front from his table's middle, and `z0` to `z1` out from it.
function turned({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }): Block
{
    const cosine = Math.cos(BOOTHS.tommy.face);
    const sine   = Math.sin(BOOTHS.tommy.face);
    const along  = (x0 + x1) / 2;
    const out    = (z0 + z1) / 2;
    const hx     = Math.abs(cosine) * (x1 - x0) / 2 + Math.abs(sine) * (z1 - z0) / 2;
    const hz     = Math.abs(sine) * (x1 - x0) / 2 + Math.abs(cosine) * (z1 - z0) / 2;

    return [TOMMY.x + along * cosine + out * sine, TOMMY.z - along * sine + out * cosine, hx, hz];
}

// ---------- all of it, as it is now ----------

// The bar's flap is shut to everyone but the player, and to them till it's open.
export function cellarBoxes({ cellar, clubWay }: Below, { machines, isPlayer }: { machines: Machines; isPlayer: boolean }): Block[]
{
    const { fight, places: { found } } = cellar;
    const isOpen                       = isPlayer && isFlapOpen(cellar);

    return [
        block(RING, RING.half + RING.foot + 0.2),
        backStand(fight.tier), BAR_FRONT, BAR_SIDE, ...(isOpen ? [] : [THE_FLAP]), ...ALONG_THE_BAR, ...(fight.slide ? [RAMP] : []),
        ...KITCHENS, ...RESTAURANT, ...(isTapeUp({ cellar, clubWay }) ? [THE_TAPE] : []), ...OFFICE,
        ...(found.den ? CLUB : []), ...(found.den && isShut(clubWay) ? [CLUB_DOOR_SHUT] : []),
        ...machineBoxes(machines, found.grow), ...venueBoxes(fight.tier),
    ];
}

const standOut = (tier: number) => (tier >= TIER ? { out: 1.5, deep: 1.65 } : { out: 1.1, deep: 1.2 });

function backStand(tier: number): Block
{
    const { a0, a1, wall } = BACK_STAND;
    const { out, deep }    = standOut(tier);

    return [(a0 + a1) / 2, wall + out, (a1 - a0) / 2 + 0.2, deep];
}

function venueBoxes(tier: number)
{
    const { a0, a1, wall } = WEST_STAND;
    const { out, deep }    = standOut(tier);
    const boxes: Block[]   = [];

    if (tier >= STANDS)
    {
        boxes.push([wall + out, (a0 + a1) / 2, deep, (a1 - a0) / 2 + 0.2]);
    }

    if (tier >= CUSHIONS)
    {
        boxes.push([RING.x, VIP_Z + 0.05, 3.75, 0.5]);
    }

    if (tier >= TIER)
    {
        DRUMS.forEach(drum => boxes.push(block(drum, 0.6)));
    }

    return boxes;
}

function machineBoxes(machines: Machines, isGrown: boolean)
{
    const boxes: Block[] = [];

    for (const ing of ING)
    {
        const standing = ing === 'mush' && !isGrown ? 0 : Math.min(MAX_MACHINES, machines[ing]);

        for (let i = 0; i < standing; i++)
        {
            boxes.push(ing === 'mush' ? block(machineAt(ing, i), 1.25, 0.65) : block(machineAt(ing, i), 0.5));
        }
    }

    return boxes;
}

// ---------- every tick they're down there ----------

// Worked out again only when something's been built, opened or shut.
export function blockCellar(below: Below & { obstacles: Obstacles })
{
    const { cellar, obstacles } = below;
    const { fight }             = cellar;
    const key                   = standingNow(below);

    if (key === obstacles.cellarAs)
    {
        return;
    }

    const { rice, fish, mush } = fight.lines;
    obstacles.cellarAs = key;
    obstacles.cellar = cellarBoxes(below, { machines: { rice: rice.n, fish: fish.n, mush: mush.n }, isPlayer: true }).map(([x, z, hx, hz]) => ({ x, z, hx, hz }));
}

function standingNow({ cellar, clubWay }: Below)
{
    const { fight, places: { found } } = cellar;
    const { rice, fish, mush }         = fight.lines;

    return [fight.tier, fight.slide, rice.n, fish.n, mush.n, found.den, found.grow, isFlapOpen(cellar), isShut(clubWay), isTapeUp({ cellar, clubWay })].join();
}

// The bar's flap swings up as the player comes to it, and back down after them.
export const FLAP_REACH = { out: 1.6, in: 0.8, along: 0.8 };
const LIFTS             = 0.3;
const DROPS             = 0.45;

const isAtFlap = ({ x, z }: Spot) =>
    x > THE_FLAP[0] - BAR.d / 2 - FLAP_REACH.out && x < THE_FLAP[0] + BAR.d / 2 + FLAP_REACH.in && z > FLAP.z0 - FLAP_REACH.along && z < FLAP.z1 + 0.3;

export function swingFlap({ cellar, clubWay }: Below, dt: number)
{
    const { player, places, doing } = cellar;

    if (doing === 'resting')
    {
        return;
    }

    const isThere = !isInScene(clubWay) && places.level.down && isAtFlap(player);
    cellar.flap = isThere ? Math.min(1, cellar.flap + dt / LIFTS) : Math.max(0, cellar.flap - dt / DROPS);
}
