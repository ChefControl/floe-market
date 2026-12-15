import { Euler, Matrix4, Quaternion, TorusGeometry, TubeGeometry, Vector3, CatmullRomCurve3 } from 'three';
import { Build, K, quietly, rbox, shade, tube } from './kit';

const FLYER_STACK_STEP_COUNT           = 5;
export const CRITIC_TABLE_FINE_COUNT   = 5;
export const CRITIC_TABLE_FINE_COUNT_2 = 7;
export const GUIDE_PEDESTAL_FINE_COUNT = 4;
export const XZ_FINE_COUNT             = 3;
export const STAR_PATH_STEP_COUNT      = 10;
export type V3 = [x: number, y: number, z: number];
export const INK     = 0x1B2430;
export const NAVY    = 0x23384A;
export const SLATE   = 0x2C3A47;
export const CHROME  = 0xC9D3DA;
export const STEEL   = 0x8A98A4;
export const GOLD    = 0xF2C14E;
export const RUBBER  = 0x161C24;
export const GLASS   = 0x2B4A6A;
export const CREAM   = 0xF4F1E8;
const SNOW           = 0xFFFFFF;
export const RIM     = quietly(() => new TorusGeometry(1, 0.03, 4, 24));
export const BAND    = quietly(() => new TorusGeometry(1, 0.08, 5, 24));
export const ARCH    = quietly(() => new TorusGeometry(1, 0.1, 5, 12, Math.PI));
export const HOUSING = quietly(() => new TorusGeometry(1, 0.1, 6, 28));

export function put({ build, sub, x, y, z, rx = 0, ry = 0, rz = 0 }: { build: Build; sub: Build; x: number; y: number; z: number; rx?: number; ry?: number; rz?: number })
{
    return build.addAll(sub, new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z));
}

const UP = new Vector3(0, 1, 0);

export function rod({ build, radius, color: color2, v3, z, sides = 6 }: { build: Build; radius: number; color: number; v3: V3; z: V3; sides?: number })
{
    const vector = new Vector3(z[0] - v3[0], z[1] - v3[1], z[2] - v3[2]);
    const len    = vector.length();
    const angles = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(UP, vector.normalize()));

    return build.add({ geo: tube({ top: radius, bottom: radius, height: len, sides }), color: color2, x: (v3[0] + z[0]) / 2, y: (v3[1] + z[1]) / 2, z: (v3[2] + z[2]) / 2, rot: [angles.x, angles.y, angles.z] });
}

export const moved = (v3: V3, at: V3, rot: V3): V3 =>
{
    const vector = new Vector3(...v3).applyEuler(new Euler(...rot));

    return [vector.x + at[0], vector.y + at[1], vector.z + at[2]];
};

function frame({ build, color: color2, x, y, z, width, height, time, depth: distance, radius = 0.008 }: { build: Build; color: number; x: number; y: number; z: number; width: number; height: number; time: number; depth: number; radius?: number })
{
    build.add({ geo: rbox({ width: width + time * 2, height: time, depth: distance, radius }), color: color2, x, y: y + height / 2 + time / 2, z });
    build.add({ geo: rbox({ width: width + time * 2, height: time, depth: distance, radius }), color: color2, x, y: y - height / 2 - time / 2, z });
    build.add({ geo: rbox({ width: time, height, depth: distance, radius }), color: color2, x: x - width / 2 - time / 2, y, z });
    build.add({ geo: rbox({ width: time, height, depth: distance, radius }), color: color2, x: x + width / 2 + time / 2, y, z });

    return build;
}

function knob({ build, color: color2, x, y, z, radius }: { build: Build; color: number; x: number; y: number; z: number; radius: number })
{
    build.add({ geo: tube({ top: radius, bottom: radius * 1.08, height: radius * 0.8, sides: 12 }), color: color2, x, y, z: z + radius * 0.4, rot: [Math.PI / 2, 0, 0] });
    build.add({ geo: K.dot, color: shade(color2, 1.3), x, y: y + radius * 0.45, z: z + radius * 0.85, rot: null, scale: radius * 0.18 });

    return build;
}

