import { ExtrudeGeometry, type BufferGeometry, type Shape } from 'three';
import { Build, K, rbox, shade, tube } from './kit';
import { ARCH, BAND, CHROME, CREAM, CRITIC_TABLE_FINE_COUNT, CRITIC_TABLE_FINE_COUNT_2, GLASS, GOLD, GUIDE_PEDESTAL_FINE_COUNT, HOUSING, INK, NAVY, RIM, RUBBER, SLATE, STAR_PATH_STEP_COUNT, STEEL, XZ_FINE_COUNT, moved, positionAt, put, rod, type V3 } from './adBoards';

export function lanternTrim()
{
    const build = new Build();
    const dark  = INK;
    const rib   = shade(0xD63A2A, 0.62);

    for (const y of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3])
    {
        const radius = 0.3 * Math.sqrt(1 - (y / 0.42) ** 2) + 0.003;
        build.add({ geo: RIM, color: rib, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: radius });
    }

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: tube({ top: scale2 > 0 ? 0.15 : 0.18, bottom: scale2 > 0 ? 0.18 : 0.15, height: 0.07, sides: 14 }), color: dark, x: 0, y: scale2 * 0.4, z: 0 });
        build.add({ geo: BAND, color: shade(dark, 1.6), x: 0, y: scale2 * 0.37, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.18, 0.18, 0.25] });
    }

    build.add({ geo: K.dome, color: GOLD, x: 0, y: 0.435, z: 0, rot: null, scale: [0.05, 0.03, 0.05] });
    build.add({ geo: BAND, color: GOLD, x: 0, y: 0.49, z: 0, rot: null, scale: [0.03, 0.03, 0.3] });
    build.add({ geo: tube({ top: 0.006, bottom: 0.006, height: 0.58, sides: 5 }), color: dark, x: 0, y: 0.81, z: 0 });
    build.add({ geo: tube({ top: 0.006, bottom: 0.006, height: 0.08, sides: 5 }), color: dark, x: 0, y: -0.47, z: 0 });
    build.add({ geo: K.ball, color: GOLD, x: 0, y: -0.51, z: 0, rot: null, scale: 0.022 });
    build.add({ geo: tube({ top: 0.014, bottom: 0.04, height: 0.16, sides: 8 }), color: 0xD63A2A, x: 0, y: -0.6, z: 0 });

    return build;
}

