import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundPaint } from './groundPaint';
import { isHigh, onQuality } from './graphics';
import { apart, dice, letGo } from './kit';
import { amount, onBlend, PAL, SNOWY } from './season';
import { type Bank, type Heap, LIE } from './snowPlaces';

const FOOT   = -0.018;
const STEP   = 0.4;
const ACROSS = 6;
const ROUND  = 14;

// A low ring of snow round the foot of something.
export interface Collar { x: number; z: number; reach: number; tall: number; y?: number }

// How far over the top of a drift lies, from its middle.
const CREST = 0.25;

const smooth = (value: number) => value * value * (3 - 2 * value);
const near01 = (value: number) => Math.max(0, Math.min(1, value));

// `placeAt` takes how far along it is, and how far across, both 0 to 1.
interface Sheet { long: number; wide: number; placeAt: (along: number, across: number) => [x: number, y: number, z: number] }

function sheet({ long, wide, placeAt }: Sheet)
{
    const at: number[]    = [];
    const index: number[] = [];

    for (let i = 0; i <= long; i++)
    {
        for (let j = 0; j <= wide; j++)
        {
            at.push(...placeAt(i / long, j / wide));
        }
    }

    for (let i = 0; i < long; i++)
    {
        for (let j = 0; j < wide; j++)
        {
            const first  = i * (wide + 1) + j;
            const second = first + wide + 1;
            index.push(first, first + 1, second, second, first + 1, second + 1);
        }
    }

    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(at, 3));
    shape.setIndex(facingUp(at, index));
    shape.computeVertexNormals();
    shape.setAttribute('uv', new Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2));

    return shape;
}

// The other way round when a triangle in the middle looks down.
function facingUp(at: number[], index: number[])
{
    const middle                 = Math.floor(index.length / 6) * 3;
    const [first, second, third] = index.slice(middle);

    const side = (to: number) => [at[to * 3] - at[first * 3], at[to * 3 + 2] - at[first * 3 + 2]];

    const [ax, az] = side(second);
    const [bx, bz] = side(third);

    return az * bx - ax * bz > 0 ? index : index.reverse();
}

export function bankShape({ from: [x0, z0], to: [x1, z1], out, deep, tall, ridge = false }: Bank)
{
    const length = Math.hypot(x1 - x0, z1 - z0);
    const rightX = -(z1 - z0) / length * out;
    const rightZ = (x1 - x0) / length * out;

    return sheet({
        long:    Math.ceil(length / STEP),
        wide:    ACROSS,
        placeAt: (along, across) =>
        {
            const metres = along * length;
            const sway   = 0.5 + 0.28 * Math.sin(metres * 1.1 + x0) + 0.22 * Math.sin(metres * 2.7 + z0 * 3);
            const ends   = smooth(near01(Math.min(metres, length - metres) / 0.9));
            const reach  = across * deep * (0.55 + 0.45 * sway) * (0.4 + 0.6 * ends);
            const rise   = ridge ? Math.sin(Math.PI * Math.pow(across, 0.7)) ** 1.5 : (1 - across) ** 1.7;

            return [x0 + (x1 - x0) * along + rightX * reach, FOOT + tall * rise * ends * (0.5 + 0.5 * sway), z0 + (z1 - z0) * along + rightZ * reach];
        },
    });
}

export function heapShape({ x, z, long, wide, tall }: Heap)
{
    return sheet({
        long:    14,
        wide:    10,
        placeAt: (along, across) =>
        {
            const right  = along * 2 - 1;
            const down   = across * 2 - 1;
            const width  = 0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - right * right));
            const curl   = (1 - right * right) * 0.35;
            const crest  = down < CREST ? smooth((down + 1) / (1 + CREST)) : smooth((1 - down) / (1 - CREST));
            const localX = right * long / 2;
            const localZ = (down * width - curl) * wide / 2;

            return [x + localX * Math.cos(LIE) + localZ * Math.sin(LIE), FOOT + tall * crest * (1 - right * right) ** 1.6, z - localX * Math.sin(LIE) + localZ * Math.cos(LIE)];
        },
    });
}

export function collarShape({ x, z, reach, tall, y = 0 }: Collar)
{
    return sheet({
        long:    ROUND,
        wide:    3,
        placeAt: (along, across) =>
        {
            const angle = along * Math.PI * 2;
            const sway  = 1 + 0.12 * Math.sin(angle * 2 + x) + 0.08 * Math.sin(angle * 3 + z);
            const out   = reach * sway * (0.25 + 0.75 * across);

            return [x + Math.cos(angle) * out, y + FOOT + tall * (1 - across) ** 1.7, z + Math.sin(angle) * out];
        },
    });
}

const paint = apart(() => groundPaint(PAL.ground), dice(0xBA4C));

// One mesh of them all, which sinks into the ground as the snow melts. Low goes without.
export function snowOf(shapes: BufferGeometry[])
{
    const mesh = new Mesh(mergeGeometries(shapes), paint);
    mesh.receiveShadow = true;
    mesh.userData.baked = true;
    letGo(mesh);

    const melt = () =>
    {
        const snow = amount(SNOWY);
        mesh.scale.y = Math.max(0.001, snow);
        mesh.visible = isHigh() && snow > 0;
    };

    melt();
    onBlend(melt);
    onQuality(melt);

    return mesh;
}