export function twoMeshes({ b, fine }: { b: Build; fine?: Build })
{
    const mesh2 = b.mesh({ cast: true });

    if (fine && !fine.empty)
    {
        mesh2.add(fine.mesh({ cast: false }));
    }

    return mesh2;
}
// ======================= the market (stage 1) =======================

export function posterTape(at: [x: number, y: number, rz: number][], width: number, height: number)
{
    const build = new Build();

    for (const [x, y, rz] of at)
    {
        for (const scale2 of [-1, 1])
        {
            const [tx, ty] = moved([scale2 * (width / 2 - 0.02), height / 2 - 0.02, 0], [x, y, 0], [0, 0, rz]);
            build.add({ geo: rbox({ width: 0.11, height: 0.035, depth: 0.004, radius: 0.002 }), color: 0xF1E7C8, x: tx, y: ty, z: 0.006, rot: [0, 0, rz - scale2 * 0.75] });
            const [kx, ky] = moved([scale2 * (width / 2 - 0.035), -height / 2 + 0.035, 0], [x, y, 0], [0, 0, rz]);
            build.add({ geo: K.dot, color: 0xE0392B, x: kx, y: ky, z: 0.006, rot: null, scale: [0.016, 0.016, 0.01] });
        }
    }

    return build;
}

export function flyerSheet({ width = 0.2, distance = 0.28, time = 0.01, ink = 0x2EC4B6 }: { width?: number; distance?: number; time?: number; ink?: number } = {})
{
    return new Build()
        .add({ geo: rbox({ width, height: time, depth: distance, radius: Math.min(0.004, time / 2) }), color: 0xFFFFFF, x: 0, y: 0, z: 0 })
        .add({ geo: rbox({ width: width - 0.02, height: 0.003, depth: 0.06, radius: 0.0015 }), color: ink, x: 0, y: time / 2, z: -distance / 2 + 0.05 })
        .add({ geo: K.dot, color: 0x355C9E, x: 0, y: time / 2, z: 0.01, rot: null, scale: [0.05, 0.003, 0.028] })
        .add({ geo: rbox({ width: width - 0.06, height: 0.003, depth: 0.012, radius: 0.001 }), color: 0xB8C4CC, x: 0, y: time / 2, z: 0.08 })
        .add({ geo: rbox({ width: width - 0.09, height: 0.003, depth: 0.012, radius: 0.001 }), color: 0xB8C4CC, x: 0, y: time / 2, z: 0.105 });
}

export function flyerStack()
{
    const build = new Build();

    for (let i = 0; i < FLYER_STACK_STEP_COUNT; i++)
    {
        put({ build, sub: flyerSheet({ width: 0.2, distance: 0.28, time: 0.014 }), x: (i % 2) * 0.006, y: -0.39 + i * 0.015, z: 0.05 - (i % 3) * 0.004, rx: 0, ry: (i % 2 - 0.5) * 0.04 });
    }

    return build;
}