export function ringStand(legs: { at: V3; rot: V3 }[])
{
    const build = new Build();
    const fine  = new Build();
    const metal = SLATE;

    addFine2();

    fine.add({ geo: rbox({ width: 0.13, height: 0.24, depth: 0.015, radius: 0.008 }), color: INK, x: 0, y: 1.5, z: 0 });
    fine.add({ geo: rbox({ width: 0.112, height: 0.21, depth: 0.003, radius: 0.0015 }), color: GLASS, x: 0, y: 1.5, z: -0.008 });

    for (const y of [1.59, 1.555])
    {
        fine.add({ geo: tube({ top: 0.011, bottom: 0.011, height: 0.004, sides: 10 }), color: RUBBER, x: -0.035, y, z: 0.008, rot: [Math.PI / 2, 0, 0] });
    }

    return { b: build, fine };

    function addFine2()
    {
        for (const { at, rot } of legs)
        {
            build.add({ geo: tube({ top: 0.013, bottom: 0.016, height: 0.64, sides: 6 }), color: metal, x: at[0], y: at[1], z: at[2], rot });
            fine.add({ geo: K.dome, color: RUBBER, ...positionAt(moved([0, -0.32, 0], at, rot)), rot: null, scale: [0.03, 0.02, 0.03] });
        }

        build.add({ geo: tube({ top: 0.035, bottom: 0.045, height: 0.1, sides: 10 }), color: shade(metal, 1.2), x: 0, y: 0.58, z: 0 });
        build.add({ geo: tube({ top: 0.02, bottom: 0.022, height: 0.56, sides: 8 }), color: metal, x: 0, y: 0.73, z: 0 });
        build.add({ geo: tube({ top: 0.032, bottom: 0.032, height: 0.05, sides: 10 }), color: shade(metal, 1.3), x: 0, y: 1.0, z: 0 });
        fine.add({ geo: K.dot, color: INK, x: 0.035, y: 1.0, z: 0, rot: null, scale: [0.02, 0.015, 0.015] });
        build.add({ geo: tube({ top: 0.015, bottom: 0.015, height: 0.25, sides: 8 }), color: metal, x: 0, y: 1.13, z: 0 });
        build.add({ geo: HOUSING, color: metal, x: 0, y: 1.5, z: -0.03, rot: null, scale: [0.26, 0.26, 0.12] });
        build.add({ geo: rbox({ width: 0.1, height: 0.04, depth: 0.04, radius: 0.012 }), color: shade(metal, 1.2), x: 0, y: 1.245, z: -0.01 });
        // a little remote clipped on the pole
        fine.add({ geo: rbox({ width: 0.05, height: 0.08, depth: 0.03, radius: 0.01 }), color: INK, x: 0, y: 0.88, z: 0.03 });
        fine.add({ geo: K.dot, color: 0xFF5C8A, x: 0, y: 0.9, z: 0.046, rot: null, scale: [0.01, 0.01, 0.004] });
        // the holder and the phone in it: its lens to the chefs, its screen to whoever's filming
        rod({ build, radius: 0.008, color: metal, v3: [0, 1.27, -0.01], z: [0, 1.38, -0.01] });
        fine.add({ geo: rbox({ width: 0.02, height: 0.27, depth: 0.012, radius: 0.005 }), color: metal, x: 0, y: 1.5, z: -0.016 });

        for (const y of [1.372, 1.628])
        {
            fine.add({ geo: rbox({ width: 0.15, height: 0.022, depth: 0.03, radius: 0.008 }), color: metal, x: 0, y, z: 0 });
        }
    }
}

export function criticTable()
{
    const build = new Build();
    const fine  = new Build();
    const wood  = 0x7A4A30;
    const dark  = 0x5B3424;
    build.add({ geo: tube({ top: 0.38, bottom: 0.38, height: 0.05, sides: 18 }), color: wood, x: 0.15, y: 0.74, z: 0 });
    build.add({ geo: RIM, color: shade(wood, 0.8), x: 0.15, y: 0.74, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.38, 0.38, 0.8] });
    build.add({ geo: tube({ top: 0.09, bottom: 0.05, height: 0.05, sides: 10 }), color: dark, x: 0.15, y: 0.695, z: 0 });
    build.add({ geo: tube({ top: 0.045, bottom: 0.05, height: 0.64, sides: 10 }), color: dark, x: 0.15, y: 0.37, z: 0 });
    build.add({ geo: tube({ top: 0.07, bottom: 0.2, height: 0.05, sides: 12 }), color: dark, x: 0.15, y: 0.025, z: 0 });
    // the plate of nigiri
    fine.add({ geo: tube({ top: 0.13, bottom: 0.1, height: 0.02, sides: 16 }), color: 0xFFFFFF, x: 0.25, y: 0.775, z: 0.12 });
    fine.add({ geo: RIM, color: 0xD5E2EA, x: 0.25, y: 0.785, z: 0.12, rot: [Math.PI / 2, 0, 0], scale: 0.118 });

    addFine();

    fine.add({ geo: tube({ top: 0.007, bottom: 0.007, height: 0.15, sides: 6 }), color: NAVY, x: 0.24, y: 0.775, z: -0.14, rot: [Math.PI / 2, 0, 0.5] });

    return { b: build, fine };

    function addFine()
    {
        for (const [x, z, color2] of [[0.22, 0.12, 0xFF8A5C], [0.3, 0.13, 0xD8394B]] as const)
        {
            fine.add({ geo: rbox({ width: 0.06, height: 0.026, depth: 0.04, radius: 0.012 }), color: 0xFFFDF5, x, y: 0.798, z });
            fine.add({ geo: rbox({ width: 0.075, height: 0.014, depth: 0.05, radius: 0.006 }), color: color2, x, y: 0.817, z });
        }

        for (const dz of [0, 0.018])
        {
            fine.add({ geo: tube({ top: 0.004, bottom: 0.006, height: 0.24, sides: 5 }), color: 0xC9A66B, x: 0.27, y: 0.79, z: 0.235 + dz, rot: [0, 0, Math.PI / 2] });
        }

        // the notebook, its spiral and lines, and a pen
        fine.add({ geo: rbox({ width: 0.16, height: 0.02, depth: 0.22, radius: 0.004 }), color: CREAM, x: 0.12, y: 0.775, z: -0.16 });

        for (let i = 0; i < CRITIC_TABLE_FINE_COUNT; i++)
        {
            fine.add({ geo: rbox({ width: 0.1, height: 0.002, depth: 0.008, radius: 0.001 }), color: 0xA8B2BA, x: 0.13, y: 0.786, z: -0.22 + i * 0.03 });
        }

        for (let i = 0; i < CRITIC_TABLE_FINE_COUNT_2; i++)
        {
            fine.add({ geo: RIM, color: SLATE, x: 0.045, y: 0.786, z: -0.25 + i * 0.03, rot: [0, Math.PI / 2, 0], scale: 0.012 });
        }
    }
}

