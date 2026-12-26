import { Group } from 'three';
import { high } from '../kit';
import { meshesOf, pieceOf } from '../models';
import { foamRing, SEA_Y } from '../sea';
import { boulder, type BoulderSpot } from './boulders';
import { meadow } from './meadow';

const FOAM_Y    = SEA_Y + 0.05;
const FOAM_WIDE = 0.5;

// Half in the water, along the edge of the cape.
const IN_THE_SEA: BoulderSpot[] = [
    { x: -38.4, y: -0.12, z: -8.1, scale: 1.1, turn: 0.4 },
    { x: -36.9, y: -0.14, z: -9.5, scale: 1.5, turn: 2.1 },
    { x: -35.6, y: -0.14, z: -9.6, scale: 0.9, turn: 4.0 },
    { x: -34.1, y: -0.12, z: -8.2, scale: 1.2, turn: 5.2 },
    { x: -32.6, y: -0.14, z: -8.7, scale: 1.35, turn: 1.2 },
    { x: -31.4, y: -0.14, z: -8.4, scale: 0.8, turn: 3.3 },
    { x: -29.7, y: -0.12, z: -7.5, scale: 1.15, turn: 0.9 },
    { x: -27.8, y: -0.12, z: -6.9, scale: 1.3, turn: 2.7 },
];
const ON_THE_CAPE: BoulderSpot[] = [
    { x: -37.3, y: 0.5, z: -8.3, scale: 0.7, turn: 1.0 },
    { x: -33.0, y: 0.4, z: -7.5, scale: 0.85, turn: 3.8 },
];
// Along the top of the bank by the yacht, where it would show as a straight line.
const ON_THE_BANK: BoulderSpot[] = [
    { x: -30.0, y: 2.24, z: -4.9, scale: 1.05, turn: 2.2 },
    { x: -29.1, y: 2.2, z: -5.05, scale: 0.6, turn: 0.3 },
    { x: -27.1, y: 2.2, z: -4.95, scale: 1.45, turn: 4.6 },
    { x: -26.1, y: 2.2, z: -4.8, scale: 0.8, turn: 1.7 },
    { x: -27.9, y: 2.24, z: -4.6, scale: 0.5, turn: 5.4 },
];

export const shoreRocks = () => [...IN_THE_SEA, ...ON_THE_CAPE, ...ON_THE_BANK].map(boulder);

// The land behind the hill, running out into the sea.
export function cape()
{
    const [ground] = meshesOf(pieceOf('springCape', 'body'));
    ground.material = meadow(ground);
    ground.castShadow = false;

    return ground;
}

// Foam round the ones in the water. Low has a flat sea without it.
export function addFoam(world: Group)
{
    high(world, () => new Group().add(...IN_THE_SEA.map(foamRound)));
}

function foamRound({ x, z, scale }: BoulderSpot)
{
    const ring = foamRing(scale * FOAM_WIDE);
    ring.position.set(x, FOAM_Y, z);

    return ring;
}
