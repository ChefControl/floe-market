import { Color, Mesh, MeshLambertMaterial } from 'three';
import { backdrop, ACROSS, DASH, evenly, facets, footR, FROM, HILL_DEPTH, JOIN, onHills, pave, ridge, ringAt, ringDir, ROUND, smooth, TO, waves } from './landscape';
import { C } from './palette';
import { PAL, seasonal } from './season';

const tmp = new Color();

export function addMountains()
{
    const pos: number[] = [];
    const col: number[] = [];
    const snow          = new Color(C.ice);
    const near          = new Color(C.steel);
    const far           = new Color(C.steel).lerp(snow, 0.45);
    const tintOf        = (rock: Color) => (factor: number, count2: number) => tmp.copy(rock).lerp(snow, smooth(0.58, 0.74, factor + 0.07 * Math.sin(count2 * 0.011)));
    ridge({ pos, col, seg: 150, callback: first2 => 127 + waves(first2, [[5, 3, 0.4]]), callback2: first2 => 30 + waves(first2, [[8, 4, 2.6], [5, 9, 0.2], [3, 21, 4.0], [2, 37, 1.1]]), depth: 24, tint: tintOf(far) });
    // (the near row stands back from the hills by the width of the valley the road runs in)
    ridge({ pos, col, seg: 170, callback: first2 => footR(first2) + HILL_DEPTH + 4.8 + 20, callback2: first2 => 18 + waves(first2, [[6, 6, 0.9], [3.5, 13, 3.3], [2.5, 27, 1.7], [1.5, 43, 0.3]]), depth: 20, tint: tintOf(near) });
    // the road behind the hills, from where the roads' north ends join it round to where their south ends do
    const ring: [number, number][] = [];

    for (let angle2 = -JOIN; angle2 < JOIN; angle2 += 0.5)
    {
        ring.push(ringAt(angle2));
    }

    ring.push(ringAt(JOIN));
    pave({ pos, col, line: evenly(ring, DASH), dx: 0, startDir: ringDir(-JOIN), endDir: ringDir(JOIN) });
    backdrop.peaks.add(new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true })));
}

export function addHills()
{
    const pos: number[] = [];
    const col: number[] = [];

    const corner = (i: number, j: number) =>
    {
        // (pushed about a little off the grid, but for the foot and the far side)
        const inner = j > 0 && j < ACROSS ? 1 : 0;
        const first = FROM + (TO - FROM) * i / ROUND + inner * 0.55 * Math.sin(j * 1.9 + i * 0.83);
        const time2 = j / ACROSS + inner * 0.03 * Math.sin(i * 1.3 + j);
        const shade = j === 0 ? 0.94 : 0.86 + 0.07 * (1 + Math.sin(i * 0.9 + j * 2.3));

        return { at: onHills(first, time2), shade };
    };

    const addCorner = () =>
    {
        for (let i = 0; i < ROUND; i++)
        {
            for (let j = 0; j < ACROSS; j++)
            {
                const first    = corner(i, j);
                const second   = corner(i + 1, j);
                const color2   = corner(i, j + 1);
                const distance = corner(i + 1, j + 1);

                for (const value of (i + j) % 2 ? [first, second, color2, color2, second, distance] : [first, second, distance, first, distance, color2])
                {
                    pos.push(...value.at);
                    col.push(value.shade, value.shade, value.shade);
                }
            }
        }
    };

    addCorner();

    const mat = seasonal(PAL.ground);
    mat.vertexColors = true;
    backdrop.hills.add(new Mesh(facets(pos, col), mat));
}