export function radioCrate()
{
    const build = new Build();
    const wood  = 0x9C6644;
    const dark  = shade(wood, 0.62);
    const fine  = new Build();
    build.add({ geo: rbox({ width: 0.5, height: 0.37, depth: 0.4, radius: 0.01 }), color: dark, x: 0, y: 0.19, z: 0 });

    for (const y of [0.07, 0.2, 0.33])
    {
        for (const scale2 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.5, height: 0.1, depth: 0.025, radius: 0.008 }), color: wood, x: 0, y, z: scale2 * 0.2125 });
            build.add({ geo: rbox({ width: 0.025, height: 0.1, depth: 0.4, radius: 0.008 }), color: shade(wood, 0.94), x: scale2 * 0.2625, y, z: 0 });

            for (const entry of [-1, 1])
            {
                fine.add({ geo: K.dot, color: 0x3A2A20, x: entry * 0.2, y, z: scale2 * 0.226, rot: null, scale: 0.008 });
            }
        }
    }

    for (const sx of [-1, 1])
    {
        for (const sz of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.05, height: 0.4, depth: 0.05, radius: 0.012 }), color: shade(wood, 0.85), x: sx * 0.25, y: 0.2, z: sz * 0.2 });
        }
    }

    for (const [i, z] of [-0.15, 0, 0.15].entries())
    {
        build.add({ geo: rbox({ width: 0.55, height: 0.025, depth: 0.14, radius: 0.008 }), color: shade(wood, i % 2 ? 1.06 : 1), x: 0, y: 0.3875, z });
    }

    return { b: build, fine };
}

export function radioSet()
{
    const build = new Build();
    const fine  = new Build();
    const red   = 0xC0392B;
    const cy    = 0.18;
    const fz    = 0.131;
    build.add({ geo: rbox({ width: 0.62, height: 0.36, depth: 0.26, radius: 0.06 }), color: red, x: 0, y: cy, z: 0 });
    build.add({ geo: rbox({ width: 0.6, height: 0.03, depth: 0.24, radius: 0.012 }), color: shade(red, 0.72), x: 0, y: 0.015, z: 0 });
    frame({ build: fine, color: CHROME, x: 0, y: cy, z: 0.134, width: 0.55, height: 0.29, time: 0.025, depth: 0.018, radius: 0.006 });
    // the speaker: a chrome ring and grille bars over the painted one
    const sx = -0.129;
    const sr = 0.112;
    fine.add({ geo: BAND, color: CHROME, x: sx, y: cy, z: 0.134, rot: null, scale: [sr, sr, 0.12] });

    for (const dy of [-0.06, -0.03, 0, 0.03, 0.06])
    {
        const half = Math.sqrt(sr * sr - dy * dy) - 0.006;
        fine.add({ geo: tube({ top: 0.0045, bottom: 0.0045, height: half * 2, sides: 5 }), color: CHROME, x: sx, y: cy + dy, z: 0.136, rot: [0, 0, Math.PI / 2] });
    }

    addPlace();

    function addPlace()
    {
        for (const x of [0.056, 0.179])
        {
            knob({ build: fine, color: 0x5B3424, x, y: cy - 0.066, z: fz, radius: 0.032 });
        }

        // the handle, arched over the top on two mounts
        build.add({ geo: ARCH, color: INK, x: 0, y: 0.36, z: 0, rot: null, scale: [0.16, 0.12, 0.2] });

        for (const scale2 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.05, height: 0.03, depth: 0.06, radius: 0.01 }), color: shade(INK, 1.4), x: scale2 * 0.16, y: 0.365, z: 0 });
        }

        // the antenna, in three sections from a ball joint
        const at: V3  = [0.143, 0.37, 0];
        const dir: V3 = [Math.sin(0.4), Math.cos(0.4), 0];
        const place   = (time: number): V3 => [at[0] + dir[0] * time, at[1] + dir[1] * time, 0];
        fine.add({ geo: K.ball, color: CHROME, x: at[0], y: at[1], z: at[2], rot: null, scale: 0.022 });

        for (const [t0, t1, radius] of [[0, 0.2, 0.011], [0.19, 0.36, 0.008], [0.35, 0.5, 0.0055]])
        {
            rod({ build: fine, radius, color: 0xB8C4CC, v3: place(t0), z: place(t1) });
        }

        fine.add({ geo: K.ball, color: 0xB8C4CC, ...positionAt(place(0.5)), rot: null, scale: 0.014 });
    }

    return { b: build, fine };
}

