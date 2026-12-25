import { ROAD1_X } from '../ecs/marketPlan';
import { type Bank, BY_FENCE, BY_HOUSE, BY_ROAD, type Heap, HEAPS, LIE } from '../ground/snowPlaces';

// How wide, high and deep the bush is, in metres.
export const BUSH = { width: 2, height: 0.95, depth: 1.8 };

const SMALLEST = 0.6;
const BIGGEST  = 1.2;
// No side is stretched more than a sixth further than another.
const STRETCH = 0.075;

const STEP    = 0.5;
const STEPS   = 16;
const ASIDE   = 8;
const CORNERS = 8;

type Point = [x: number, z: number];

export interface Bush { x: number; z: number; scale: [width: number, height: number, depth: number] }
export type Clear = (x: number, z: number) => boolean;

// Takes three rolls from 0 to 1.
export function bushSize([size, tall, long]: [number, number, number]): Bush['scale']
{
    const whole = SMALLEST + (BIGGEST - SMALLEST) * size;

    return [whole, whole * stretch(tall), whole * stretch(long)];
}

const stretch = (roll: number) => 1 - STRETCH + 2 * STRETCH * roll;

// How far it reaches from its middle, whichever way it's turned.
export const bushReach = ([width, , depth]: Bush['scale']) => Math.max(width * BUSH.width, depth * BUSH.depth) / 2;

// The nearest place where all of it is clear of `isClear`'s bounds and of the drifts, or null.
export function clearSpot({ x, z, reach, isClear }: { x: number; z: number; reach: number; isClear: Clear }): Point | null
{
    const fits = (at: Point) => isClearAround(at, reach, isClear) && !isInDrift(at, reach);

    if (fits([x, z]))
    {
        return [x, z];
    }

    for (let step = 1; step <= STEPS; step++)
    {
        const spot = pointsAround([x, z], step * STEP, ASIDE).find(fits);

        if (spot)
        {
            return spot;
        }
    }

    return null;
}

const isClearAround = (at: Point, reach: number, isClear: Clear) => pointsAround(at, reach, CORNERS).every(([x, z]) => isClear(x, z));

function pointsAround([x, z]: Point, reach: number, count: number): Point[]
{
    return Array.from({ length: count }, (_, i) =>
    {
        const angle = i / count * Math.PI * 2;

        return [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach];
    });
}

// A drift as a line, and how far its snow lies to either side.
interface Drift { from: Point; to: Point; reach: number }

const DRIFTS: Drift[] = [...BY_FENCE.map(bankDrift), ...BY_HOUSE.map(bankDrift), ...BY_ROAD.map(roadDrift), ...HEAPS.map(heapDrift)];

function bankDrift({ from, to, deep }: Bank): Drift
{
    return { from, to, reach: deep };
}

function roadDrift({ from, to, deep }: Bank): Drift
{
    return { from: [from[0] + ROAD1_X, from[1]], to: [to[0] + ROAD1_X, to[1]], reach: deep };
}

function heapDrift({ x, z, long, wide }: Heap): Drift
{
    const half   = (long - wide) / 2;
    const alongX = Math.cos(LIE) * half;
    const alongZ = -Math.sin(LIE) * half;

    return { from: [x - alongX, z - alongZ], to: [x + alongX, z + alongZ], reach: wide / 2 };
}

export const isInDrift = (at: Point, reach: number) => DRIFTS.some(drift => distanceTo(at, drift) < drift.reach + reach);

function distanceTo([x, z]: Point, { from, to }: Drift)
{
    const alongX = to[0] - from[0];
    const alongZ = to[1] - from[1];
    const along  = ((x - from[0]) * alongX + (z - from[1]) * alongZ) / (alongX * alongX + alongZ * alongZ);
    const near   = Math.max(0, Math.min(1, along));

    return Math.hypot(x - from[0] - alongX * near, z - from[1] - alongZ * near);
}
