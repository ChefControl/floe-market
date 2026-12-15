import type { Vector3 } from 'three';

const STEPS = 64;

function curve(vector: Vector3[], factor: number)
{
    const j         = 1 - factor;
    const  width    = [j * j * j, 3 * factor * j * j, 3 * factor * factor * j, factor * factor * factor];
    const  distance = [-j * j, j * j - 2 * factor * j, 2 * factor * j - factor * factor, factor * factor];
    let x           = 0;
    let  z          = 0;
    let  dx         = 0;
    let  dz         = 0;
    vector.forEach((point, i) =>
    {
        x += width[i] * point.x;
        z += width[i] * point.z;
        dx += distance[i] * point.x;
        dz += distance[i] * point.z;
    });

    return { x, z, dx, dz };
}

export function course(vector: Vector3[])
{
    const len    = [0];
    let { x, z } = vector[0];

    for (let i = 1; i <= STEPS; i++)
    {
        const count = curve(vector, i / STEPS);
        len.push(len[i - 1] + Math.hypot(count.x - x, count.z - z));
        ({ x, z } = count);
    }

    return (item: number) =>
    {
        const want = item * len[STEPS];
        let i      = 1;

        while (i < STEPS && len[i] < want)
        {
            i++;
        }

        return curve(vector, (i - 1 + (want - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])) / STEPS);
    };
}
