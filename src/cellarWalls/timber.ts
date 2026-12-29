import type { Object3D } from 'three';
import { ARENA } from '../layout';
import { TUNNELS } from '../ecs/cellarPlan';
import { still } from '../models/places';
import { CY } from '../cellarFloor';
import { inARow, type Line, type Piece, stretched, withoutShadow } from './pieces';

const BAY: Piece    = { name: 'timberWall', part: 'bay', width: 3 };
const SINGLE: Piece = { name: 'timberWall', part: 'single', width: 1 };
const OVER: Piece   = { name: 'timberWall', part: 'over', width: 1.3 };

const SHORTEST_BAY = 2;
const PAST_WALL    = 0.3;

export type Lengths = [from: number, to: number][];

// Piles in the stretches, and only their upper half over the openings.
export function pileWall({ line, stretches, openings }: { line: Line; stretches: Lengths; openings: Lengths })
{
    const pieces: Object3D[] = [];

    for (const [from, to] of stretches)
    {
        const piece = to - from < SHORTEST_BAY ? SINGLE : BAY;
        pieces.push(...inARow(piece, { ...line, from, to }));
    }

    for (const [from, to] of openings)
    {
        pieces.push(stretched(OVER, { ...line, from, to }));
    }

    return withoutShadow(still(pieces));
}

type Boards = 'planks' | 'panels';

const CLAD_WIDTH = 3;
const END_WIDTH  = 0.85;
const OVER_WIDTH = 1.7;

// Over the piles of the arena's two tall walls.
export function cladding(boards: Boards)
{
    const north = cladWall(boards, 'n');
    const west  = cladWall(boards, 'w');

    return withoutShadow(still([...north, ...west]));
}

function cladWall(boards: Boards, side: 'n' | 'w')
{
    const line       = side === 'n' ? { alongX: true, at: ARENA.z0 } : { alongX: false, at: ARENA.x0 };
    const [from, to] = side === 'n' ? [ARENA.x0 - PAST_WALL, ARENA.x1 + PAST_WALL] : [ARENA.z0 - PAST_WALL, ARENA.z1 + PAST_WALL];
    const tunnel     = TUNNELS.find(each => each.side === side)!.at;
    const before     = tunnel - OVER_WIDTH / 2;
    const after      = tunnel + OVER_WIDTH / 2;

    return [
        ...clad(boards, { ...line, from, to: before }),
        stretched({ name: 'arenaCladding', part: `${boards}Over`, width: OVER_WIDTH }, { ...line, from: before, to: after }),
        ...clad(boards, { ...line, from: after, to }),
    ];
}

function clad(boards: Boards, stretch: Line & { from: number; to: number })
{
    if (stretch.to - stretch.from < SHORTEST_BAY)
    {
        return [stretched({ name: 'arenaCladding', part: `${boards}End`, width: END_WIDTH }, stretch)];
    }

    return inARow({ name: 'arenaCladding', part: boards, width: CLAD_WIDTH }, stretch);
}

const BEAM_UNDERSIDE = 6.15;
const BEAM_STEP      = 2.2;

export function beamSpots()
{
    const spots = [];

    for (let x = ARENA.x0 + 1; x <= ARENA.x1; x += BEAM_STEP)
    {
        spots.push({ x, y: CY + BEAM_UNDERSIDE, z: ARENA.z0 });
    }

    return spots;
}
