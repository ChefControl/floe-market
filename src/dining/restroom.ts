import { Group, MeshLambertMaterial } from 'three';
import { CY } from '../cellar';
import { BASINS, STALL_DOOR, STALLS } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { castNone, type Spot, standing } from '../models/places';
import { LOO } from '../layout';
import { pieceOf } from '../models';
import { written } from '../models/words';
import { canvasTex, FONT } from '../render';
import { type Piece, piecesAt, QUARTER } from './pieces';

const FACE     = LOO.z0 - 0.17;
const BASIN_Z  = FACE + 0.18;
const MIRROR_Y = 1.38;
const PAPER    = { across: 154, down: 57 };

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
    castNone(standing('restroomMirror', [{ x: (BASINS[0].x + BASINS[1].x) / 2, y: CY + MIRROR_Y, z: FACE }])),
    standing('restroomBasin', BASINS.map(({ x }) => ({ x, y: CY, z: BASIN_Z }))),
    piecesAt(TOILET, TOILETS),
    piecesAt(FRONTS, [{ x: -2.225, y: CY, z: 13.775 }]),
));

// Hung on its hinge.
export const stallDoor = () => quietly(() => new Group().add(piecesAt(DOOR, [{ x: 0, y: 0, z: 0 }]), written(pieceOf('restroomStalls', 'doorSign'), outOfOrder())));

const outOfOrder = () => new MeshLambertMaterial({
    transparent: true,
    emissive:    0x404040,
    map:         canvasTex(PAPER.across, PAPER.down, (context, width, height) =>
    {
        context.fillStyle = '#B0202E';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height * 0.48)}px ${FONT}`;
        context.fillText('OUT OF ORDER', width / 2, height / 2 + 2);
    }).tex,
});

export const wholeTape = () => tape('whole');
export const tornTape  = () => tape('torn');

const tape = (part: string) => castNone(piecesAt({ name: 'cautionTape', part }, [DOORWAY]));
