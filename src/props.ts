import { ExtrudeGeometry, Shape, TorusGeometry } from 'three';
import { Build, jitter, K, quietly, rbox, shade, tube } from './kit';
import { C } from './palette';

const ROPE_COIL_BUILD_COUNT = 3;
const LIFE_RING_BUILD_COUNT = 4;
const STALL_BUILD_COUNT     = 9;
const ICE_TRAY_BUILD_COUNT  = 28;

export const WOOD = { deck: C.deck, deck2: C.deck2, dark: C.timber, log: C.log, post: C.post, end: C.endGrain };
const ROPE        = C.rope;
const  IRON       = C.iron;
const  SNOW       = C.snow;

export function deckBoards({ width, distance, top, rx, ry }: { width: number; distance: number; top: number; rx: number; ry: number })
{
    const build   = new Build();
    const  rows   = 8 * ry;
    const  rw     = distance / rows;
    const  span   = width / rx;
    const  height = 0.08;
    build.add({ geo: rbox({ width, height: 0.2, depth: distance, radius: 0.02 }), color: WOOD.dark, x: 0, y: top - height - 0.08, z: 0 });

    for (let row = 0; row < rows; row++)
    {
    // the painted texture's rows run from the far (-z) edge, and its joint in row i sits (i * 97 + 40) / 256 of the way along
        const z      = -distance / 2 + rw * (row + 0.5);
        const  i     = row % 8;
        const  joint = (i * 97 + 40) % 256 / 256 * span;
        const cuts   = [-width / 2];

        for (let x = -width / 2 + joint; x < width / 2 - 0.05; x += span)
        {
            if (x > -width / 2 + 0.05)
            {
                cuts.push(x);
            }
        }

        cuts.push(width / 2);

        for (let index = 0; index + 1 < cuts.length; index++)
        {
            const len = +(cuts[index + 1] - cuts[index] - 0.03).toFixed(3);
            build.add({ geo: rbox({ width: len, height, depth: +(rw - 0.03).toFixed(3), radius: 0.02 }), color: i % 2 ? WOOD.deck : WOOD.deck2, x: (cuts[index] + cuts[index + 1]) / 2, y: top - height / 2, z });
        }
    }

    return build;
}

export function piling(height: number)
{
    const build = new Build();
    build.add({ geo: tube({ top: 0.17, bottom: 0.19, height, sides: 8 }), color: WOOD.post, x: 0, y: height / 2, z: 0 });
    build.add({ geo: K.dome, color: WOOD.end, x: 0, y: height, z: 0, rot: null, scale: [0.17, 0.05, 0.17] });

    for (const y of [height - 0.18, height - 0.27])
    {
        build.add({ geo: K.ring, color: ROPE, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.185, 0.185, 0.3] });
    }

    return build;
}

export const pilingSnow = (height: number) => new Build().add({ geo: K.dome, color: SNOW, x: 0, y: height + 0.02, z: 0, rot: null, scale: [0.2, 0.09, 0.2] });

export function bollard()
{
    return new Build()
        .add({ geo: tube({ top: 0.08, bottom: 0.1, height: 0.24, sides: 8 }), color: IRON, x: 0, y: 0.12, z: 0 })
        .add({ geo: K.ball, color: IRON, x: 0, y: 0.26, z: 0, rot: null, scale: [0.13, 0.06, 0.13] })
        .add({ geo: tube({ top: 0.14, bottom: 0.14, height: 0.03, sides: 8 }), color: shade(IRON, 0.8), x: 0, y: 0.015, z: 0 });
}

export function ropeCoil()
{
    const build = new Build();

    for (let i = 0; i < ROPE_COIL_BUILD_COUNT; i++)
    {
        build.add({ geo: K.ring, color: shade(ROPE, 1 - i * 0.05), x: 0, y: 0.03 + i * 0.045, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.24 - i * 0.03, 0.24 - i * 0.03, 0.35] });
    }

    return build;
}

const buoyArc = quietly(() => new TorusGeometry(0.26, 0.07, 6, 4, Math.PI / 2));

export function lifeRing()
{
    const build = new Build();

    for (let i = 0; i < LIFE_RING_BUILD_COUNT; i++)
    {
        build.add({ geo: buoyArc, color: i % 2 ? 0xFFFFFF : C.tomato, x: 0, y: 0, z: 0, rot: [0, 0, i * Math.PI / 2] });
    }

    return build;
}

