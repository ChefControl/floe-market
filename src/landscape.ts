import { ROAD_HALF } from './ecs/marketPlan';
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import { apart, dice, shade } from './kit';
import { BAY } from './layout';
import type { Swatch } from './season';

const ROAD_ON_LINE_PTS_COUNT                   = 6;
const LANE_ROLL_THRESHOLD                      = 0.5;
const WEAR_FROM_THRESHOLD                      = 2.5;
const WEAR_FROM_THRESHOLD_2                    = 10.5;
const WEAR_KIND_THRESHOLD                      = 0.55;
const WEAR_ROLL_THRESHOLD                      = 0.6;
const WEAR_STEP_COUNT                          = 4;
export const BACKDROP_Y_THRESHOLD              = 0.5;
export const TRI_COL_COUNT                     = 3;
export const BACKDROP_STEP_COUNT               = 11;
export const ANGLE_STEP_COUNT                  = 46;
export const PLACE_BERGS_FACTOR_THRESHOLD      = 0.01;
export const BACKDROP_NIGHT_FACTOR_THRESHOLD   = 0.5;
export const BACKDROP_NIGHT_FACTOR_THRESHOLD_2 = 0.99;
const MID                                      = { x: 0, z: 8 };
export const FROM                              = -92;
export const TO                                = 202;
const ROADS_X                                  = 12;
const ROAD_GAP                                 = 5;

export const GULLS = [
    { x: -10, z: -25, r: 7, y: 9.5, turn: 19, at: 0 }, { x: -25, z: -35, r: 9, y: 11.5, turn: -24, at: 2.1 },
    { x: 1, z: -37, r: 6, y: 8.5, turn: 16, at: 4.0 }, { x: -41, z: -23, r: 8, y: 10.5, turn: -21, at: 5.2 },
];
// The sailboats are out in summer only.
export const SUMMER: Swatch = [0, 0, 1, 0];
export const PARKED         = 400;

// Each part in a group of its own, so each can be shown or hidden. (The road behind the hills is in the mountains' mesh.)
export const backdrop = apart(() => ({
    sky:    new Group(), hills:  new Group(), pines:  new Group(), peaks:  new Group(), town:   new Group(), bergs:  new Group(), boats:  new Group(),
    clouds: new Group(), gulls:  new Group(),
}), dice(0xBAC4C));

export const smooth = (first: number, second: number, x: number) =>
{
    const factor = Math.max(0, Math.min(1, (x - first) / (second - first)));

    return factor * factor * (3 - 2 * factor);
};

export const rad = (deg: number) => deg * Math.PI / 180;

export const waves = (first: number, list: [amp: number, freq: number, phase: number][]) =>
    list.reduce((total, [amp, item, ph]) => total + amp * Math.sin(rad(first) * item + ph), 0);
const ends   = (first: number) => smooth(FROM, FROM + 14, first) * smooth(TO, TO - 14, first);
const stands = (first: number, x: number) =>
    ends(first) * smooth(ROAD_GAP, ROAD_GAP + 9, Math.abs(x - ROADS_X)) * (first < -60 ? smooth(BAY.x1 - 0.5, BAY.x1 + 3.5, x) : 1);

export function facets(pos: number[], col?: number[])
{
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));

    if (col)
    {
        geometry.setAttribute('color', new Float32BufferAttribute(col, 3));
    }

    geometry.computeVertexNormals();

    return geometry;
}

export const footR      = (first: number) => 50 + waves(first, [[3.5, 3, 1.1], [2, 7, 0.4]]);
export const HILL_DEPTH = 31;
export const ROUND      = 150;
export const ACROSS     = 7;
const ridgeH            = (first: number) => (6.2 + waves(first, [[2.2, 5, 0.3], [1.6, 11, 2.0], [1.0, 17, 4.1]])) * (1 + 0.7 * smooth(120, 180, first));
const crestAt           = (first: number) => 0.5 + 0.09 * Math.sin(rad(first) * 5 + 0.8);
const bump              = (x: number) => Math.exp(-x * x);