export function bigPhone()
{
    const build = new Build();
    const fine  = new Build();
    const body  = INK;
    const stand = NAVY;
    build.add({ geo: rbox({ width: 0.5, height: 0.05, depth: 0.32, radius: 0.02 }), color: stand, x: 0, y: 0.03, z: 0 });

    for (const sx of [-1, 1])
    {
        for (const sz of [-1, 1])
        {
            fine.add({ geo: K.dome, color: RUBBER, x: sx * 0.21, y: 0, z: sz * 0.12, rot: [Math.PI, 0, 0], scale: [0.03, 0.012, 0.03] });
        }
    }

    build.add({ geo: K.dome, color: stand, x: 0, y: 0.055, z: 0, rot: null, scale: [0.08, 0.04, 0.08] });
    build.add({ geo: tube({ top: 0.035, bottom: 0.04, height: 0.52, sides: 10 }), color: stand, x: 0, y: 0.31, z: 0 });
    build.add({ geo: tube({ top: 0.05, bottom: 0.05, height: 0.04, sides: 10 }), color: shade(stand, 1.3), x: 0, y: 0.33, z: 0 });
    // the cradle: a tray under the phone with a lip front and back
    build.add({ geo: rbox({ width: 0.42, height: 0.03, depth: 0.1, radius: 0.012 }), color: stand, x: 0, y: 0.56, z: 0 });

    addFine5();

    function addFine5()
    {
        for (const scale2 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.36, height: 0.06, depth: 0.016, radius: 0.006 }), color: stand, x: 0, y: 0.585, z: scale2 * 0.04 });
        }

        // the phone
        build.add({ geo: rbox({ width: 0.64, height: 1.12, depth: 0.06, radius: 0.05 }), color: body, x: 0, y: 1.12, z: 0 });
        fine.add({ geo: K.dot, color: SLATE, x: -0.1, y: 1.65, z: 0.031, rot: null, scale: [0.014, 0.014, 0.004] });
        fine.add({ geo: rbox({ width: 0.12, height: 0.012, depth: 0.004, radius: 0.002 }), color: SLATE, x: 0, y: 1.65, z: 0.031 });
        fine.add({ geo: rbox({ width: 0.16, height: 0.014, depth: 0.004, radius: 0.002 }), color: 0x56636F, x: 0, y: 0.59, z: 0.031 });

        for (const [x, y, height] of [[0.322, 1.4, 0.12], [-0.322, 1.43, 0.08], [-0.322, 1.32, 0.08]])
        {
            fine.add({ geo: rbox({ width: 0.012, height, depth: 0.026, radius: 0.005 }), color: SLATE, x, y, z: 0 });
        }

        fine.add({ geo: rbox({ width: 0.17, height: 0.17, depth: 0.02, radius: 0.03 }), color: SLATE, x: -0.17, y: 1.5, z: -0.035 });

        for (const [x, y] of [[-0.21, 1.54], [-0.21, 1.46], [-0.13, 1.54]])
        {
            fine.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.012, sides: 12 }), color: RUBBER, x, y, z: -0.047, rot: [Math.PI / 2, 0, 0] });
        }
    }

    return { b: build, fine };
}

export const phoneSnow = () => new Build().add({ geo: rbox({ width: 0.58, height: 0.03, depth: 0.06, radius: 0.012 }), color: SNOW, x: 0, y: 1.69, z: 0 });

