import { type Object3D, Vector3 } from 'three';
import { withoutShadow } from '../cellarWalls/pieces';
import type { Smudge } from '../contact';
import { STOOLS, TABLE_SEAT, TABLES } from '../ecs/cellarPlan';
import type { Spot as Place } from '../ecs/marketPlan';
import { RESTO, WING } from '../layout';
import { type Spot, standing } from '../models/places';
import { BAR_STOOL, TABLE, TABLE_LEG, TABLE_STOOL, TABLE_TOP } from './hall';
import { joinedPieces, onFloor, type Piece, pieceAt, piecesAt, QUARTER } from './pieces';

const DEGREE = Math.PI / 180;
const UP     = new Vector3(0, 1, 0);

// How far over it lies, and how high its foot's middle is then.
const FALLEN_STOOL = { lean: 85 * DEGREE, y: 0.14 };
const FALLEN_TOP   = { lean: 0.45, x: 0.1, y: 0.214 };
const FALLEN_LEG   = { lean: 102 * DEGREE, x: 0.42, y: 0.245, z: -0.44 };

const JUST_ABOVE = 0.002;

interface Turned extends Place { turn: number }
interface Fallen extends Turned { piece: Piece; length: number }

// Only by the walls the camera sees the inside of.
const HEAPS: Turned[] = [
    { x: RESTO.x0 + 0.3, z: 10.1, turn: QUARTER }, { x: RESTO.x0 + 0.3, z: 11.1, turn: QUARTER },
    { x: WING.x1 - 0.3, z: 13.0, turn: QUARTER }, { x: WING.x1 - 0.3, z: 14.9, turn: QUARTER },
];
const STACKS = [HEAPS[1], HEAPS[3]];
const BROOM  = { x: 10.3, z: 13.03 };

const GAPS: Place[]         = [{ x: -1.6, z: 10.95 }, { x: 5.6, z: 14.25 }, { x: 8.1, z: 13.95 }, { x: 3.7, z: 15.45 }];
const CRACKS: Turned[]      = [{ x: -1.9, z: 13.3, turn: 0.4 }, { x: -0.6, z: 14.6, turn: -0.7 }, { x: -1.4, z: 15.6, turn: 1.1 }];
const HOLES: Place[]        = [{ x: -1.15, z: 13.9 }, { x: -0.25, z: 15.3 }];
export const TAPED: Place[] = [TABLES[1], TABLES[4], TABLES[6]];
const WALL_PATCH: Place     = { x: -2.94, z: 9.3 };

const FALLEN: Fallen[] = [...TABLES.flatMap(stoolsFallenRound), ...[STOOLS[0], STOOLS[2], STOOLS[4]].map(fallenAtCounter)];

const lying   = ({ x, z, turn }: Turned): Spot => ({ ...onFloor({ x, z }), turn });
const flat    = ({ x, z, turn }: Turned): Spot => ({ ...onFloor({ x, z }, JUST_ABOVE), turn });
const repairs = (part: string): Piece => ({ name: 'floorRepairs', part });
const planks  = (part: string): Piece => ({ name: 'brokenPlanks', part });

function sideOf(i: number)
{
    return i % 2 ? 1 : -1;
}

function stoolsFallenRound({ x, z }: Place, i: number): Fallen[]
{
    return [-1, 1].map(side => ({
        piece: TABLE_STOOL, length: 0.475, x: x + side * TABLE_SEAT, z: z + (side === sideOf(i) ? 0.15 : -0.1), turn: i * 1.7 + side * 0.9,
    }));
}

function fallenAtCounter({ x, z }: Place, i: number): Fallen
{
    return { piece: BAR_STOOL, length: 0.645, x: x + 0.1, z, turn: QUARTER - 0.3 + i };
}

export const wreckage = () => [
    joinedPieces(() => [...TABLES.flatMap(brokenTable), ...FALLEN.map(fallenStool)]),
    piecesAt(planks('rubble'), HEAPS.map(lying)),
    withoutShadow(joinedPieces(holesInFloor)),
];

function brokenTable(table: Place, i: number)
{
    const side = sideOf(i);
    const top  = pieceAt(TABLE_TOP, onFloor({ x: table.x + FALLEN_TOP.x * side, z: table.z }, FALLEN_TOP.y));
    const leg  = pieceAt(TABLE_LEG, onFloor({ x: table.x + FALLEN_LEG.x * side, z: table.z + FALLEN_LEG.z }, FALLEN_LEG.y));
    top.rotation.z = FALLEN_TOP.lean * side;
    leg.rotation.x = FALLEN_LEG.lean;

    return [top, leg];
}

function fallenStool({ piece, length, x, z, turn }: Fallen)
{
    const stool = pieceAt(piece, onFloor({ x, z }, FALLEN_STOOL.y));
    stool.rotation.set(FALLEN_STOOL.lean, turn, 0, 'YXZ');
    stool.position.add(new Vector3(0, 0, -length / 2).applyAxisAngle(UP, turn));

    return stool;
}

const holesInFloor = (): Object3D[] => [
    ...GAPS.map(gap => pieceAt(repairs('gap'), onFloor(gap, JUST_ABOVE))),
    ...CRACKS.map(crack => pieceAt(repairs('crack'), flat(crack))),
    ...HOLES.map(hole => pieceAt(repairs('tileHole'), onFloor(hole, JUST_ABOVE))),
];

export const clearedUp = () => [piecesAt(planks('stack'), STACKS.map(lying)), standing('broomAndBucket', [onFloor(BROOM)])];

export const mendedParts = () => withoutShadow(joinedPieces(() => [
    ...GAPS.map(gap => pieceAt(repairs('patch'), onFloor(gap, JUST_ABOVE))),
    ...TAPED.map(table => pieceAt(repairs('tableTape'), onFloor(table, TABLE))),
    pieceAt(repairs('wallPatch'), { ...onFloor(WALL_PATCH), turn: QUARTER }),
]));

export const underWreckage = (): Smudge[] => [
    ...TABLES.map(({ x, z }, i) => ({ x: x + 0.12 * sideOf(i), z, rx: 0.55, rz: 0.48 })),
    ...FALLEN.map(({ x, z, turn, length }) => ({ x, z, rx: 0.18, rz: length * 0.65, ry: turn })),
    ...HEAPS.map(({ x, z, turn }) => ({ x, z, rx: 0.65, rz: 0.4, ry: turn })),
];

export const underStacks = (): Smudge[] => [
    ...STACKS.map(({ x, z, turn }) => ({ x, z, rx: 0.55, rz: 0.2, ry: turn })),
    { x: BROOM.x - 0.02, z: BROOM.z + 0.2, rx: 0.22 },
];
