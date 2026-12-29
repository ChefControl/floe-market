export { cellarWay, roomAt } from './ecs/cellarPlan';
import { cellarBoxes as boxesBelow, type Machines } from './ecs/cellarBoxes';
import { K, quietly, shadowsOf } from './kit';
import { G, mat } from './render';
import './cellarFloor';

export { CY, RING, RING_TOP, RING_HALF, RING_R, LADDER, LADDER_PAD, LADDER_FOOT, KITCHEN_BINS, OFFICE, VAULT, LIFT_H, LIFT_LOOP, POT_TOP, WOOD, WOOD_DARK, cellar, parts } from './cellarFloor';
export { WALL } from './cellarWalls';
export { GROUND, ground } from './cellarGround';
import './cellarRock';
import './cellarStand';

export { PIT_STEPS, type Place, places } from './cellarStand';
import './cellarGate';
import './soupBar';

export { placeBuilt } from './cellarGate';
export { barFrame, drawBarFlap } from './soupBar';
import './chipPiles/cashier';

export { gongDisc, gongMaterial } from './gong/model';
export { potStew, potMesh, bowlTable } from './cellarHearth';
import './cellarMachines';
import './shopBench';
import './cellarShop';
import './clubDanceFloor';
import './clubBooths';
import './cellarClub';
import './cellarOffice';
import { simulation } from './simulation';

export { boss, tankFish, swimTank, DRUMS, showVenue, showDen, showGrowRoom, lights, CELLAR_SKY } from './cellarOffice';
export { showCellar, cellarLights, standIns, updLamps, buildCellar } from './cellarLighting';

const NO_MACHINES: Machines = { rice: 0, fish: 0, mush: 0 };

export const cellarBoxes = ({ machines = NO_MACHINES, player = false }: { machines?: Machines; player?: boolean } = {}) => boxesBelow(simulation, { machines, isPlayer: player });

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