export function billboardFrame()
{
    const build = new Build();
    const fine  = new Build();
    const wood  = 0x6B4A35;
    const cy    = 2.05;
    build.add({ geo: rbox({ width: 2.85, height: 1.5, depth: 0.06, radius: 0.02 }), color: CREAM, x: 0, y: cy, z: 0 });
    frame({ build, color: shade(CREAM, 0.9), x: 0, y: cy, z: 0.05, width: 2.68, height: 1.34, time: 0.08, depth: 0.04, radius: 0.012 });

    for (const x of [-1.38, 0, 1.38])
    {
        for (const y of [cy - 0.715, cy + 0.715])
        {
            fine.add({ geo: K.dot, color: STEEL, x, y, z: 0.072, rot: null, scale: [0.018, 0.018, 0.008] });
        }
    }

    addFine4();

    function addFine4()
    {
        for (const y of [cy - 0.4, cy, cy + 0.4])
        {
            for (const x of [-1.38, 1.38])
            {
                fine.add({ geo: K.dot, color: STEEL, x, y, z: 0.072, rot: null, scale: [0.018, 0.018, 0.008] });
            }
        }

        for (const y of [1.55, 2.55])
        {
            build.add({ geo: rbox({ width: 2.8, height: 0.08, depth: 0.05, radius: 0.015 }), color: shade(wood, 0.8), x: 0, y, z: -0.055 });
        }

        for (const scale2 of [-1, 1])
        {
            build.add({ geo: tube({ top: 0.055, bottom: 0.065, height: 2.6, sides: 8 }), color: wood, x: scale2 * 1.15, y: 1.3, z: -0.1 });
            build.add({ geo: rbox({ width: 0.24, height: 0.12, depth: 0.24, radius: 0.03 }), color: 0x9AA5AE, x: scale2 * 1.15, y: 0.06, z: -0.1 });
            fine.add({ geo: rbox({ width: 0.16, height: 0.06, depth: 0.16, radius: 0.012 }), color: STEEL, x: scale2 * 1.15, y: 0.15, z: -0.1 });
            // a lamp on an arm over the top, its hood where the plain one was
            build.add({ geo: tube({ top: 0.018, bottom: 0.018, height: 0.12, sides: 6 }), color: INK, x: scale2 * 0.7, y: 2.86, z: -0.02 });
            rod({ build, radius: 0.016, color: INK, v3: [scale2 * 0.7, 2.92, -0.02], z: [scale2 * 0.7, 2.9, 0.19] });
            build.add({ geo: rbox({ width: 0.22, height: 0.07, depth: 0.14, radius: 0.025 }), color: NAVY, x: scale2 * 0.7, y: 2.85, z: 0.22, rot: [0.5, 0, 0] });
            fine.add({ geo: rbox({ width: 0.17, height: 0.01, depth: 0.09, radius: 0.004 }), color: 0xFFF4D0, ...positionAt(moved([0, -0.036, 0], [scale2 * 0.7, 2.85, 0.22], [0.5, 0, 0])), rot: [0.5, 0, 0] });
        }
    }

    // a cross of timbers between the posts
    rod({ build, radius: 0.03, color: shade(wood, 0.9), v3: [-1.12, 0.25, -0.13], z: [1.12, 1.2, -0.13] });
    rod({ build, radius: 0.03, color: shade(wood, 0.9), v3: [1.12, 0.25, -0.16], z: [-1.12, 1.2, -0.16] });
    build.add({ geo: rbox({ width: 2.3, height: 0.06, depth: 0.05, radius: 0.015 }), color: shade(wood, 0.9), x: 0, y: 1.24, z: -0.12 });

    return { b: build, fine };
}

export function billboardSnow()
{
    const build = new Build().add({ geo: rbox({ width: 2.85, height: 0.05, depth: 0.09, radius: 0.02 }), color: SNOW, x: 0, y: 2.825, z: 0 });

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.2, height: 0.03, depth: 0.12, radius: 0.012 }), color: SNOW, x: scale2 * 0.7, y: 2.9, z: 0.2, rot: [0.5, 0, 0] });
    }

    return build;
}

