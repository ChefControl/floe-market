export { cellarWay, roomAt } from './cellarPlan';
import { AUDIENCE, AUDIENCE_CHAIRS, BAR, CHAT, DANCERS, inBooth, LOUNGE, WALL_BOOTHS, BARRELS, BENCH, BANDSTAND, BOOTHS, CASHIER, COAT_SPOT, GUARDS, CLUB_DOOR, DEN_BAR, DEN_TABLES, DESKS, LEDGER, STAGE, COUNTER, GONG, HEARTH, machineAt, MAX_MACHINES, TEPPO, BASINS, MAMA_COUNTER, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES } from './cellarPlan';
import { K, quietly, shadowsOf } from './kit';
import { DEN, found, keepOnFloor, KITCHEN, LOANS, LOO, pushOutOfBox, RESTO, VIP, walkable } from './layout';
import { G, mat } from './render';
import type { XZ } from './util';
import { CABINET, DAIS, GUESTS, KITCHEN_BINS, PLANT, RACK, RING, RING_FOOT, RING_HALF, SACKS, TANK, VAULT, WIDE_THRESHOLD, parts } from './cellarFloor';

export { CY, RING, RING_TOP, RING_HALF, RING_R, LADDER, LADDER_PAD, LADDER_FOOT, KITCHEN_BINS, OFFICE, VAULT, LIFT_H, LIFT_LOOP, POT_TOP, WOOD, WOOD_DARK, cellar, parts } from './cellarFloor';
export { WALL } from './cellarWalls';
export { GROUND, ground } from './cellarGround';
import './cellarRock';
import { BACK, VIP_Z, WEST } from './cellarStand';

export { PIT_STEPS, type Place, places } from './cellarStand';
import { BAR_BOXES, FLAP_BOX, KOMO, flapOpen, lineRamp } from './cellarGate';

export { placeBuilt, barFrame, FLAP_REACH, updBarFlap, flapOpen, flapK, lineRamp } from './cellarGate';
export { gongDisc, gongMaterial, potStew, potMesh, bowlTable } from './cellarHearth';
import { CRATES, CROCK, DONABE, POTS, SHELF, SHOWCASE, STEAMERS, TANSU } from './cellarMachines';
import './shopBench';
import './cellarShop';
import { DEN_STOOLS } from './clubDanceFloor';
import './clubBooths';
import './cellarClub';
import { DRUMS, southDoor, stallTape } from './cellarOffice';

export { boss, tankFish, swimTank, DRUMS, showVenue, southDoor, stallTape, showDen, showGrowRoom, lights, CELLAR_SKY } from './cellarOffice';
export { showCellar, cellarLights, standIns, updLamps, buildCellar } from './cellarLighting';

