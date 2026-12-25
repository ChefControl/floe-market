import { Build, rbox } from './kit';

const ROAD_Z_LIMIT = 64;
const SNOW         = 0xFFFFFF;

export function road(len: number, half: number, gaps: number[])
{
    const build = new Build();
    const snow  = new Build();
    const tar   = 0x6B7785;
    const kerb  = 0xB4BEC8;
    build.add({ geo: rbox({ width: half * 2, height: 0.04, depth: len, radius: 0.015 }), color: tar, x: 0, y: -0.015, z: 0 });

    for (let z = -64; z < ROAD_Z_LIMIT; z += 2.2)
    {
        build.add({ geo: rbox({ width: 0.12, height: 0.012, depth: 0.9, radius: 0.005 }), color: 0xE8EEF2, x: 0, y: 0.007, z });
    }

    // stretches between the crossings
    const cuts = [-len / 2, ...gaps.flatMap(gap => [gap - 0.85, gap + 0.85]), len / 2];

    for (let index = 0; index + 1 < cuts.length; index += 2)
    {
        const z0   = cuts[index];
        const z1   = cuts[index + 1];
        const left = z1 - z0;
        const zm   = (z0 + z1) / 2;

        for (const scale2 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.14, height: 0.06, depth: left, radius: 0.025 }), color: kerb, x: scale2 * (half - 0.07), y: 0.02, z: zm });
            build.add({ geo: rbox({ width: 0.05, height: 0.008, depth: left, radius: 0.003 }), color: 0xE8EEF2, x: scale2 * (half - 0.26), y: 0.006, z: zm });
            snow.add({ geo: rbox({ width: 0.22, height: 0.05, depth: left - 0.2, radius: 0.025 }), color: SNOW, x: scale2 * (half - 0.1), y: 0.05, z: zm });
        }
    }

    return { road: build, snow };
}

export function pathEdging({ x0, x1, half, y }: { x0: number; x1: number; half: number; y: number })
{
    const build  = new Build();
    const count2 = Math.max(1, Math.round((x1 - x0) / 0.55));
    const left   = (x1 - x0) / count2;

    for (const scale2 of [-1, 1])
    {
        for (let i = 0; i < count2; i++)
        {
            build.add({ geo:   rbox({ width: +(left - 0.04).toFixed(3), height: y + 0.03, depth: 0.1, radius: 0.03 }), color: (i + (scale2 > 0 ? 1 : 0)) % 2 ? 0xB9B2A8 : 0xA9A298,
                x:     x0 + (i + 0.5) * left, y:     (y + 0.03) / 2 - 0.02, z:     scale2 * (half + 0.05) });
        }
    }

    return build;
}