export function criticChair()
{
    const build = new Build();
    const wood  = 0x5B3424;
    build.add({ geo: rbox({ width: 0.38, height: 0.08, depth: 0.38, radius: 0.025 }), color: wood, x: -0.5, y: 0.46, z: 0 });

    for (const x of [-0.65, -0.35])
    {
        for (const z of [-0.15, 0.15])
        {
            build.add({ geo: tube({ top: 0.025, bottom: 0.022, height: 0.42, sides: 6 }), color: shade(wood, 0.85), x, y: 0.21, z });
        }
    }

    for (const z of [-0.155, 0.155])
    {
        build.add({ geo: rbox({ width: 0.05, height: 0.62, depth: 0.05, radius: 0.015 }), color: wood, x: -0.69, y: 0.76, z });
    }

    build.add({ geo: rbox({ width: 0.06, height: 0.09, depth: 0.38, radius: 0.025 }), color: wood, x: -0.69, y: 1.03, z: 0 });

    for (const z of [-0.08, 0, 0.08])
    {
        build.add({ geo: rbox({ width: 0.03, height: 0.42, depth: 0.045, radius: 0.01 }), color: shade(wood, 1.1), x: -0.69, y: 0.74, z });
    }

    for (const z of [-0.15, 0.15])
    {
        build.add({ geo: rbox({ width: 0.3, height: 0.03, depth: 0.03, radius: 0.01 }), color: shade(wood, 0.85), x: -0.5, y: 0.12, z });
    }

    return build;
}

export function rack(covers: V3[])
{
    const build = new Build();
    const fine  = new Build();
    const wood  = 0x7A4A30;

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.04, height: 1.24, depth: 0.34, radius: 0.015 }), color: wood, x: scale2 * 0.46, y: 0.62, z: 0 });
        build.add({ geo: rbox({ width: 0.08, height: 0.03, depth: 0.4, radius: 0.012 }), color: shade(wood, 0.8), x: scale2 * 0.46, y: 0.015, z: 0 });
        fine.add({ geo: K.ball, color: shade(wood, 1.15), x: scale2 * 0.46, y: 1.255, z: 0, rot: null, scale: 0.03 });
    }

    for (const y of [0.32, 0.8])
    {
        const shelf = new Build()
            .add({ geo: rbox({ width: 0.9, height: 0.03, depth: 0.3, radius: 0.01 }), color: wood, x: 0, y: 0, z: 0 })
            .add({ geo: rbox({ width: 0.9, height: 0.06, depth: 0.02, radius: 0.008 }), color: shade(wood, 1.1), x: 0, y: 0.03, z: 0.15 });
        put({ build, sub: shelf, x: 0, y, z: 0.02, rx: 0.25 });
    }

    for (const y of [0.74, 1.22])
    {
        build.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.88, sides: 6 }), color: shade(wood, 0.8), x: 0, y, z: -0.035, rot: [0, 0, Math.PI / 2] });
    }

    for (const at of covers)
    {
        fine.add({ geo: rbox({ width: 0.35, height: 0.45, depth: 0.016, radius: 0.004 }), color: 0xF4F1EA, ...positionAt(moved([0, -0.01, -0.01], at, [-0.25, 0, 0])), rot: [-0.25, 0, 0] });
    }

    return { b: build, fine };
}