export function cellarBoxes({ machines = { rice: 0, fish: 0, mush: 0 }, player = false }: { machines?: Record<'rice' | 'fish' | 'mush', number>; player?: boolean } = {})
{
    const visible2                                                  = parts.tier.visible;
    const boxes: [cx: number, cz: number, hx: number, hz: number][] = [
        [RING.x, RING.z, RING_HALF + RING_FOOT + 0.2, RING_HALF + RING_FOOT + 0.2],
        [(BACK.a0 + BACK.a1) / 2, BACK.wall + (visible2 ? 1.5 : 1.1), (BACK.a1 - BACK.a0) / 2 + 0.2, visible2 ? 1.65 : 1.2],
        ...BAR_BOXES,
        // (the flap's shut to everyone but the player, and to them till it's open)
        ...(player && flapOpen() ? [] : [FLAP_BOX]),
        [GONG.x, GONG.z, 1.15, 0.45],
        [CASHIER.x, CASHIER.z, 0.65, 1.3],
        [TEPPO.x, TEPPO.z, 0.5, 0.5],
        [KOMO.x, KOMO.z, 0.5, 1.45],
        // (the bowl line's ramp, hood to top, once it's laid)
        ...(lineRamp.up ? [[lineRamp.at.x, (lineRamp.at.foot - 0.65 + BAR.z0) / 2, 0.38, (BAR.z0 - lineRamp.at.foot + 0.65) / 2] as [number, number, number, number]] : []),
        // the hearth room: the hearth and the counter behind it, and the bowl counter
        [HEARTH.x, (KITCHEN.z0 + HEARTH.z + HEARTH.d / 2 + 0.6) / 2, HEARTH.w / 2 + 0.3, (HEARTH.z + HEARTH.d / 2 + 0.6 - KITCHEN.z0) / 2 + 0.3],
        [COUNTER.x, COUNTER.z, 0.75, 0.95],
        // the prep hall: the sacks (what comes down the dumbwaiters is all behind the east wall)
        [SACKS.x, SACKS.z, 0.45, 0.6],
        ...KITCHEN_BINS.map((vector): [number, number, number, number] => [vector.x, vector.z, 0.65, 0.65]),

        [BENCH.x, BENCH.z, BENCH.w / 2 + 0.1, BENCH.d / 2 + 0.1],
        [TANSU.x, TANSU.z, 0.7, 0.5],
        [CRATES.x, CRATES.z, 0.95, 0.45],
        [DONABE.x, DONABE.z, 0.85, 0.5],
        [SHELF.x, SHELF.z, 0.4, 0.95],
        [SHOWCASE.x, SHOWCASE.z, 1.15, 0.45],
        [STEAMERS.x, STEAMERS.z, 0.75, 0.4],
        [POTS.x, POTS.z, 0.85, 0.45],
        [CROCK.x, CROCK.z, 0.45, 0.45],

        [(MAMA_COUNTER.x0 + MAMA_COUNTER.x1) / 2, (RESTO.z0 + MAMA_COUNTER.z1) / 2, (MAMA_COUNTER.x1 - MAMA_COUNTER.x0) / 2 + 0.2, (MAMA_COUNTER.z1 - RESTO.z0) / 2 + 0.2],
        [(STOOLS[0].x + STOOLS[STOOLS.length - 1].x) / 2, STOOLS[0].z, (STOOLS[STOOLS.length - 1].x - STOOLS[0].x) / 2 + 0.35, 0.35],
        ...TABLES.map((point): [number, number, number, number] => [point.x, point.z, TABLE_SEAT + 0.35, 0.6]),
        [RESTO.x0 + 0.42, RESTO.z0 + 0.3, 0.4, 0.3],
        ...BASINS.map((point): [number, number, number, number] => [point.x, point.z, 0.4, 0.35]),
        [(LOO.x0 + STALLS.x) / 2, (STALLS.a.z0 + STALLS.a.z1) / 2, (STALLS.x - LOO.x0) / 2 + 0.15, (STALLS.a.z1 - STALLS.a.z0) / 2 + 0.15],
        [STALLS.x, (STALLS.b.z0 + STALL_DOOR.z0) / 2, 0.15, (STALL_DOOR.z0 - STALLS.b.z0) / 2 + 0.1],
        [STALLS.x, (STALL_DOOR.z1 + STALLS.b.z1) / 2, 0.15, (STALLS.b.z1 - STALL_DOOR.z1) / 2 + 0.1],
        [(LOO.x0 + STALLS.x) / 2, STALLS.b.z1, (STALLS.x - LOO.x0) / 2 + 0.15, 0.15],
        [LOO.x0 + 0.62, STALLS.b.z1 - 0.23, 0.35, 0.25],
        ...(!stallTape.up ? [] : [[STALLS.x, (STALL_DOOR.z0 + STALL_DOOR.z1) / 2, 0.15, (STALL_DOOR.z1 - STALL_DOOR.z0) / 2] as [number, number, number, number]]),
        // the office: the dais and the desk, the safe, the visitors' chairs, the cabinet, the fish tank, the plant and the rack
        [(DAIS.x0 + DAIS.x1) / 2, (DAIS.z0 + DAIS.z1) / 2, (DAIS.x1 - DAIS.x0) / 2 + 0.3, (DAIS.z1 - DAIS.z0) / 2 + 0.3],
        [VAULT.x, VAULT.z, 0.9, 0.85],
        ...GUESTS.map((group): [number, number, number, number] => [group.x, group.z, 0.5, 0.5]),
        [CABINET.x, CABINET.z, 0.6, 0.7],
        [TANK.x, TANK.z, 0.6, 1.05],
        [PLANT.x, PLANT.z, 0.55, 0.55],
        [RACK.x, RACK.z, 0.4, 0.4],
    ];

    if (found.den)
    {
        const eddie2 = DESKS.eddie;
        const harry2 = DESKS.harry;
        const tommy2 = DESKS.tommy;

        const along = ({ x, hx, z0, z1 }: { x: number; hx: number; z0: number; z1: number }): [number, number, number, number] => [x, (z0 + z1) / 2, hx, (z1 - z0) / 2];
        const BS    = BANDSTAND;
        boxes.push([(BS.x0 + BS.x1) / 2, (DEN.z0 + BS.z1 + 0.3) / 2, (BS.x1 - BS.x0) / 2 + 0.15, (BS.z1 + 0.3 - DEN.z0) / 2 + 0.15]);

        // (the booths round the walls, each all the way out to its benches' ends; the lounge's rail, a run at a time)
        for (const second of WALL_BOOTHS)
        {
            const color2 = inBooth(second, 0, 0.5);
            const wide   = Math.abs(Math.sin(second.into)) > WIDE_THRESHOLD;
            boxes.push([color2.x, color2.z, wide ? 0.62 : 1.0, wide ? 1.0 : 0.62]);
        }

        const ends = [LOUNGE.x0, ...LOUNGE.gaps.flat()];

        const addBoxes = () =>
        {
            for (let index2 = 0; index2 + 1 < ends.length; index2 += 2)
            {
                boxes.push([(ends[index2] + ends[index2 + 1]) / 2, LOUNGE.z, (ends[index2 + 1] - ends[index2]) / 2 + 0.05, 0.1]);
            }

            boxes.push([(VIP.x0 + eddie2.x + eddie2.r + 0.2) / 2, eddie2.z, (eddie2.x + eddie2.r + 0.2 - VIP.x0) / 2, 1.15]);

            for (const group of GUARDS)
            {
                boxes.push([group.x, group.z, 0.32, 0.32]);
            }

            boxes.push([eddie2.x + 0.25, eddie2.z + eddie2.r + 0.55, 0.25, 0.25], [VIP.x1 - 0.35, VIP.z0 + 0.35, 0.3, 0.3], [VIP.x1 - 0.42, VIP.z1 - 0.42, 0.4, 0.4]);

            const addPieces = () =>
            {
                const pieces = LEDGER;
                const fx1    = pieces.files.x + (pieces.files.n - 1) * 0.58 + 0.26;
                boxes.push([harry2.x, harry2.z, harry2.w / 2 + 0.2, harry2.d / 2 + 0.2], along({ x: LOANS.x0 + 0.5, hx: 0.55, z0: harry2.z - harry2.d / 2 - 0.1, z1: harry2.z + harry2.d / 2 + 0.1 }));
                boxes.push([(LOANS.x0 + fx1) / 2, LOANS.z0 + 0.28, (fx1 - LOANS.x0) / 2 + 0.2, 0.48]);
                boxes.push(along({ x: (LOANS.x0 + pieces.desk.x + pieces.desk.w / 2) / 2, hx: (pieces.desk.x + pieces.desk.w / 2 - LOANS.x0) / 2 + 0.2, z0: pieces.desk.z - pieces.desk.d / 2 - 0.2, z1: LOANS.z1 }));
                boxes.push([pieces.hats.x, pieces.hats.z, 0.32, 0.32], [pieces.cooler.x, pieces.cooler.z, 0.36, 0.36], [pieces.kelp.x, pieces.kelp.z, 0.4, 0.4]);

                // (Tommy's, turned as he sits: a box from his table's middle `x0` to `x1` along his front and `z0` to `z1` out from it)
                const turned = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }): [number, number, number, number] =>
                {
                    const face2  = BOOTHS.tommy.face;
                    const cosine = Math.cos(face2);
                    const sn     = Math.sin(face2);
                    const mx     = (x0 + x1) / 2;
                    const mz     = (z0 + z1) / 2;
                    const hx     = Math.abs(cosine) * (x1 - x0) / 2 + Math.abs(sn) * (z1 - z0) / 2;
                    const hz     = Math.abs(sn) * (x1 - x0) / 2 + Math.abs(cosine) * (z1 - z0) / 2;

                    return [tommy2.x + mx * cosine + mz * sn, tommy2.z - mx * sn + mz * cosine, hx, hz];
                };

                const him = Math.hypot(BOOTHS.tommy.x - tommy2.x, BOOTHS.tommy.z - tommy2.z);
                boxes.push(turned({ x0: -tommy2.w / 2 - 0.2, x1: tommy2.w / 2 + 0.2, z0: -him - 0.75, z1: tommy2.d / 2 + 0.2 }), turned({ x0: -tommy2.w / 2 - 0.7, x1: -tommy2.w / 2 - 0.1, z0: -0.15, z1: 0.45 }));
                const end2 = DEN_BAR;
                boxes.push([(end2.x0 + end2.x1) / 2, (DEN.z0 + end2.front) / 2, (end2.x1 - end2.x0) / 2 + 0.25, (end2.front - DEN.z0) / 2 + 0.2]);

                for (const point of DEN_STOOLS)
                {
                    boxes.push([point.x, point.z, 0.38, 0.38]);
                }

                for (const time of Object.values(DEN_TABLES))
                {
                    boxes.push([time.x, time.z, 0.6, 0.6]);
                }

                boxes.push([COAT_SPOT.x, COAT_SPOT.z, 0.3, 0.3]);

                for (const time2 of AUDIENCE)
                {
                    boxes.push([time2.x, time2.z, time2.r + 0.08, time2.r + 0.08]);
                }

                for (const color3 of AUDIENCE_CHAIRS)
                {
                    boxes.push([color3.x, color3.z, 0.22, 0.22]);
                }
            };

            addPieces();

            boxes.push([CHAT.x, CHAT.z, 0.3, 0.3], [CHAT.a.x, CHAT.a.z, 0.22, 0.22], [CHAT.b.x, CHAT.b.z, 0.22, 0.22]);

            for (const point2 of DANCERS)
            {
                boxes.push([point2.x, point2.z, 0.5, 0.5]);
            }

            boxes.push([STAGE.x, STAGE.z + STAGE.r / 2, STAGE.r + 0.15, STAGE.r / 2 + 0.15], [BARRELS.x, BARRELS.z, 0.5, 0.85]);

            if (southDoor.shut)
            {
                boxes.push(along({ x: CLUB_DOOR.x, hx: 0.2, z0: CLUB_DOOR.z0, z1: CLUB_DOOR.z1 }));
            }
        };

        addBoxes();
    }

    addMush();

    return boxes;

    function addMush()
    {
        for (const factor of ['rice', 'fish', 'mush'] as const)
        {
            if (factor === 'mush' && !found.grow)
            {
                continue;
            }

            for (let i = 0; i < Math.min(MAX_MACHINES, machines[factor]); i++)
            {
                const point3 = machineAt(factor, i);
                boxes.push(factor === 'mush' ? [point3.x, point3.z, 1.25, 0.65] : [point3.x, point3.z, 0.5, 0.5]);
            }
        }

        if (parts.bleachers.visible)
        {
            boxes.push([WEST.wall + (visible2 ? 1.5 : 1.1), (WEST.a0 + WEST.a1) / 2, visible2 ? 1.65 : 1.2, (WEST.a1 - WEST.a0) / 2 + 0.2]);
        }

        if (parts.vip.visible)
        {
            boxes.push([RING.x, VIP_Z + 0.05, 3.75, 0.5]);
        }

        if (parts.drums.visible)
        {
            for (const vector of DRUMS)
            {
                boxes.push([vector.x, vector.z, 0.6, 0.6]);
            }
        }
    }
}