function hillY(first: number, time2: number)
{
    const front = Math.max(0, 1.5 + waves(first, [[1.5, 19, 0.6], [1.1, 31, 2.9]])) * bump((time2 - 0.17) / 0.1);
    const main  = ridgeH(first) * bump((time2 - crestAt(first)) / 0.27);
    const back  = 0.55 * ridgeH(first + 9) * bump((time2 - 0.86) / 0.1);

    return (front + main + back) * smooth(0, 0.07, time2) * smooth(1, 0.93, time2);
}

export function onHills(first: number, time2: number): [number, number, number]
{
    const radius = footR(first) + time2 * HILL_DEPTH;
    const x      = MID.x + Math.cos(rad(first)) * radius;

    return [x, hillY(first, time2) * stands(first, x) - 0.05, MID.z + Math.sin(rad(first)) * radius];
}

export function ridge({ pos, col, seg, callback, callback2, depth, tint }: { pos: number[]; col: number[]; seg: number; callback: (first: number) => number; callback2: (first: number) => number; depth: number; tint: (factor: number, count2: number) => Color })
{
    const rows = (first: number, i: number) =>
    {
        const right  = callback(first);
        const cos    = Math.cos(rad(first));
        const sin    = Math.sin(rad(first));
        const height = callback2(first) * ends(first);
        // (foot, lower and upper shoulder, crest, back), each [distance out, height], the shoulders in and out by turns
        const widthAt = (count2: number) => Math.sin(i * 1.7 + count2 * 2.3);

        return [[right - depth, -0.05], [right - depth * (0.62 + 0.08 * widthAt(1)), height * (0.34 + 0.1 * widthAt(2))], [right - depth * (0.28 + 0.07 * widthAt(3)), height * (0.7 + 0.08 * widthAt(4))], [right, height],
            [right + depth * 0.6, height * 0.35], [right + depth * 1.1, -0.05]].map(([distance, y]) => [MID.x + cos * distance, y, MID.z + sin * distance] as const);
    };

    let prev = rows(FROM, 0);

    for (let i = 1; i <= seg; i++)
    {
        const first = FROM + (TO - FROM) * i / seg;
        const cur   = rows(first, i);

        for (let j = 0; j < prev.length - 1; j++)
        {
            const p0  = prev[j];
            const p1  = prev[j + 1];
            const c0  = cur[j];
            const c1  = cur[j + 1];
            const top = Math.max(prev[3][1], cur[3][1], 6);
            // (wound to face up and out towards MID; the diagonal the other way every other square)
            const tris = (i + j) % 2 ? [[p0, c0, p1], [p1, c0, c1]] : [[p0, c0, c1], [p0, c1, p1]];

            for (const tri2 of tris)
            {
                const color2 = tint((tri2[0][1] + tri2[1][1] + tri2[2][1]) / 3 / top, pos.length);

                for (const value of tri2)
                {
                    pos.push(...value);
                    col.push(color2.r, color2.g, color2.b);
                }
            }
        }

        prev = cur;
    }
}

const ringR         = (first: number) => footR(first) + HILL_DEPTH + 2.3;
export const ringAt = (first: number): [number, number] => [MID.x + Math.cos(rad(first)) * ringR(first), MID.z + Math.sin(rad(first)) * ringR(first)];
export const JOIN   = 62;
const ROAD_END      = 65;
const BEND          = 6;
const SWEEP         = 98;

function rounded(pts: [number, number][], rounds: number)
{
    for (let index2 = 0; index2 < rounds; index2++)
    {
        const out: [number, number][] = [pts[0]];

        for (let i = 0; i < pts.length - 1; i++)
        {
            const [ax, az] = pts[i];
            const [bx, bz] = pts[i + 1];
            out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
        }

        out.push(pts[pts.length - 1]);
        pts = out;
    }

    return pts;
}

export function evenly(pts: [number, number][], step: number)
{
    const out: [number, number][] = [pts[0]];
    let need                      = step;

    for (let i = 0; i < pts.length - 1; i++)
    {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const len      = Math.hypot(bx - ax, bz - az);
        let at         = need;

        for (; at <= len; at += step)
        {
            out.push([ax + (bx - ax) * at / len, az + (bz - az) * at / len]);
        }

        need = at - len;
    }

    const [lx, lz] = out[out.length - 1];
    const [ex, ez] = pts[pts.length - 1];

    // (the last stretch may come out short: the end itself takes the place of a point that falls just before it)
    if (Math.hypot(ex - lx, ez - lz) < step * 0.4 && out.length > 1)
    {
        out.pop();
    }

    out.push([ex, ez]);

    return out;
}