export function tripod(legs: { at: V3; rot: V3 }[], len: number, top: number)
{
    const build = new Build();
    const fine  = new Build();
    const metal = SLATE;

    for (const { at, rot } of legs)
    {
        build.add({ geo: tube({ top: 0.02, bottom: 0.016, height: len, sides: 6 }), color: metal, x: at[0], y: at[1], z: at[2], rot });
        build.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.06, sides: 8 }), color: shade(metal, 1.4), ...positionAt(moved([0, 0.05, 0], at, rot)), rot });
        fine.add({ geo: K.dome, color: RUBBER, ...positionAt(moved([0, -len / 2, 0], at, rot)), rot: null, scale: [0.035, 0.02, 0.035] });
        rod({ build: fine, radius: 0.008, color: metal, v3: moved([0, -len * 0.18, 0], at, rot), z: [0, at[1] - len * 0.18 + 0.02, 0], sides: 5 });
    }

    build.add({ geo: tube({ top: 0.08, bottom: 0.1, height: 0.06, sides: 12 }), color: shade(metal, 1.2), x: 0, y: top - 0.06, z: 0 });
    build.add({ geo: tube({ top: 0.07, bottom: 0.07, height: 0.04, sides: 12 }), color: metal, x: 0, y: top - 0.015, z: 0 });

    return { b: build, fine };
}

export function tvCamera()
{
    const build = new Build();
    const fine  = new Build();
    const body  = 0x3C4C58;
    build.add({ geo: rbox({ width: 0.3, height: 0.3, depth: 0.55, radius: 0.045 }), color: body, x: 0, y: 0.12, z: 0 });
    fine.add({ geo: rbox({ width: 0.006, height: 0.16, depth: 0.28, radius: 0.003 }), color: shade(body, 0.75), x: 0.152, y: 0.12, z: -0.02 });

    for (const [y, z, color2] of [[0.17, -0.1, 0xFF5C5C], [0.17, -0.04, 0x49C25B], [0.08, -0.1, CHROME], [0.08, -0.04, CHROME]] as const)
    {
        fine.add({ geo: K.dot, color: color2, x: 0.156, y, z, rot: null, scale: [0.006, 0.018, 0.018] });
    }

    build.add({ geo: tube({ top: 0.11, bottom: 0.11, height: 0.2, sides: 16 }), color: INK, x: 0, y: 0.12, z: 0.36, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: tube({ top: 0.118, bottom: 0.118, height: 0.05, sides: 16 }), color: SLATE, x: 0, y: 0.12, z: 0.33, rot: [Math.PI / 2, 0, 0] });
    build.add({ geo: tube({ top: 0.135, bottom: 0.112, height: 0.09, sides: 16, open: true }), color: INK, x: 0, y: 0.12, z: 0.49, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: tube({ top: 0.095, bottom: 0.095, height: 0.005, sides: 16 }), color: GLASS, x: 0, y: 0.12, z: 0.462, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: K.dot, color: 0xBFD8EA, x: -0.03, y: 0.15, z: 0.466, rot: null, scale: [0.018, 0.018, 0.004] });
    build.add({ geo: rbox({ width: 0.1, height: 0.14, depth: 0.18, radius: 0.03 }), color: INK, x: -0.2, y: 0.22, z: -0.1 });
    fine.add({ geo: tube({ top: 0.04, bottom: 0.05, height: 0.05, sides: 10 }), color: RUBBER, x: -0.2, y: 0.22, z: -0.215, rot: [Math.PI / 2, 0, 0] });
    build.add({ geo: ARCH, color: INK, x: 0.02, y: 0.27, z: -0.02, rot: [0, Math.PI / 2, 0], scale: [0.17, 0.09, 0.2] });
    fine.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.02, sides: 10 }), color: INK, x: 0.1, y: 0.275, z: 0.2 });
    // the pan handle, out the back and down, with a rubber grip
    rod({ build, radius: 0.013, color: SLATE, v3: [-0.04, -0.01, -0.25], z: [-0.16, -0.12, -0.62] });
    rod({ build: fine, radius: 0.022, color: RUBBER, v3: [-0.15, -0.11, -0.59], z: [-0.18, -0.135, -0.68] });

    return { b: build, fine };
}