export function newsBox()
{
    const build = new Build();
    const fine  = new Build();
    const blue  = 0x2F6FD0;
    const rim   = shade(blue, 0.62);
    build.add({ geo: rbox({ width: 0.56, height: 0.84, depth: 0.46, radius: 0.04 }), color: blue, x: 0, y: 0.58, z: 0 });
    build.add({ geo: rbox({ width: 0.58, height: 0.04, depth: 0.48, radius: 0.015 }), color: rim, x: 0, y: 0.18, z: 0 });
    frame({ build, color: rim, x: 0, y: 0.66, z: 0.24, width: 0.41, height: 0.49, time: 0.035, depth: 0.022, radius: 0.008 });
    fine.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.44, sides: 8 }), color: CHROME, x: 0, y: 0.945, z: 0.245, rot: [0, 0, Math.PI / 2] });
    fine.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.16, sides: 8 }), color: CHROME, x: 0, y: 0.36, z: 0.268, rot: [0, 0, Math.PI / 2] });

    addFine3();

    function addFine3()
    {
        for (const scale2 of [-1, 1])
        {
            fine.add({ geo: rbox({ width: 0.02, height: 0.02, depth: 0.04, radius: 0.006 }), color: CHROME, x: scale2 * 0.07, y: 0.36, z: 0.25 });
        }

        build.add({ geo: rbox({ width: 0.3, height: 0.05, depth: 0.012, radius: 0.006 }), color: NAVY, x: 0, y: 0.3, z: 0.232 });
        fine.add({ geo: rbox({ width: 0.24, height: 0.012, depth: 0.004, radius: 0.002 }), color: RUBBER, x: 0, y: 0.3, z: 0.239 });

        for (const x of [-0.2, 0.2])
        {
            for (const z of [-0.15, 0.15])
            {
                build.add({ geo: tube({ top: 0.025, bottom: 0.03, height: 0.16, sides: 8 }), color: SLATE, x, y: 0.08, z });
                build.add({ geo: rbox({ width: 0.08, height: 0.015, depth: 0.08, radius: 0.006 }), color: SLATE, x, y: 0.0075, z });
            }
        }
    }

    build.add({ geo: rbox({ width: 0.42, height: 0.06, depth: 0.32, radius: 0.02 }), color: CREAM, x: 0, y: 1.03, z: 0.02 });
    fine.add({ geo: rbox({ width: 0.1, height: 0.012, depth: 0.06, radius: 0.004 }), color: CHROME, x: 0.1, y: 1.066, z: 0.05 });
    fine.add({ geo: rbox({ width: 0.012, height: 0.006, depth: 0.04, radius: 0.002 }), color: RUBBER, x: 0.1, y: 1.072, z: 0.05 });
    fine.add({ geo: rbox({ width: 0.14, height: 0.035, depth: 0.004, radius: 0.002 }), color: GOLD, x: -0.08, y: 1.03, z: 0.181 });

    return { b: build, fine };
}

export const newsSnow = () => new Build()
    .add({ geo: rbox({ width: 0.54, height: 0.03, depth: 0.44, radius: 0.015 }), color: SNOW, x: 0, y: 1.01, z: 0 })
    .add({ geo: rbox({ width: 0.4, height: 0.03, depth: 0.3, radius: 0.015 }), color: SNOW, x: 0, y: 1.072, z: 0.02 });

