import type { Vector3 } from 'three';

const STEPS = 64;

interface Point { x: number; z: number; dx: number; dz: number }

type Way = readonly Vector3[];

const width    = [0, 0, 0, 0];
const distance = [0, 0, 0, 0];

// Sets `here` to where the way is, and which way it's heading, this far along: 0 to 1.
function placeOn(way: Way, here: Point, factor: number)
{
    weigh(factor);
    here.x = 0;
    here.z = 0;
    here.dx = 0;
    here.dz = 0;

    for (let i = 0; i < way.length; i++)
    {
        const { x, z } = way[i];
        here.x += width[i] * x;
        here.z += width[i] * z;
        here.dx += distance[i] * x;
        here.dz += distance[i] * z;
    }

    return here;
}

function weigh(factor: number)
{
    const rest = 1 - factor;
    width[0] = rest * rest * rest;
    width[1] = 3 * factor * rest * rest;
    width[2] = 3 * factor * factor * rest;
    width[3] = factor * factor * factor;
    distance[0] = -rest * rest;
    distance[1] = rest * rest - 2 * factor * rest;
    distance[2] = 2 * factor * rest - factor * factor;
    distance[3] = factor * factor;
}

// Gives back the same point each time, moved: it's asked every frame.
export function course(way: Way)
{
    const here = { x: 0, z: 0, dx: 0, dz: 0 };
    const len  = lengths(way, here);

    return (item: number) =>
    {
        const want = item * len[STEPS];
        let i      = 1;

        while (i < STEPS && len[i] < want)
        {
            i++;
        }

        return placeOn(way, here, (i - 1 + (want - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])) / STEPS);
    };
}

// How far it is from the start to each step.
function lengths(way: Way, here: Point)
{
    const len    = [0];
    let { x, z } = way[0];

    for (let i = 1; i <= STEPS; i++)
    {
        placeOn(way, here, i / STEPS);
        len.push(len[i - 1] + Math.hypot(here.x - x, here.z - z));
        ({ x, z } = here);
    }

    return len;
}
