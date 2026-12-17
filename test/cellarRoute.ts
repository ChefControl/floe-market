// The way somebody walks round what stands in a room of the cellar: the corners they turn at, then where they're going.
interface position2 { x: number; z: number }

export function cellarRoute({ boxes, first, second, walls }: { boxes: [number, number, number, number][]; first: position2; second: position2; walls?: { x0: number; x1: number; z0: number; z1: number } }): position2[]
{
    const PAD    = 0.12;
    const out    = boxes.map(([cx, cz, hx, hz]) => [cx - hx - PAD, cx + hx + PAD, cz - hz - PAD, cz + hz + PAD]);
    const inside = (other: position2) => out.some(([x0, x1, z0, z1]) => other.x > x0 + 0.01 && other.x < x1 - 0.01 && other.z > z0 + 0.01 && other.z < z1 - 0.01);

    const blocked = (point: position2, other: position2) => out.some(([x0, x1, z0, z1]) =>
    {
        let t0   = 0.001;
        let t1   = 0.999;
        const dx = other.x - point.x;
        const dz = other.z - point.z;

        for (const [pp, qq] of [[-dx, point.x - x0], [dx, x1 - point.x], [-dz, point.z - z0], [dz, z1 - point.z]])
        {
            if (pp === 0)
            {
                if (qq <= 0)
                {
                    return false;
                }

                continue;
            }

            const radius = qq / pp;

            if (pp < 0)
            {
                if (radius > t1)
                {
                    return false;
                }

                if (radius > t0)
                {
                    t0 = radius;
                }
            }
            else
            {
                if (radius < t0)
                {
                    return false;
                }

                if (radius < t1)
                {
                    t1 = radius;
                }
            }
        }

        return t0 < t1;
    });

    if (!blocked(first, second))
    {
        return [second];
    }

    const inRoom = (other: position2) => !walls || (other.x >= walls.x0 && other.x <= walls.x1 && other.z >= walls.z0 && other.z <= walls.z1);

    const collectFilter4 = () =>
    {
        const result = [];

        for (const other of out.flatMap(([x0, x1, z0, z1]) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }]))
        {
            if (!inside(other) && inRoom(other))
            {
                result.push(other);
            }
        }

        return result;
    };

    const nodes: position2[] = [first, second, ...collectFilter4()];
    const dist               = nodes.map(() => Infinity);
    const prev               = nodes.map(() => -1);
    const done               = nodes.map(() => false);
    dist[0] = 0;

    for (;;)
    {
        let progress = -1;

        for (let i = 0; i < nodes.length; i++)
        {
            if (!done[i] && (progress < 0 || dist[i] < dist[progress]))
            {
                progress = i;
            }
        }

        if (progress < 0 || dist[progress] === Infinity || progress === 1)
        {
            break;
        }

        done[progress] = true;

        for (let index = 0; index < nodes.length; index++)
        {
            if (done[index] || blocked(nodes[progress], nodes[index]))
            {
                continue;
            }

            const distance = dist[progress] + Math.hypot(nodes[index].x - nodes[progress].x, nodes[index].z - nodes[progress].z);

            if (distance < dist[index])
            {
                dist[index] = distance;
                prev[index] = progress;
            }
        }
    }

    if (prev[1] < 0)
    {
        return [second];
    }

    const path: position2[] = [];

    for (let index2 = 1; index2 > 0; index2 = prev[index2])
    {
        path.unshift(nodes[index2]);
    }

    return path;
}