export function studioLight({ x, z, signAt, signY }: { x: number; z: number; signAt: V3; signY: number })
{
    const build = new Build();
    const fine  = new Build();
    const dark  = INK;
    build.add({ geo: tube({ top: 0.17, bottom: 0.2, height: 0.04, sides: 14 }), color: SLATE, x, y: 0.02, z: z - 0.08 });
    build.add({ geo: tube({ top: 0.02, bottom: 0.024, height: 1.56, sides: 8 }), color: SLATE, x, y: 0.8, z: z - 0.08 });
    build.add({ geo: tube({ top: 0.032, bottom: 0.032, height: 0.05, sides: 10 }), color: shade(SLATE, 1.3), x, y: 0.9, z: z - 0.08 });
    fine.add({ geo: K.dot, color: INK, x: x + 0.035, y: 0.9, z: z - 0.08, rot: null, scale: [0.02, 0.015, 0.015] });
    const fz = z + 0.03;
    const cy = 1.65;
    build.add({ geo: rbox({ width: 0.54, height: 0.46, depth: 0.1, radius: 0.03 }), color: SLATE, x, y: cy, z: z - 0.08 });

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.48, height: 0.01, depth: 0.08, radius: 0.004 }), color: SLATE, x, y: cy + scale2 * 0.225 + scale2 * 0.015, z: fz + 0.035, rot: [-scale2 * 0.41, 0, 0] });
        build.add({ geo: rbox({ width: 0.01, height: 0.38, depth: 0.07, radius: 0.004 }), color: SLATE, x: x + scale2 * 0.27 + scale2 * 0.014, y: cy, z: fz + 0.03, rot: [0, scale2 * 0.41, 0] });
    }

    build.add({ geo: tube({ top: 0.01, bottom: 0.01, height: 0.12, sides: 6 }), color: SLATE, x, y: 1.92, z: z - 0.05 });
    put({ build, sub: new Build().add({ geo: rbox({ width: 0.56, height: 0.22, depth: 0.05, radius: 0.02 }), color: dark, x: 0, y: 0, z: -0.03 }), x: signAt[0], y: signAt[1], z: signAt[2], rx: 0, ry: signY, rz: 0 });

    return { b: build, fine };
}