export function bigTV()
{
    const build = new Build();
    const fine  = new Build();
    const cy    = 1.6;
    build.add({ geo: rbox({ width: 2.0, height: 1.18, depth: 0.1, radius: 0.04 }), color: INK, x: 0, y: cy, z: 0 });
    frame({ build: fine, color: SLATE, x: 0, y: cy, z: 0.054, width: 1.85, height: 1.03, time: 0.02, depth: 0.012, radius: 0.004 });
    fine.add({ geo: rbox({ width: 0.14, height: 0.024, depth: 0.006, radius: 0.003 }), color: STEEL, x: 0, y: 1.045, z: 0.052 });
    fine.add({ geo: K.dot, color: 0x49C25B, x: 0.88, y: 1.045, z: 0.052, rot: null, scale: [0.011, 0.011, 0.005] });
    build.add({ geo: rbox({ width: 1.2, height: 0.7, depth: 0.12, radius: 0.05 }), color: shade(INK, 1.15), x: 0, y: cy, z: -0.1 });

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.08, height: 1.1, depth: 0.08, radius: 0.02 }), color: SLATE, x: scale2 * 0.7, y: 0.55, z: 0 });
        build.add({ geo: rbox({ width: 0.12, height: 0.12, depth: 0.12, radius: 0.02 }), color: shade(SLATE, 0.8), x: scale2 * 0.7, y: 1.02, z: 0 });

        for (const y of [0.99, 1.05])
        {
            fine.add({ geo: K.dot, color: STEEL, x: scale2 * 0.7, y, z: 0.061, rot: null, scale: [0.012, 0.012, 0.006] });
        }

        build.add({ geo: rbox({ width: 0.12, height: 0.06, depth: 0.5, radius: 0.025 }), color: SLATE, x: scale2 * 0.7, y: 0.03, z: 0 });

        for (const z of [-1, 1])
        {
            fine.add({ geo: K.dome, color: RUBBER, x: scale2 * 0.7, y: 0, z: z * 0.24, rot: null, scale: [0.05, 0.03, 0.03] });
        }
    }

    // the power cable, from the back of the set down to a box on the ground
    const cable = new CatmullRomCurve3([[0.45, 1.3, -0.16], [0.62, 1.05, -0.12], [0.76, 0.5, -0.08], [0.8, 0.04, -0.2], [1.15, 0.02, -0.35]]
        .map(point => new Vector3(...point)));
    fine.add({ geo: new TubeGeometry(cable, 16, 0.014, 5), color: RUBBER, x: 0, y: 0, z: 0 });
    fine.add({ geo: rbox({ width: 0.12, height: 0.07, depth: 0.09, radius: 0.02 }), color: 0x56636F, x: 1.22, y: 0.035, z: -0.36 });

    return { b: build, fine };
}

export const tvSnow = () => new Build().add({ geo: rbox({ width: 1.98, height: 0.035, depth: 0.1, radius: 0.015 }), color: SNOW, x: 0, y: 2.205, z: 0 });

export function bloggerCamera()
{
    const build = new Build();
    const fine  = new Build();
    build.add({ geo: rbox({ width: 0.28, height: 0.18, depth: 0.12, radius: 0.03 }), color: INK, x: 0, y: 1.06, z: 0.36 });
    build.add({ geo: rbox({ width: 0.07, height: 0.17, depth: 0.15, radius: 0.03 }), color: shade(INK, 0.75), x: 0.115, y: 1.055, z: 0.37 });
    build.add({ geo: rbox({ width: 0.1, height: 0.06, depth: 0.09, radius: 0.02 }), color: INK, x: 0, y: 1.165, z: 0.35 });
    build.add({ geo: rbox({ width: 0.08, height: 0.06, depth: 0.06, radius: 0.015 }), color: SLATE, x: -0.085, y: 1.185, z: 0.36 });
    fine.add({ geo: rbox({ width: 0.064, height: 0.036, depth: 0.006, radius: 0.003 }), color: 0xEEF4F8, x: -0.085, y: 1.19, z: 0.392 });
    fine.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.016, sides: 10 }), color: SLATE, x: 0.08, y: 1.158, z: 0.34 });
    fine.add({ geo: tube({ top: 0.012, bottom: 0.012, height: 0.012, sides: 8 }), color: CHROME, x: 0.115, y: 1.152, z: 0.4 });
    build.add({ geo: tube({ top: 0.058, bottom: 0.062, height: 0.1, sides: 14 }), color: SLATE, x: 0.04, y: 1.05, z: 0.45, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: tube({ top: 0.066, bottom: 0.066, height: 0.03, sides: 14 }), color: INK, x: 0.04, y: 1.05, z: 0.43, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: tube({ top: 0.063, bottom: 0.063, height: 0.012, sides: 14 }), color: CHROME, x: 0.04, y: 1.05, z: 0.497, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: tube({ top: 0.045, bottom: 0.045, height: 0.006, sides: 14 }), color: GLASS, x: 0.04, y: 1.05, z: 0.502, rot: [Math.PI / 2, 0, 0] });
    fine.add({ geo: K.dot, color: 0xBFD8EA, x: 0.025, y: 1.065, z: 0.505, rot: null, scale: [0.01, 0.01, 0.003] });

    return { b: build, fine };
}
// ======================= the restaurant (stage 2) =======================