// A dash's length: a third of the 2.2 m from one of the roads' dashes to the next, so every third stretch is a dash.
export const DASH = 2.2 / 3;

export function pave({ pos, col, line, dx = 0, startDir, endDir }: { pos: number[]; col: number[]; line: [number, number][]; dx?: number; startDir?: [number, number]; endDir?: [number, number] })
{
    const tar   = new Color(0x6B7785);
    const kerb  = new Color(0xB4BEC8);
    const white = new Color(0xE8EEF2);
    const last  = line.length - 1;
    // each point's left-hand side, across the road
    const side = line.map((_, i) =>
    {
        const [ax, az] = line[Math.max(0, i - 1)];
        const [bx, bz] = line[Math.min(last, i + 1)];
        let tx         = bx - ax;
        let tz         = bz - az;

        if (i === 0 && startDir)
        {
            [tx, tz] = startDir;
        }

        if (i === last && endDir)
        {
            [tx, tz] = endDir;
        }

        const distance = Math.hypot(tx, tz) || 1;

        return [tz / distance, -tx / distance];
    });

    const strip = ({ index: i, offset: j, first, second, y, color: color2 }: { index: number; offset: number; first: number; second: number; y: number; color: Color }) =>
    {
        const at = (factor: number, object: number) => [line[factor][0] + side[factor][0] * object - dx, y, line[factor][1] + side[factor][1] * object];
        const p0 = at(i, first);
        const p1 = at(i, second);
        const p2 = at(j, first);
        const p3 = at(j, second);

        // (each triangle wound to face up, whichever way the line runs or bends)
        for (const [progress, value, width] of [[p0, p2, p1], [p1, p2, p3]])
        {
            const up = (value[2] - progress[2]) * (width[0] - progress[0]) - (value[0] - progress[0]) * (width[2] - progress[2]) > 0;

            for (const other of up ? [progress, value, width] : [progress, width, value])
            {
                pos.push(...other);
                col.push(color2.r, color2.g, color2.b);
            }
        }
    };

    for (let i = 0; i < last; i++)
    {
        strip({ index: i, offset: i + 1, first: -ROAD_HALF, second: ROAD_HALF, y: 0, color: tar });

        for (const sd of [-1, 1])
        {
            strip({ index: i, offset: i + 1, first: sd * (ROAD_HALF - 0.14), second: sd * ROAD_HALF, y: 0.006, color: kerb });
            strip({ index: i, offset: i + 1, first: sd * (ROAD_HALF - 0.29), second: sd * (ROAD_HALF - 0.23), y: 0.006, color: white });
        }

        if (i % 3 === 1)
        {
            strip({ index: i, offset: i + 1, first: -0.06, second: 0.06, y: 0.01, color: white });
        }
    }
}

export function ringDir(first: number): [number, number]
{
    const [ax, az] = ringAt(first - 0.2);
    const [bx, bz] = ringAt(first + 0.2);

    return [bx - ax, bz - az];
}

function roadOnLine(x: number, scale: -1 | 1)
{
    const end = (zc: number, time2: number): [number, number] => [x + BEND * (1 - Math.cos(time2)), scale * (zc + BEND * Math.sin(time2))];
    // how far straight on before the bend, so the bend comes out on the road behind the hills
    let zc   = ROAD_END;
    let best = Infinity;

    for (let z = ROAD_END; z < ROAD_END + 40; z += 0.1)
    {
        const [ex, ez] = end(z, rad(SWEEP));
        const off      = Math.abs(Math.hypot(ex - MID.x, ez - MID.z) - ringR(Math.atan2(ez - MID.z, ex - MID.x) * 180 / Math.PI));

        if (off < best)
        {
            best = off;
            zc = z;
        }
    }

    const pts: [number, number][] = [];

    for (let z = ROAD_END; z < zc; z += 2)
    {
        pts.push([x, scale * z]);
    }

    for (let index2 = 0; index2 <= ROAD_ON_LINE_PTS_COUNT; index2++)
    {
        pts.push(end(zc, rad(SWEEP * index2 / 6)));
    }

    const [lx, lz] = pts[pts.length - 1];
    const from     = Math.abs(Math.atan2(lz - MID.z, lx - MID.x) * 180 / Math.PI) - 4;

    for (let angle = from; angle > JOIN; angle -= 3)
    {
        pts.push(ringAt(scale * angle));
    }

    pts.push(ringAt(scale * JOIN));

    return evenly(rounded(pts, 3), DASH);
}

