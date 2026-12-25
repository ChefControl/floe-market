import { Euler, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import { Build, quietly, rbox, shade, tube } from './kit';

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

// ======================= the restaurant (stage 2) =======================

export function aFrame()
{
    const build = new Build();
    const fine  = new Build();
    const wood  = 0x8A5A3B;
    const chalk = 0x2D3B36;

    addBoard();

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
}

export const aFrameSnow = () => new Build().add({ geo: rbox({ width: 0.74, height: 0.05, depth: 0.13, radius: 0.022 }), color: SNOW, x: 0, y: 1.06, z: 0 });

export function positionAt([x, y, z]: number[])
{
    return { x, y, z };
}