export function collideCellar(point: XZ, machines?: Record<'rice' | 'fish' | 'mush', number>)
{
    const boxes   = cellarBoxes({ machines, player: true });
    const floors  = walkable();
    const inside  = ({ x, z, coordinates: [cx, cz, hx, hz], entry = 1e-6 }: { x: number; z: number; coordinates: (typeof boxes)[number]; entry?: number }) => Math.abs(x - cx) < hx - entry && Math.abs(z - cz) < hz - entry;
    const blocked = (x: number, z: number) => boxes.some(boxe => inside({ x, z, coordinates: boxe }));

    if (!blocked(point.x, point.z))
    {
        return;
    }

    const hits = boxes.filter(boxe => inside({ x: point.x, z: point.z, coordinates: boxe, entry: 0 }));
    let bx     = 0;
    let bz     = 0;
    let bd     = Infinity;

    // Takes (x, z) if it's nearer than the best so far, clear of every box and on the floor.
    const tryAt = (x: number, z: number) =>
    {
        const distance2 = (x - point.x) ** 2 + (z - point.z) ** 2;

        if (distance2 >= bd || blocked(x, z))
        {
            return;
        }

        const other = { x, z };
        keepOnFloor(other, floors);

        if (other.x === x && other.z === z)
        {
            bd = distance2;
            bx = x;
            bz = z;
        }
    };

    applyTryAt();

    if (bd < Infinity)
    {
        point.x = bx;
        point.z = bz;

        return;
    }

    for (const [cx, cz, hx, hz] of boxes)
    {
        pushOutOfBox({ point, cx, cz, hx, hz });
    }

    function applyTryAt()
    {
        for (const [cx, cz, hx, hz] of hits)
        {
            tryAt(cx - hx, point.z);
            tryAt(cx + hx, point.z);
            tryAt(point.x, cz - hz);
            tryAt(point.x, cz + hz);
        }

        for (const hit2 of hits)
        {
            for (const second of hits)
            {
                for (let step = -1; step <= 1; step += 2)
                {
                    for (let time = -1; time <= 1; time += 2)
                    {
                        tryAt(hit2[0] + step * hit2[2], second[1] + time * second[3]);
                    }
                }
            }
        }
    }
}

