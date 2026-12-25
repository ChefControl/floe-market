import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import { apart, dice } from '../kit';
import { backdrop, ACROSS, DASH, ends, evenly, facets, footR, FROM, HILL_DEPTH, JOIN, MID, onHills, pave, rad, ringAt, ringDir, ROUND, TO, waves } from '../landscape';
import { copyIn, copyOf, joined, partOf } from '../models';
import { followSeasons } from '../models/paint';
import { paintOf } from '../ground/roadPieces';
import { hillLight } from '../season';

// The mountain's own height, and the metres of hillside in its picture.
const TALL     = 20;
const HILLSIDE = 16;
const HALF     = 0.5;

const near = {
    count:  20,
    wide:   1,
    deep:   1,
    // (it stands back from the hills by the width of the valley the road runs in)
    out:    (angle: number) => footR(angle) + HILL_DEPTH + 4.8 + 20,
    height: (angle: number) => 18 + waves(angle, [[6, 6, 0.9], [3.5, 13, 3.3], [2.5, 27, 1.7], [1.5, 43, 0.3]]),
};

const far = {
    count:  17,
    wide:   1.5,
    deep:   1.25,
    out:    (angle: number) => 127 + waves(angle, [[5, 3, 0.4]]),
    height: (angle: number) => 30 + waves(angle, [[8, 4, 2.6], [5, 9, 0.2], [3, 21, 4.0], [2, 37, 1.1]]),
};

export function addMountains()
{
    apart(() => backdrop.peaks.add(
        ...range(near, () => copyOf('hills')),
        ...range(far, () => copyIn('hills', 'far')),
        roadBehind(),
    ), dice(0x9EA45));
}

// A row of mountains round the land side, each a little different, down to nothing at both ends.
function range({ count, wide, deep, out, height }: typeof near, copy: () => Group)
{
    const roll = dice(0x9EA46 + count);
    const row  = new Group();

    for (let i = 0; i < count; i++)
    {
        const angle    = FROM + (TO - FROM) * (i + 0.5) / count;
        const mountain = partOf(copy(), 'mountain');
        const turned   = roll() < HALF ? Math.PI : 0;
        const tall     = ends(angle) * height(angle) / TALL * (0.8 + roll() * 0.3);
        mountain.position.set(MID.x + Math.cos(rad(angle)) * out(angle), 0, MID.z + Math.sin(rad(angle)) * out(angle));
        mountain.rotation.y = turned - rad(angle) - Math.PI / 2;
        mountain.scale.set(wide * Math.max(1, tall) * (1 + roll() * 0.3), tall, deep);
        row.add(mountain);
    }

    return joined(row).children;
}

// From where the roads' north ends join it round to where their south ends do.
function roadBehind()
{
    const pos: number[]            = [];
    const col: number[]            = [];
    const ring: [number, number][] = [];

    for (let angle = -JOIN; angle < JOIN; angle += 0.5)
    {
        ring.push(ringAt(angle));
    }

    ring.push(ringAt(JOIN));
    pave({ pos, col, line: evenly(ring, DASH), startDir: ringDir(-JOIN), endDir: ringDir(JOIN) });

    return new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true }));
}

export function addHills()
{
    const at: number[]   = [];
    const over: number[] = [];
    const tone: number[] = [];

    for (let i = 0; i <= ROUND; i++)
    {
        for (let j = 0; j <= ACROSS; j++)
        {
            const [x, y, z] = onHills(...cornerAt(i, j));
            const shade     = isEdge(j) ? 1 : 0.86 + 0.07 * (1 + Math.sin(i * 0.9 + j * 2.3));
            at.push(x, y, z);
            over.push(x / HILLSIDE, z / HILLSIDE);
            tone.push(shade, shade, shade);
        }
    }

    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(at, 3));
    shape.setAttribute('uv', new Float32BufferAttribute(over, 2));
    shape.setAttribute('color', new Float32BufferAttribute(tone, 3));
    shape.setIndex(hillSquares());
    shape.computeVertexNormals();
    meetGround(shape);
    backdrop.hills.add(new Mesh(shape, hillPaint()));
}

const isEdge = (j: number) => j === 0 || j === ACROSS;

// Pushed about a little off the grid, but for the foot and the far side.
function cornerAt(i: number, j: number): [angle: number, out: number]
{
    const inner = isEdge(j) ? 0 : 1;

    return [FROM + (TO - FROM) * i / ROUND + inner * 0.55 * Math.sin(j * 1.9 + i * 0.83), j / ACROSS + inner * 0.03 * Math.sin(i * 1.3 + j)];
}

function hillSquares()
{
    const index: number[] = [];

    for (let i = 0; i < ROUND; i++)
    {
        for (let j = 0; j < ACROSS; j++)
        {
            const first  = i * (ACROSS + 1) + j;
            const second = first + ACROSS + 1;
            index.push(...(i + j) % 2 ? [first, second, first + 1, first + 1, second, second + 1] : [first, second, second + 1, first, second + 1, first + 1]);
        }
    }

    return index;
}

// The foot takes the light as the flat ground does, so no line shows where they meet.
function meetGround({ attributes: { normal } }: BufferGeometry)
{
    for (let i = 0; i <= ROUND; i++)
    {
        normal.setXYZ(i * (ACROSS + 1), 0, 1, 0);
        normal.setXYZ(i * (ACROSS + 1) + ACROSS, 0, 1, 0);
    }
}

function hillPaint()
{
    const paint = paintOf('hills', 'hillside').clone();
    paint.vertexColors = true;
    paint.color = hillLight;

    return followSeasons(paint, 'hillside');
}