export function aFrame()
{
    const build = new Build();
    const fine  = new Build();
    const wood  = 0x8A5A3B;
    const chalk = 0x2D3B36;

    addBoard();

    function addBoard()
    {
        for (const scale2 of [-1, 1])
        {
            const board = new Build();
            const bits  = new Build();
            board.add({ geo: rbox({ width: 0.72, height: 1.04, depth: 0.04, radius: 0.012 }), color: shade(wood, 0.9), x: 0, y: 0, z: 0 });
            // the frame stands out on the board's outer face, round the painted chalkboard
            const z = scale2 * 0.0375;
            board.add({ geo: rbox({ width: 0.72, height: 0.084, depth: 0.035, radius: 0.012 }), color: wood, x: 0, y: 0.478, z });
            board.add({ geo: rbox({ width: 0.72, height: 0.106, depth: 0.035, radius: 0.012 }), color: wood, x: 0, y: -0.467, z });

            for (const x of [-1, 1])
            {
                board.add({ geo: rbox({ width: 0.065, height: 0.86, depth: 0.035, radius: 0.012 }), color: wood, x: x * 0.3275, y: 0.011, z });
            }

            if (scale2 < 0)
            {
                board.add({ geo: rbox({ width: 0.6, height: 0.86, depth: 0.01, radius: 0.003 }), color: chalk, x: 0, y: 0.011, z: -0.03 });
            }
            else
            {
                board.add({ geo: rbox({ width: 0.6, height: 0.022, depth: 0.06, radius: 0.008 }), color: shade(wood, 0.85), x: 0, y: -0.425, z: 0.08 });
                bits.add({ geo: tube({ top: 0.008, bottom: 0.008, height: 0.07, sides: 6 }), color: 0xF4F1E8, x: -0.12, y: -0.403, z: 0.085, rot: [0, 0, Math.PI / 2] });
                bits.add({ geo: tube({ top: 0.008, bottom: 0.008, height: 0.05, sides: 6 }), color: 0xF7B3C4, x: 0.05, y: -0.403, z: 0.08, rot: [0, 0.4, Math.PI / 2] });
            }

            put({ build, sub: board, x: 0, y: 0.52, z: scale2 * 0.14, rx: -scale2 * 0.2 });
            put({ build: fine, sub: bits, x: 0, y: 0.52, z: scale2 * 0.14, rx: -scale2 * 0.2 });
        }
    }

    build.add({ geo: tube({ top: 0.022, bottom: 0.022, height: 0.74, sides: 8 }), color: shade(wood, 0.75), x: 0, y: 1.03, z: 0, rot: [0, 0, Math.PI / 2] });

    for (const x of [-0.25, 0.25])
    {
        fine.add({ geo: rbox({ width: 0.06, height: 0.05, depth: 0.09, radius: 0.01 }), color: 0xC99A22, x, y: 1.025, z: 0 });
    }

    for (const x of [-0.33, 0.33])
    {
        rod({ build: fine, radius: 0.006, color: STEEL, v3: [x, 0.3, -0.165], z: [x, 0.3, 0.165], sides: 5 });
    }

    return { b: build, fine };
}

export const aFrameSnow = () => new Build().add({ geo: rbox({ width: 0.74, height: 0.05, depth: 0.13, radius: 0.022 }), color: SNOW, x: 0, y: 1.06, z: 0 });

export function positionAt([x, y, z]: number[])
{
    return { x, y, z };
}
