import { ExtrudeGeometry, Shape } from 'three';
import { Build, jitter, K, quietly, rbox, shade, tube } from './kit';
import { C } from './palette';

const STALL_BUILD_COUNT = 9;

export const WOOD = { deck: C.deck, deck2: C.deck2, dark: C.timber, log: C.log, post: C.post, end: C.endGrain };

export const FLOES = quietly(() => [0, 1, 2].map(() =>
{
    const shape = new Shape();
    const count = 7 + Math.floor(jitter(0, 3));

    for (let i = 0; i < count; i++)
    {
        const angle  = i / count * Math.PI * 2 + jitter(-0.2, 0.2);
        const radius = jitter(0.78, 1.0);

        if (i)
        {
            shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
        else
        {
            shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
    }

    const slab = new ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.07, bevelSegments: 1, curveSegments: 1 });
    slab.rotateX(-Math.PI / 2);
    const build = new Build().add({ geo: slab, color: 0xD8EEF6, x: 0, y: -0.06, z: 0 });
    build.add({ geo: K.dome, color: 0xF7FBFD, x: jitter(-0.15, 0.15), y: 0.1, z: jitter(-0.15, 0.15), rot: [0, jitter(0, 3), 0], scale: [0.62, 0.12, 0.5] });

    return build;
}));

export function stall(len: number, depth: number, topC: number)
{
    const build = new Build();
    const body  = C.enamel;
    const y0    = 0.04;
    build.add({ geo: rbox({ width: len - 0.06, height: 0.1, depth: depth - 0.06, radius: 0.03 }), color: 0xB8C6CF, x: 0, y: y0 + 0.05, z: 0 });
    build.add({ geo: rbox({ width: len, height: 0.76, depth, radius: 0.05 }), color: body, x: 0, y: y0 + 0.1 + 0.38, z: 0 });
    const count = Math.max(3, Math.round(len / 0.32));
    const sw    = len / count;

    for (let i = 0; i < count; i++)
    {
        build.add({ geo: rbox({ width: +(sw - 0.04).toFixed(3), height: 0.5, depth: 0.04, radius: 0.015 }), color: i % 2 ? 0xDDE9F0 : 0xF2F7FA, x: -len / 2 + sw * (i + 0.5), y: y0 + 0.42, z: depth / 2 + 0.01 });
    }

    build.add({ geo: rbox({ width: len + 0.02, height: 0.09, depth: 0.05, radius: 0.02 }), color: topC, x: 0, y: y0 + 0.74, z: depth / 2 + 0.015 });
    build.add({ geo: rbox({ width: len + 0.1, height: 0.08, depth: depth + 0.1, radius: 0.035 }), color: topC, x: 0, y: 0.9, z: 0 });
    build.add({ geo: rbox({ width: len + 0.12, height: 0.025, depth: 0.05, radius: 0.012 }), color: shade(topC, 1.15), x: 0, y: 0.93, z: depth / 2 + 0.04 });

    for (const scale of [-1, 1])
    {
        for (let i = 0; i < STALL_BUILD_COUNT; i++)
        {
            build.add({ geo:   K.dot, color: i % 3 ? 0xF4FAFD : 0xD5ECF5, x:     scale * (len / 2 - 0.16 + jitter(-0.1, 0.08)), y:     0.95 + jitter(0, 0.03),
                z:     jitter(-depth / 2 + 0.12, depth / 2 - 0.12), rot:   [jitter(0, 3), jitter(0, 3), 0], scale: [jitter(0.05, 0.08), 0.035, jitter(0.05, 0.08)] });
        }
    }

    // the bell on the customers' corner
    build.add({ geo: tube({ top: 0.05, bottom: 0.05, height: 0.015, sides: 10 }), color: 0x7A5A2A, x: len / 2 - 0.12, y: 0.95, z: depth / 2 - 0.12 });
    build.add({ geo: K.dome, color: C.gold, x: len / 2 - 0.12, y: 0.955, z: depth / 2 - 0.12, rot: null, scale: [0.045, 0.05, 0.045] });
    build.add({ geo: K.dot, color: C.gold, x: len / 2 - 0.12, y: 1.01, z: depth / 2 - 0.12, rot: null, scale: 0.012 });

    return build;
}

export function scatter({ width, distance, y, count, colors, skip }: { width: number; distance: number; y: number; count: number; colors: number[]; skip?: (x: number, z: number) => boolean })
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

        build.add({ geo: K.dot, color: colors[i % colors.length], x, y, z, rot: [0, jitter(0, 6), 0], scale: [jitter(0.1, 0.15), 0.008, jitter(0.055, 0.08)] });
    }

    return build;
}
