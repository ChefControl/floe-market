import { Build, jitter, K } from './kit';
import { C } from './palette';

export const WOOD = { deck: C.deck, deck2: C.deck2, dark: C.timber, log: C.log, post: C.post, end: C.endGrain };

// Lays only one of `every` so many, but rolls for them all.
export function scatter({ width, distance, y, count, colors, skip, every = 1 }: { width: number; distance: number; y: number; count: number; colors: number[]; skip?: (x: number, z: number) => boolean; every?: number })
{
    const build = new Build();

    for (let i = 0; i < count; i++)
    {
        const x = jitter(-width / 2, width / 2);
        const z = jitter(-distance / 2, distance / 2);

        if (skip?.(x, z))
        {
            continue;
        }

        const turn = jitter(0, 6);
        const long = jitter(0.1, 0.15);
        const wide = jitter(0.055, 0.08);

        if (i % every === 0)
        {
            build.add({ geo: K.dot, color: colors[i / every % colors.length], x, y, z, rot: [0, turn, 0], scale: [long, 0.008, wide] });
        }
    }

    return build;
}
