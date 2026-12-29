import { Group } from 'three';
import { CY } from '../cellar';
import { withoutShadow } from '../cellarWalls/pieces';
import { BASINS, STALL_DOOR, STALLS } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { type Spot, standing } from '../models/places';
import { LOO } from '../layout';
import { type Piece, piecesAt, QUARTER } from './pieces';

const FACE     = LOO.z0 - 0.17;
const BASIN_Z  = FACE + 0.18;
const MIRROR_Y = 1.38;

const TOILET: Piece = { name: 'restroomToilet', part: 'body' };
const FRONTS: Piece = { name: 'restroomStalls', part: 'body' };
const DOOR: Piece   = { name: 'restroomStalls', part: 'door' };

const TOILETS: Spot[] = [
    { x: LOO.x0 + 0.32, y: CY, z: (STALLS.a.z0 + STALLS.a.z1) / 2, turn: QUARTER },
    { x: LOO.x0 + 0.62, y: CY, z: STALLS.b.z1 - 0.25, turn: Math.PI },
];

const DOORWAY: Spot = { x: STALLS.x, y: CY, z: STALL_DOOR.z0 };

export const restroom = () => quietly(() => new Group().add(
    standing('restroomWall', [{ x: (LOO.x0 + LOO.x1) / 2, y: CY, z: FACE }]),
    withoutShadow(standing('restroomMirror', [{ x: (BASINS[0].x + BASINS[1].x) / 2, y: CY + MIRROR_Y, z: FACE }])),
    standing('restroomBasin', BASINS.map(({ x }) => ({ x, y: CY, z: BASIN_Z }))),
    piecesAt(TOILET, TOILETS),
    piecesAt(FRONTS, [{ x: -2.225, y: CY, z: 13.775 }]),
));

// Hung on its hinge.
export const stallDoor = () => piecesAt(DOOR, [{ x: 0, y: 0, z: 0 }]);

export const wholeTape = () => tape('whole');
export const tornTape  = () => tape('torn');

const tape = (part: string) => withoutShadow(piecesAt({ name: 'cautionTape', part }, [DOORWAY]));