export function fenceLog(height: number, toNext: number, along: 'x' | 'z')
{
    const build   = new Build();
    const  radius = 0.15;
    build.add({ geo: tube({ top: radius * 0.93, bottom: radius * 1.08, height, sides: 8, open: true }), color: shade(WOOD.log, jitter(0.92, 1.06)), x: 0, y: height / 2, z: 0 });
    build.add({ geo: K.dome, color: WOOD.end, x: 0, y: height, z: 0, rot: null, scale: [radius * 0.93, 0.07, radius * 0.93] });

    for (const y of [0.32, 0.62])
    {
        build.add({ geo: K.ring, color: ROPE, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [radius * 1.02, radius * 1.02, 0.25] });

        if (toNext)
        {
            const rot: [number, number, number] = along === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
            const off                           = toNext / 2;
            build.add({ geo: K.post, color: ROPE, x: along === 'x' ? off : 0, y, z: along === 'z' ? off : 0, rot, scale: [0.022, toNext - radius * 1.6, 0.022] });
        }
    }

    return build;
}

export const logSnow = (height: number) => new Build().add({ geo: K.dome, color: SNOW, x: 0, y: height + 0.02, z: 0, rot: null, scale: [0.16, 0.08, 0.16] });

export const FLOES = quietly(() => [0, 1, 2].map(() =>
{
    const shape  = new Shape();
    const  count = 7 + Math.floor(jitter(0, 3));

    for (let i = 0; i < count; i++)
    {
        const angle   = i / count * Math.PI * 2 + jitter(-0.2, 0.2);
        const  radius = jitter(0.78, 1.0);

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
    const  body = C.enamel;
    const  y0   = 0.04;
    build.add({ geo: rbox({ width: len - 0.06, height: 0.1, depth: depth - 0.06, radius: 0.03 }), color: 0xB8C6CF, x: 0, y: y0 + 0.05, z: 0 });
    build.add({ geo: rbox({ width: len, height: 0.76, depth, radius: 0.05 }), color: body, x: 0, y: y0 + 0.1 + 0.38, z: 0 });
    const count = Math.max(3, Math.round(len / 0.32));
    const  sw   = len / count;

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

export function signFrame({ width, height, y, post }: { width: number; height: number; y: number; post: number })
{
    const build = new Build();
    const  wood = C.frame;
    const  time = 0.07;

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: width + time * 2, height: time, depth: 0.1, radius: 0.025 }), color: wood, x: 0, y: y + scale * (height / 2 + time / 2), z: 0 });
        build.add({ geo: rbox({ width: time, height, depth: 0.1, radius: 0.025 }), color: wood, x: scale * (width / 2 + time / 2), y, z: 0 });
        build.add({ geo: tube({ top: 0.05, bottom: 0.06, height: y + height / 2 + 0.1, sides: 8 }), color: wood, x: scale * post / 2, y: (y + height / 2 + 0.1) / 2, z: -0.06 });
        build.add({ geo: rbox({ width: 0.16, height: 0.08, depth: 0.16, radius: 0.025 }), color: shade(wood, 0.8), x: scale * post / 2, y: 0.04, z: -0.06 });
    }

    const ry     = y + height / 2 + time + 0.08;
    const  pitch = 0.42;

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: width + 0.5, height: 0.05, depth: 0.3, radius: 0.02 }), color: C.red, x: 0, y: ry + 0.05, z: scale2 * 0.12, rot: [scale2 * pitch, 0, 0] });
    }

    build.add({ geo: tube({ top: 0.035, bottom: 0.035, height: width + 0.52, sides: 8 }), color: shade(C.red, 0.75), x: 0, y: ry + 0.115, z: 0, rot: [0, 0, Math.PI / 2] });

    for (const scale3 of [-1, 1])
    {
        build.add({ geo: K.dot, color: C.gold, x: scale3 * (width / 2 + 0.26), y: ry + 0.115, z: 0, rot: null, scale: 0.05 });
    }

    return build;
}

export function signSnow(width: number, height: number, y: number)
{
    const build = new Build();
    const  ry   = y + height / 2 + 0.07 + 0.08;

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: width + 0.44, height: 0.04, depth: 0.26, radius: 0.02 }), color: SNOW, x: 0, y: ry + 0.09, z: scale * 0.115, rot: [scale * 0.42, 0, 0] });
    }

    return build;
}