function wear(pos: number[], col: number[], roll: () => number)
{
    const tar    = 0x6B7785;
    const y      = 0.0075;
    const color2 = new Color();

    const quad = ({ x0, z0, x1, z1, x2, z2, x3, z3, colour }: { x0: number; z0: number; x1: number; z1: number; x2: number; z2: number; x3: number; z3: number; colour: number }) =>
    {
        color2.setHex(colour);

        // (corners round the patch; wound to face up)
        for (const [px, pz] of [[x0, z0], [x3, z3], [x1, z1], [x1, z1], [x3, z3], [x2, z2]])
        {
            pos.push(px, y, pz);
            col.push(color2.r, color2.g, color2.b);
        }
    };

    for (let z = -ROAD_END + 6; z < ROAD_END - 6; z += 9 + roll() * 7)
    {
        const lane = roll() < LANE_ROLL_THRESHOLD ? -1 : 1;
        const kind = roll();
        const from = z + roll() * 3;

        if (from > WEAR_FROM_THRESHOLD && from < WEAR_FROM_THRESHOLD_2)
        {
            continue;
        }

        const applyRoll = () =>
        {
            if (kind < WEAR_KIND_THRESHOLD)
            {
            // a mended patch: a rectangle in one lane, not quite square to the road
                const x0   = lane * (0.2 + roll() * 0.15);
                const x1   = lane * (0.78 + roll() * 0.17);
                const len  = 1.2 + roll() * 1.8;
                const skew = (roll() - 0.5) * 0.25;
                quad({ x0, z0: from, x1, z1: from + skew, x2: x1, z2: from + len + skew, x3: x0, z3: from + len, colour: shade(tar, roll() < WEAR_ROLL_THRESHOLD ? 0.83 : 1.1) });
            }
            else
            {
            // a crack: a thin dark line wandering across the lane
                let px = lane * 0.16;
                let pz = from;

                for (let index2 = 0; index2 < WEAR_STEP_COUNT; index2++)
                {
                    const nx = lane * (0.16 + (index2 + 1) * 0.2);
                    const nz = pz + (roll() - 0.5) * 0.7;
                    quad({ x0: px, z0: pz - 0.018, x1: nx, z1: nz - 0.018, x2: nx, z2: nz + 0.018, x3: px, z3: pz + 0.018, colour: shade(tar, 0.6) });
                    px = nx;
                    pz = nz;
                }
            }
        };

        applyRoll();
    }
}

export function roadOn(x: number)
{
    return apart(() =>
    {
        const pos: number[] = [];
        const col: number[] = [];

        for (const scale of [-1, 1] as const)
        {

            const [dx, dz] = ringDir(scale * JOIN);
            pave({ pos, col, line: roadOnLine(x, scale), dx: x, startDir: [0, scale], endDir: [-scale * dx, -scale * dz] });
        }

        wear(pos, col, dice(0x3EA20 + Math.round(x * 100)));
        // (a hair nearer the eye than it lies, so the wear shows on the road's own surface, a few millimetres under it)
        const mesh = new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
        mesh.name = 'roadOn';

        mesh.raycast = () =>
        {};

        return mesh;
    }, dice(0x40AD0 + Math.round(x * 100)));
}

// One geometry from many, positions and normals only, its facets flat.
export function merge(list: BufferGeometry[])
{
    const pos: number[] = [];
    const nrm: number[] = [];

    for (const g0 of list)
    {
        const geometry = g0.index ? g0.toNonIndexed() : g0;
        geometry.computeVertexNormals();
        pos.push(...(geometry.attributes.position.array as Float32Array));
        nrm.push(...(geometry.attributes.normal.array as Float32Array));
    }

    const out = new BufferGeometry();
    out.setAttribute('position', new Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new Float32BufferAttribute(nrm, 3));

    return out;
}
