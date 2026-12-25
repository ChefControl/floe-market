import { type BufferAttribute, type BufferGeometry, Group, Mesh } from 'three';
import { copyOf, joined, partOf } from './dockModels';
import { placed, type Spot, still } from './dockPlaces';
import { quietly } from './kit';

const LONG    = 4;
const ROW     = 14.5 / 32;
const PATTERN = 8;
const DEPTH   = 0.26;
const SLIVER  = 0.05;
const END     = 0.2;

interface Cut { from: number; to: number; long: number }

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

// The dock's floor, its top at y 0: rows of long boards laid in a pattern that repeats every eight.
function boardsFor({ width, distance }: { width: number; distance: number })
{
    const model = copyOf('deckPlanks');
    const floor = new Group();
    const rows  = Math.round(distance / ROW);
    const bed   = partOf(model, 'under');
    bed.scale.set(width / LONG, 1, distance / (PATTERN * ROW));
    bed.position.y = -DEPTH;
    floor.add(bed);

    for (let row = 0; row < rows; row++)
    {
        const board = partOf(model, `board${row % PATTERN}`) as Mesh;
        const laid  = rowOf({ board, width, joint: jointOf(row) });
        laid.position.z = distance * ((row + 0.5) / rows - 0.5);
        laid.scale.z = distance / rows / ROW;
        floor.add(laid);
    }

    return joined(floor);
}

// Where the first joint of a row falls, the same as in the picture the old floor used.
const jointOf = (row: number) => (row % PATTERN * 97 + 40) % 256 / 256 * LONG;

function rowOf({ board, width, joint }: { board: Mesh; width: number; joint: number })
{
    const row  = new Group();
    const half = width / 2;

    for (let x = joint - half - LONG; x < half - SLIVER; x += LONG)
    {
        const from = Math.max(x, -half) - x;
        const to   = Math.min(x + LONG, half) - x;

        if (to - from < SLIVER)
        {
            continue;
        }

        const piece = new Mesh(shortened(board.geometry, from, to), board.material);
        piece.position.x = x;
        row.add(piece);
    }

    return row;
}

// Slides a board's two ends inward, and their places on the picture along the grain, so nothing is squeezed.
function shortened(geometry: BufferGeometry, from: number, to: number)
{
    const copy = geometry.clone();
    copy.computeBoundingBox();
    const { min, max } = copy.boundingBox!;
    const cut          = { from, to, long: max.x + min.x };

    for (const island of islandsOf(copy))
    {
        slideEnds(copy, island, cut);
    }

    return copy;
}

function islandsOf({ index, attributes }: BufferGeometry)
{
    const root    = Array.from({ length: attributes.position.count }, (_, i) => i);
    const corners = index!;

    for (let i = 0; i < corners.count; i += 3)
    {
        root[rootOf(root, corners.getX(i))] = rootOf(root, corners.getX(i + 1));
        root[rootOf(root, corners.getX(i + 1))] = rootOf(root, corners.getX(i + 2));
    }

    const islands = new Map<number, number[]>();

    for (let i = 0; i < root.length; i++)
    {
        const key  = rootOf(root, i);
        const list = islands.get(key) ?? [];
        list.push(i);
        islands.set(key, list);
    }

    return islands.values();
}

function rootOf(root: number[], start: number)
{
    let i = start;

    while (root[i] !== i)
    {
        i = root[i];
    }

    return i;
}

function slideEnds({ attributes }: BufferGeometry, island: number[], { from, to, long }: Cut)
{
    const position = attributes.position as BufferAttribute;
    const picture  = attributes.uv as BufferAttribute;
    const grain    = grainOf({ position, picture, island, long });

    for (const i of island)
    {
        const slide = position.getX(i) < long / 2 ? from : to - long;
        position.setX(i, position.getX(i) + slide);
        picture.setXY(i, picture.getX(i) + slide * grain.across, picture.getY(i) + slide * grain.up);
    }
}

// How far the picture moves for each metre along the board.
function grainOf({ position, picture, island, long }: { position: BufferAttribute; picture: BufferAttribute; island: number[]; long: number })
{
    const [left, right] = straightestPair(position, island, long);
    const run           = position.getX(right) - position.getX(left);

    if (run < 1)
    {
        return { across: 0, up: 0 };
    }

    return { across: (picture.getX(right) - picture.getX(left)) / run, up: (picture.getY(right) - picture.getY(left)) / run };
}

function straightestPair(position: BufferAttribute, island: number[], long: number)
{
    let pair = [island[0], island[0]];
    let best = Infinity;

    for (const left of island)
    {
        for (const right of island)
        {
            if (position.getX(left) >= END || position.getX(right) <= long - END)
            {
                continue;
            }

            const apart = Math.hypot(position.getY(left) - position.getY(right), position.getZ(left) - position.getZ(right));

            if (apart < best)
            {
                best = apart;
                pair = [left, right];
            }
        }
    }

    return pair;
}