export function bench(y: number)
{
    const build = new Build();
    const  wood = C.post;
    const  dark = C.bark;
    build.add({ geo: rbox({ width: 1.4, height: 0.1, depth: 1.0, radius: 0.035 }), color: wood, x: 0, y, z: 0 });

    for (const [dx, dz] of [[-0.6, -0.42], [0.6, -0.42], [-0.6, 0.42], [0.6, 0.42]])
    {
        build.add({ geo: tube({ top: 0.045, bottom: 0.055, height: y - 0.05, sides: 8 }), color: dark, x: dx, y: (y - 0.05) / 2, z: dz });
        build.add({ geo: K.dome, color: shade(dark, 0.8), x: dx, y: 0, z: dz, rot: null, scale: [0.07, 0.03, 0.07] });
    }

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: 1.2, height: 0.05, depth: 0.05, radius: 0.018 }), color: dark, x: 0, y: 0.16, z: scale * 0.42 });
    }

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.05, height: 0.05, depth: 0.8, radius: 0.018 }), color: dark, x: scale2 * 0.6, y: 0.16, z: 0 });
    }

    // a striped towel over the front edge
    build.add({ geo: rbox({ width: 0.32, height: 0.012, depth: 0.18, radius: 0.005 }), color: C.paper, x: 0.38, y: y + 0.056, z: 0.42 });
    build.add({ geo: rbox({ width: 0.32, height: 0.22, depth: 0.012, radius: 0.005 }), color: C.paper, x: 0.38, y: y - 0.06, z: 0.51 });

    for (const dy of [-0.13, -0.05])
    {
        build.add({ geo: rbox({ width: 0.322, height: 0.025, depth: 0.014, radius: 0.005 }), color: C.tomato, x: 0.38, y: y + dy, z: 0.511 });
    }

    return build;
}

export function iceTray(width: number)
{
    const build  = new Build();
    const  steel = C.steel;
    build.add({ geo: rbox({ width, height: 0.04, depth: width, radius: 0.015 }), color: steel, x: 0, y: 0.02, z: 0 });

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width, height: 0.08, depth: 0.04, radius: 0.015 }), color: shade(steel, 1.1), x: 0, y: 0.05, z: scale * (width / 2 - 0.02) });
        build.add({ geo: rbox({ width: 0.04, height: 0.08, depth: width, radius: 0.015 }), color: shade(steel, 1.1), x: scale * (width / 2 - 0.02), y: 0.05, z: 0 });
    }

    for (let i = 0; i < ICE_TRAY_BUILD_COUNT; i++)
    {
        const side   = i % 4;
        const  time  = jitter(-width / 2 + 0.1, width / 2 - 0.1);
        const  entry = width / 2 - jitter(0.07, 0.13);

        const chooseZ = () =>
        {
            if (side < 2)
            {
                if (side)
                {
                    return entry;
                }

                return -entry;
            }

            return time;
        };

        const chooseX = () =>
        {
            if (side < 2)
            {
                return time;
            }

            if (side === 2)
            {
                return entry;
            }

            return -entry;
        };

        const x  = chooseX();
        const  z = chooseZ();
        build.add({ geo: K.dot, color: i % 3 ? 0xF4FAFD : 0xD5ECF5, x, y: 0.045, z, rot: [jitter(0, 3), jitter(0, 3), 0], scale: [jitter(0.04, 0.07), 0.03, jitter(0.04, 0.07)] });
    }

    return build;
}

export function scatter({ width, distance, y, count, colors, skip }: { width: number; distance: number; y: number; count: number; colors: number[]; skip?: (x: number, z: number) => boolean })
{
    const build = new Build();

    for (let i = 0; i < count; i++)
    {
        const x  = jitter(-width / 2, width / 2);
        const  z = jitter(-distance / 2, distance / 2);

        if (skip?.(x, z))
        {
            continue;
        }

        build.add({ geo: K.dot, color: colors[i % colors.length], x, y, z, rot: [0, jitter(0, 6), 0], scale: [jitter(0.1, 0.15), 0.008, jitter(0.055, 0.08)] });
    }

    return build;
}