export function guidePedestal(star: Shape)
{
    const build = new Build();
    const fine  = new Build();
    const stone = CREAM;
    build.add({ geo: rbox({ width: 0.54, height: 0.08, depth: 0.54, radius: 0.02 }), color: shade(stone, 0.9), x: 0, y: 0.04, z: 0 });
    build.add({ geo: rbox({ width: 0.44, height: 0.8, depth: 0.44, radius: 0.03 }), color: stone, x: 0, y: 0.48, z: 0 });
    build.add({ geo: rbox({ width: 0.46, height: 0.03, depth: 0.46, radius: 0.01 }), color: GOLD, x: 0, y: 0.15, z: 0 });

    for (let index = 0; index < GUIDE_PEDESTAL_FINE_COUNT; index++)
    {
        for (const object of [-0.12, 0, 0.12])
        {
            const [x, z] = index < 2 ? [object, (index ? 1 : -1) * 0.221] : [(index === XZ_FINE_COUNT ? 1 : -1) * 0.221, object];
            fine.add({ geo: rbox({ width: index < 2 ? 0.03 : 0.006, height: 0.62, depth: index < 2 ? 0.006 : 0.03, radius: 0.002 }), color: shade(stone, 0.86), x, y: 0.52, z });
        }
    }

    build.add({ geo: rbox({ width: 0.5, height: 0.05, depth: 0.5, radius: 0.02 }), color: shade(stone, 0.95), x: 0, y: 0.905, z: 0 });
    build.add({ geo: rbox({ width: 0.5, height: 0.04, depth: 0.5, radius: 0.015 }), color: GOLD, x: 0, y: 0.96, z: 0 });
    const red  = 0xC0392B;
    const book = new Build();
    const bits = new Build();

    addEmblem();

    return { b: build, fine };

    function addEmblem()
    {
        for (const scale2 of [-1, 1])
        {
            book.add({ geo: rbox({ width: 0.32, height: 0.014, depth: 0.42, radius: 0.005 }), color: red, x: 0, y: scale2 * 0.028, z: 0 });
        }

        book.add({ geo: rbox({ width: 0.022, height: 0.07, depth: 0.42, radius: 0.01 }), color: shade(red, 0.8), x: -0.15, y: 0, z: 0 });
        book.add({ geo: rbox({ width: 0.29, height: 0.044, depth: 0.4, radius: 0.004 }), color: 0xFFF8EC, x: 0.008, y: 0, z: 0 });
        const emblem = new ExtrudeGeometry(star, { depth: 0.006, bevelEnabled: false });
        emblem.center();
        bits.add({ geo: emblem, color: GOLD, x: 0.01, y: 0.038, z: 0, rot: [-Math.PI / 2, 0, 0], scale: 0.55 });
        bits.add({ geo: rbox({ width: 0.25, height: 0.004, depth: 0.012, radius: 0.002 }), color: GOLD, x: 0.01, y: 0.036, z: -0.17 });
        bits.add({ geo: rbox({ width: 0.025, height: 0.12, depth: 0.004, radius: 0.002 }), color: GOLD, x: 0.06, y: -0.04, z: 0.213 });
        put({ build, sub: book, x: 0, y: 1.03, z: 0, rx: -0.2 });
        put({ build: fine, sub: bits, x: 0, y: 1.03, z: 0, rx: -0.2 });
    }
}

export function flagPegs({ at, offsetX, y, wall }: { at: [x: number, y: number][]; offsetX: number; y: number; wall: number })
{
    const build = new Build();

    for (const [x, top] of at)
    {
        for (const scale2 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.022, height: 0.05, depth: 0.022, radius: 0.006 }), color: 0xC9A66B, x: x + scale2 * 0.12, y: top + 0.005, z: 0 });
        }
    }

    for (const scale3 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.03, height: 0.14, depth: 0.1, radius: 0.01 }), color: shade(0x6B4A35, 1), x: scale3 * (wall - 0.015), y, z: 0 });
        build.add({ geo: tube({ top: 0.01, bottom: 0.01, height: wall - offsetX, sides: 6 }), color: STEEL, x: scale3 * (offsetX + wall) / 2, y, z: 0, rot: [0, 0, Math.PI / 2] });
        build.add({ geo: BAND, color: STEEL, x: scale3 * offsetX, y, z: 0, rot: [0, Math.PI / 2, 0], scale: 0.025 });
    }

    return build;
}

export function rippled<Item extends BufferGeometry>(point: Item, width: number)
{
    const pos = point.attributes.position;

    for (let i = 0; i < pos.count; i++)
    {
        const x      = pos.getX(i);
        const y      = pos.getY(i);
        const factor = (x + width / 2) / width;
        pos.setZ(i, Math.sin(factor * Math.PI * 1.6) * 0.022 * (0.4 + factor) + y * 0.04);
    }

    point.computeVertexNormals();

    return point;
}

export type Ctx = CanvasRenderingContext2D;
export const OUTLINE = '#1B2733';
export const TAU     = Math.PI * 2;

export function solid(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.fillStyle = color;
    context.fill();
    context.stroke();
}

export function flat(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.fillStyle = color;
    context.fill();
}

export const dot = ({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number }) =>
{
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, TAU);
};

export function starPath({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number })
{
    for (let i = 0; i < STAR_PATH_STEP_COUNT; i++)
    {
        const angle  = -Math.PI / 2 + i * Math.PI / 5;
        const factor = i % 2 ? radius * 0.45 : radius;

        if (i)
        {
            context.lineTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor);
        }
        else
        {
            context.moveTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor);
        }
    }

    context.closePath();
}