const BUILT_WITH  = { luck: 15536, scenery: 364 };
const ITS_COLOURS = [
    0x2A201A, 0x4A3A30, 0x5B3424, 0x4E4A46, 0x8A5A3B, 0x3A1418, 0x3E2418, 0x4E2E1E, 0x2A1810, 0xC9A23A, 0xF4F1EA,
    0x1B1A1E, 0xB8862E, 0x3A3530, 0x5E574E, 0x2E2E33, 0x8A8F96, 0x9AA4AC, 0x1B2430, 0x2A1A12, 0x15181D, 0x9C6644,
    0x8E2B2B, 0x2B3A67, 0xF2C14E, 0xC0392B, 0xD9C3A0, 0xC9A97A, 0x1E1612, 0x6E4C30, 0x7A5638, 0x7E9446, 0x5E6E30,
    0x8FA552, 0x1A1614, 0x8A6A1E, 0xE0BE5A, 0x3A2A20, 0x6B4130, 0xE8B04A, 0x9A5B3E, 0x5E3B2C, 0x7E4A33, 0x3E2A20,
    0x1E1410, 0xE6CFA0, 0xE59A6B, 0xC9CDD2, 0x8FC46A, 0x2A1E17, 0xB98B5A, 0xA67A4C, 0xC9A86A, 0xA88850, 0xCDB56C,
    0x3A2A1E, 0xD9B98A, 0xD9C47E, 0xD8EBF0, 0xF4F4EE, 0x3F7A3A, 0x4E8C45, 0xA8894E, 0xB89A5C, 0x23302A, 0xF2EEE6,
    0x3A1C12, 0x5A2E1C, 0x4A2416, 0x6E3A24, 0x1E1E22, 0xA87B50, 0x8C6440, 0xC9B271, 0xE6DCC8, 0x4B5257, 0x3E5A66,
    0x7A5236, 0x4A2A1C, 0x5A2618, 0x6E3220, 0x5E9C5A, 0x7A1E1E, 0xEFE3C4, 0x6B1E22, 0x2A2A2E, 0x2E3238, 0x3A3F46,
    0xE8E4D8, 0x1E2024, 0xA8322D, 0x5B4636, 0xC9B98E, 0xEBD38E, 0x8E4A2E, 0x3E7A3E, 0xC9AE62, 0x1F3A5F, 0xC49A5A,
    0x7A3B2E, 0xF2E6CC,
];

for (const color2 of ITS_COLOURS)
{
    mat(color2);
}

shadowsOf(K.ball, K.dome, G.cyl);

for (let i = 0; i < BUILT_WITH.luck; i++)
{
    Math.random();
}

quietly(() =>
{
    for (let i = 0; i < BUILT_WITH.scenery; i++)
    {
        Math.random();
    }
});
