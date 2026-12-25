import { type BufferAttribute, Group, type Mesh } from 'three';
import { copyOf, type Finished, isMissing, joined, partOf, pieceOf, type Solid } from '../models';
import { placed, type Spot, still } from '../models/places';
import { apart, dice, quietly } from '../kit';
import { BOARDS, LEAN, type Row, ROWS } from './boardRows';

// The parts of a board that keep their shape, however long and wide it's laid.
const END   = 0.3;
const RIM   = 0.13;
const DEPTH = 0.26;

// A joint nearer than this to the floor's edge is left out, and shorter pieces than SHORT have boards of their own.
const LEAST = 0.7;
const SHORT = 2.4;

// How far the boards stick out over the floor's two ends, row by row. They never reach a floor laid against this one.
const OVER = [0.004, -0.028, 0.012, -0.016, 0.008, -0.036, -0.006];

// How much lighter the wood gets in the evening, whose low sun would leave it too dark.
const LIFT = 0.2;
const WOOD = apart(() => (pieceOf('deckPlanks', 'under') as Solid).material as Finished, dice(0xB0A2D));

export function lightenBoards(mood: number)
{
    WOOD.color.setScalar(1 + LIFT * mood);
}

export interface Post extends Spot { tall: number }

const NECK  = 0.32;
const SHAFT = 0.2;
const TWIST = 2.4;

export const pilings = (posts: Post[]) => quietly(() => still(posts.map(postAt)));

function postAt(spot: Post, i: number)
{
    const post = copyOf('dockPiling');
    partOf(post, 'shaft').scale.y = (spot.tall - NECK) / SHAFT;
    partOf(post, 'head').position.y = spot.tall - NECK;
    partOf(post, 'snow').position.y = spot.tall;

    return placed(post, { ...spot, turn: i * TWIST });
}

export function floorOf({ width, distance, top }: { width: number; distance: number; top: number })
{
    const floor = quietly(() => boardsFor({ width, distance }));
    floor.position.y = top;

    for (const mesh of floor.children)
    {
        mesh.castShadow = false;
    }

    return floor;
}

// The floor of the dock and the pier, its top at y 0: old boards on a dark bed, in rows that always lie the same way.
function boardsFor({ width, distance }: { width: number; distance: number })
{
    const floor = new Group();

    if (isMissing('deckPlanks'))
    {
        return floor;
    }

    const model = copyOf('deckPlanks');
    const bed   = partOf(model, 'under');
    bed.scale.set(width, 1, distance);
    bed.position.set(0, -DEPTH, 0);
    floor.add(bed);

    for (const strip of stripsOf(distance))
    {
        layStrip({ floor, model, strip, width });
    }

    return joined(floor);
}

// One row as it lies: between z0 and z1, with a line on each side that leans, except at the floor's own edges.
interface Strip { row: Row; count: number; z0: number; z1: number; leans: [before: number, after: number] }

interface Place { x0: number; x1: number; strip: Strip }

function stripsOf(distance: number)
{
    const rows   = rowsAcross(distance);
    const scale  = distance / wideOf(rows);
    const strips = [];
    let z        = -distance / 2;

    for (const [count, row] of rows.entries())
    {
        const z1                    = z + row.wide * scale;
        const leans: Strip['leans'] = [count ? LEAN : 0, count < rows.length - 1 ? LEAN : 0];
        strips.push({ row, count, z0: z, z1, leans });
        z = z1;
    }

    return strips;
}

// As many rows as come nearest to the floor's depth.
function rowsAcross(distance: number)
{
    const rows: Row[] = [];
    let wide          = 0;

    while (wide + ROWS[rows.length % ROWS.length].wide / 2 < distance)
    {
        const row = ROWS[rows.length % ROWS.length];
        rows.push(row);
        wide += row.wide;
    }

    return rows;
}

function wideOf(rows: Row[])
{
    let wide = 0;

    for (const row of rows)
    {
        wide += row.wide;
    }

    return wide;
}

function layStrip({ floor, model, strip, width }: { floor: Group; model: Group; strip: Strip; width: number })
{
    const joints = jointsOf(strip, width / 2);

    for (let i = 1; i < joints.length; i++)
    {
        const place = { x0: joints[i - 1], x1: joints[i], strip };
        const board = partOf(model, boardFor(place, i)).clone() as Mesh;
        layBoard(board, place);
        floor.add(board);
    }
}

function jointsOf({ row, count }: Strip, half: number)
{
    const joints = [-half - OVER[count % OVER.length]];

    for (let x = row.start - half, i = 0; x < half - LEAST; x += row.longs[i++ % row.longs.length])
    {
        if (x > LEAST - half)
        {
            joints.push(x);
        }
    }

    joints.push(half + OVER[(count + 3) % OVER.length]);

    return joints;
}

function boardFor({ x0, x1, strip: { row, count } }: Place, i: number)
{
    const wood   = BOARDS[row.wood];
    const boards = x1 - x0 < SHORT ? wood.short : wood.long;

    return `board${boards[(count * 3 + i * 2) % boards.length]}`;
}

function layBoard(board: Mesh, { x0, x1, strip }: Place)
{
    const geometry       = board.geometry.clone();
    const corners        = geometry.attributes.position as BufferAttribute;
    const { long, wide } = sizeOf(board);
    const { z0, z1 }     = strip;

    for (let i = 0; i < corners.count; i++)
    {
        const x = x0 + stretched(corners.getX(i), { from: long, to: x1 - x0, kept: END });
        const z = stretched(corners.getZ(i) + wide / 2, { from: wide, to: z1 - z0, kept: RIM });
        corners.setX(i, x);
        corners.setZ(i, z0 + z + leanAt(strip, x, z / (z1 - z0)));
    }

    board.geometry = geometry;
    board.position.set(0, 0, 0);
}

function sizeOf({ geometry }: Mesh)
{
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;

    return { long: max.x + min.x, wide: 2 * Math.max(max.z, -min.z) };
}

// Where a point `at` on something `from` long goes when that is made `to` long and only its middle gives way.
function stretched(at: number, { from, to, kept }: { from: number; to: number; kept: number })
{
    if (at < kept)
    {
        return at;
    }

    if (at > from - kept)
    {
        return at + to - from;
    }

    return kept + (at - kept) * (to - 2 * kept) / (from - 2 * kept);
}

function leanAt({ count, leans: [before, after] }: Strip, x: number, across: number)
{
    return before * bend(count, x) * (1 - across) + after * bend(count + 1, x) * across;
}

// How the line between two rows wanders, from -1 to 1.
const bend = (line: number, x: number) => Math.sin(x * 0.61 + line * 2.4) * 0.7 + Math.sin(x * 1.37 - line * 1.9) * 0.3;
