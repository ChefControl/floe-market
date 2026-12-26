import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mix, shade } from './kit';
import { TERRACES } from './layout';

const ANGLE_POS_COUNT           = 5;
const FACTOR_POS_COUNT          = 5;
const POOL_WATER_RING_THRESHOLD = 0.52;
const POOL_DAMP_STEP_LIMIT      = 40;
const SMALL_ONES                = 0.45;
const IN_FRONT                  = 0.5;
const STRAY_ROCKS               = 7;

const MUD = 0x7A5A3A;

const sm = (factor: number) =>
{
    const color2 = Math.max(0, Math.min(1, factor));

    return color2 * color2 * (3 - 2 * color2);
};

const wob = (time: number, seed: number) => Math.sin(time * 0.83 + seed) * 0.5 + Math.sin(time * 2.17 + seed * 2.3) * 0.32 + Math.sin(time * 4.3 + seed * 0.7) * 0.18;

export interface Hill { x0: number; x1: number; z0: number; z1: number; y: number }

export const HILL: Hill = { x0: -37, x1: TERRACES[2].x0 - 0.05, z0: -6.0, z1: 12.0, y: 2.4 };

// How high the lawn is here: the hill's own height, and none beside it.
export function lawnHeight(x: number, z: number)
{
    return x < HILL.x1 ? hillHeight(HILL, x, z) : 0;
}

export function hillHeight(hill: Hill, x: number, z: number)
{
    const west  = sm((x - (hill.x0 - 1.9 + wob(z, 1.3) * 0.35)) / 2.3);
    const south = sm((hill.z1 + 0.95 + wob(x, 4.7) * 0.25 - z) / 1.7);
    const north = sm((z - (hill.z0 - 0.4 + wob(x, 9.1) * 0.12)) / 1.1);

    return hill.y * west * south * north;
}

export const shore = (first: number) => 1 + 0.09 * Math.sin(2 * first + 0.6) + 0.07 * Math.sin(3 * first + 2.1) + 0.035 * Math.sin(5 * first + 4.0);

export function poolWater({ rx, rz, deep, mid, rim, callback }: { rx: number; rz: number; deep: number; mid: number; rim: number; callback: () => number })
{
    const rings         = [0, 0.28, 0.52, 0.72, 0.88, 1];
    const seg           = 36;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const rgb           = (color2: number) => [(color2 >> 16 & 255) / 255, (color2 >> 8 & 255) / 255, (color2 & 255) / 255];
    rings.forEach((ring2, index) =>
    {
        for (let step = 0; step < seg; step++)
        {

            const angle  = (step + (index % 2) * 0.5 + (index && index < ANGLE_POS_COUNT ? (callback() - 0.5) * 0.7 : 0)) / seg * Math.PI * 2;
            const factor = (ring2 + (index && index < FACTOR_POS_COUNT ? (callback() - 0.5) * 0.11 : 0)) * shore(angle);
            pos.push(Math.cos(angle) * rx * factor, 0, Math.sin(angle) * rz * factor);
            col.push(...rgb(ring2 < POOL_WATER_RING_THRESHOLD ? mix(deep, mid, ring2 / 0.52) : mix(mid, rim, (ring2 - 0.52) / 0.48)));

            if (index)
            {
                const object = (index - 1) * seg;
                const count  = index * seg;
                const s1     = (step + 1) % seg;

                if (index === 1)
                {
                    idx.push(object, count + s1, count + step);
                }
                else
                {
                    idx.push(object + step, object + s1, count + step, object + s1, count + s1, count + step);
                }
            }
        }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(col, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    geometry.setIndex(idx);

    return geometry;
}

export function damp(ring: [x: number, z: number, angle: number][][], color: number)
{
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const count         = ring.length;
    const radius        = (color >> 16 & 255) / 255;
    const group         = (color >> 8 & 255) / 255;
    const second        = (color & 255) / 255;
    ring.forEach((pair, i) =>
    {
        for (const [x, z, first] of pair)
        {
            pos.push(x, 0, z);
            col.push(radius, group, second, first);
        }

        const object = i * 2;
        const point  = ((i + 1) % count) * 2;
        idx.push(object, point, object + 1, object + 1, point, point + 1);
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new Float32BufferAttribute(col, 4));
    geo.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    geo.setIndex(idx);

    return geo;
}

export function poolDamp(rx: number, rz: number)
{
    const ring: [number, number, number][][] = [];

    for (let step = 0; step < POOL_DAMP_STEP_LIMIT; step++)
    {
        const angle  = step / 40 * Math.PI * 2;
        const factor = shore(angle);
        const out    = 0.75 + 0.3 * wob(angle * 3, 2.2);
        ring.push([[Math.cos(angle) * rx * factor * 0.95, Math.sin(angle) * rz * factor * 0.95, 0.6], [Math.cos(angle) * (rx * factor + out), Math.sin(angle) * (rz * factor + out), 0]]);
    }

    return damp(ring, shade(MUD, 0.7));
}

export interface RockSpot { x: number; z: number; scale: number; turn: number }

interface Shore { rx: number; rz: number; luck: () => number; gap: { a: number; w: number } }

// Boulders of all sizes along the shore, but for `gap` radians either side of the angle where the pipe leaves it.
export const poolRocks = (pool: Shore) => [...rocksAlong(pool), ...straysAround(pool)];

function rocksAlong(pool: Shore)
{
    const { luck }          = pool;
    const spots: RockSpot[] = [];

    for (let angle = 0.12 + luck() * 0.2; angle < Math.PI * 2 - 0.1;)
    {
        // The big ones stand at the back (the north-west) and the south; round the rest they're middling and small.
        const back  = Math.max(0, Math.cos(angle - 3.9));
        const big   = luck() < 0.2 + back * 0.35;
        const scale = big ? 1.15 + luck() * 0.34 : 0.6 + luck() * 0.5;
        spots.push(...rockAt({ pool, angle, out: shore(angle) + (luck() - 0.4) * 0.07 + 0.11 * scale / pool.rx, scale, room: 0 }));

        if (luck() < SMALL_ONES)
        {
            const between = angle + 0.14;
            spots.push(...rockAt({ pool, angle: between, out: shore(between) + (luck() < IN_FRONT ? 0.2 : -0.02), scale: 0.33 + luck() * 0.22, room: 0 }));
        }

        angle += (0.2 + 0.2 * scale + luck() * 0.1) * 1.9 / pool.rx;
    }

    return spots;
}

function straysAround(pool: Shore)
{
    const { luck }          = pool;
    const spots: RockSpot[] = [];

    for (let i = 0; i < STRAY_ROCKS; i++)
    {
        const angle = luck() * Math.PI * 2;
        spots.push(...rockAt({ pool, angle, out: shore(angle) + 0.45 + luck() * 0.7, scale: 0.33 + luck() * 0.3, room: 0.15 }));
    }

    return spots;
}

// None where the pipe leaves the pool, or within `room` of that.
function rockAt({ pool: { rx, rz, luck, gap }, angle, out, scale, room }: { pool: Shore; angle: number; out: number; scale: number; room: number }): RockSpot[]
{
    const off  = Math.abs(Math.atan2(Math.sin(angle - gap.a), Math.cos(angle - gap.a)));
    const turn = luck() * 6.3;

    if (off <= gap.w + room)
    {
        return [];
    }

    return [{ x: Math.cos(angle) * rx * out, z: Math.sin(angle) * rz * out, scale, turn }];
}
