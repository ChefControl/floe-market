import { BufferGeometry, Float32BufferAttribute, Group, type Mesh, type MeshLambertMaterial, type Object3D } from 'three';
import { ROAD_HALF } from './ecs/marketPlan';
import { dice, seasonLayer } from './kit';
import { HOUSE_PATH_Z } from './layout';
import { copyOf, joined, partOf, pieceOf } from './models';
import { SNOWY } from './season';

export type Corner = [x: number, z: number, right: number, down: number];

// Four corners each, in turn: back left, front left, front right, back right.
export function flat(pieces: Corner[][], y: number)
{
    const at: number[]    = [];
    const uv: number[]    = [];
    const up: number[]    = [];
    const index: number[] = [];

    for (const piece of pieces)
    {
        const first = at.length / 3;
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);

        for (const [x, z, right, down] of piece)
        {
            at.push(x, y, z);
            uv.push(right, down);
            up.push(0, 1, 0);
        }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));

    return geometry.setIndex(index);
}

// The road's picture is four strips of road side by side. Each stretch of road gets one of them.
export const STRETCH = 10.4;
const STRIPS         = 4;
const CLEAN          = 0;
const FARTHEST       = 14;
const SURFACE_Y      = 0.005;
// The crossing hides the middle dash of a stretch, so it never cuts one in two.
const START = HOUSE_PATH_Z - STRETCH / 2;

// A place in the middle of the road.
export interface Along {
    x:      number;
    z:      number;
    right:  [x: number, z: number];
    // How far along the road it is: its z, while that runs straight.
    metres: number;
}

export const stretchAt = (metres: number) => Math.floor((metres - START) / STRETCH);
export const startOf   = (stretch: number) => START + stretch * STRETCH;

// Which strip lies on each stretch: never the same twice running, and the one without marks at the crossing.
export function stripsOf(x: number)
{
    const roll   = dice(0x57A1B + Math.round(x * 100));
    const strips = new Map([[0, CLEAN]]);

    for (const way of [-1, 1])
    {
        let last = CLEAN;

        for (let count = 1; count <= FARTHEST; count++)
        {
            last = (last + 1 + Math.floor(roll() * (STRIPS - 1))) % STRIPS;
            strips.set(way * count, last);
        }
    }

    return strips;
}

export const roadPaint = () => paintOf('road', 'road');

// The paint of a flat part, for ground the game lays by itself. Without the models that ground isn't drawn.
export function paintOf(name: string, part: string)
{
    const paint = (partOf(copyOf(name), part) as Mesh).material as MeshLambertMaterial;

    if (paint.map)
    {
        return paint;
    }

    const nothing = paint.clone();
    nothing.visible = false;

    return nothing;
}

// From the first place of each pair to the second, which has more metres and lies on the same stretch.
export function surface(pairs: [Along, Along][], strips: Map<number, number>)
{
    const pieces: Corner[][] = [];

    for (const [from, to] of pairs)
    {
        const stretch = stretchAt((from.metres + to.metres) / 2);
        const strip   = strips.get(stretch)!;

        const corner = ({ x, z, right, metres }: Along, across: number): Corner => [
            x + right[0] * across * ROAD_HALF, z + right[1] * across * ROAD_HALF,
            (strip + 0.5 + across / 2) / STRIPS, (metres - startOf(stretch)) / STRETCH,
        ];

        pieces.push([corner(from, -1), corner(to, -1), corner(to, 1), corner(from, 1)]);
    }

    return flat(pieces, SURFACE_Y);
}

const PIECE    = 2.6;
const EDGE     = 1.16;
const HEAP     = 0.2;
const EVEN     = 0.5;
const TOGETHER = 4;
// The snow's outline is the same from both sides, so a piece can also lie the other way round, this much further out.
const TURNED = 0.17;

interface Beside {
    side:   number;
    z:      number;
    turned: boolean;
    long:   number;
}

function beside(piece: Object3D, { side, z, turned, long }: Beside)
{
    piece.position.set(side * (EDGE + (turned ? TURNED : 0)), 0, z);
    piece.rotation.y = side * (turned ? -1 : 1) * Math.PI / 2;
    piece.scale.x = long;

    return piece;
}

const oneOf = (roll: () => number, name: string) => pieceOf('road', name + (roll() < EVEN ? 'A' : 'B'));

// Both sides of the road from the crossing (at `from`) out to its end, a mesh for every few pieces.
export function kerbs({ from, to, roll }: { from: number; to: number; roll: () => number })
{
    const way   = Math.sign(to - from);
    const count = Math.round(Math.abs(to - from) / PIECE);
    const whole = new Group();

    for (let first = 0; first < count; first += TOGETHER)
    {
        const stone = new Group();
        const snow  = new Group();

        for (let i = first; i < Math.min(count, first + TOGETHER); i++)
        {
            addPair({ stone, snow, i });
        }

        if (first === 0)
        {
            addHeaps(snow);
        }

        whole.add(...flatOnGround(stone));

        for (const mesh of flatOnGround(snow))
        {
            whole.add(seasonLayer(mesh, SNOWY));
        }
    }

    return whole;

    function addPair({ stone, snow, i }: { stone: Group; snow: Group; i: number })
    {
        const stoneStep = (to - from) / count;
        const snowStep  = (to - from - way * HEAP) / count;

        for (const side of [-1, 1])
        {
            stone.add(beside(oneOf(roll, 'kerb'), { side, z: from + (i + 0.5) * stoneStep, turned: false, long: Math.abs(stoneStep) / PIECE }));
            snow.add(beside(oneOf(roll, 'snow'), { side, z: from + way * HEAP + (i + 0.5) * snowStep, turned: roll() < EVEN, long: Math.abs(snowStep) / PIECE }));
        }
    }

    function addHeaps(snow: Group)
    {
        for (const side of [-1, 1])
        {
            snow.add(beside(pieceOf('road', 'snowEnd'), { side, z: from + way * HEAP, turned: side !== way, long: 1 }));
        }
    }
}

// As one mesh for each paint, too low to throw a shadow.
export function flatOnGround(group: Group)
{
    const meshes = [...joined(group).children] as Mesh[];

    for (const mesh of meshes)
    {
        mesh.castShadow = false;
    }

    return meshes;
}
