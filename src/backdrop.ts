import {
    BackSide, BufferGeometry, Color, ConeGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, IcosahedronGeometry,
    InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, RepeatWrapping, SphereGeometry, Vector3,
} from 'three';
import { highBuilt, isPotato, onQuality } from './graphics';
import { apart, dice, seasonLayer, shade } from './kit';
import { BAY } from './layout';
import { C } from './palette';
import { canvasTex, scene, sky } from './render';
import { amount, FLOE_SIZE, onBlend, PAL, seasonal, type Swatch } from './season';
import { village } from './village';

const ROAD_ON_LINE_PTS_COUNT            = 6;
const LANE_ROLL_THRESHOLD               = 0.5;
const WEAR_FROM_THRESHOLD               = 2.5;
const WEAR_FROM_THRESHOLD_2             = 10.5;
const WEAR_KIND_THRESHOLD               = 0.55;
const WEAR_ROLL_THRESHOLD               = 0.6;
const WEAR_STEP_COUNT                   = 4;
const BACKDROP_Y_THRESHOLD              = 0.5;
const TRI_COL_COUNT                     = 3;
const BACKDROP_STEP_COUNT               = 11;
const ANGLE_STEP_COUNT                  = 46;
const PLACE_BERGS_FACTOR_THRESHOLD      = 0.01;
const BACKDROP_NIGHT_FACTOR_THRESHOLD   = 0.5;
const BACKDROP_NIGHT_FACTOR_THRESHOLD_2 = 0.99;

const MID   = { x: 0, z: 8 };
const  FROM = -92;
const  TO   = 202;

const ROADS_X   = 12;
const  ROAD_GAP = 5;

const GULLS = [
    { x: -10, z: -25, r: 7, y: 9.5, turn: 19, at: 0 }, { x: -25, z: -35, r: 9, y: 11.5, turn: -24, at: 2.1 },
    { x: 1, z: -37, r: 6, y: 8.5, turn: 16, at: 4.0 }, { x: -41, z: -23, r: 8, y: 10.5, turn: -21, at: 5.2 },
];
// The sailboats are out in summer only.
const SUMMER: Swatch = [0, 0, 1, 0];

const PARKED = 400;

// Each part in a group of its own, so each can be shown or hidden. (The road behind the hills is in the mountains' mesh.)
export const backdrop = apart(() => ({
    sky:    new Group(), hills:  new Group(), pines:  new Group(), peaks:  new Group(), town:   new Group(), bergs:  new Group(), boats:  new Group(),
    clouds: new Group(), gulls:  new Group(),
}), dice(0xBAC4C));

const smooth = (first: number, second: number, x: number) =>
{
    const factor = Math.max(0, Math.min(1, (x - first) / (second - first)));

    return factor * factor * (3 - 2 * factor);
};

const rad = (deg: number) => deg * Math.PI / 180;

const waves = (first: number, list: [amp: number, freq: number, phase: number][]) =>
    list.reduce((total, [amp, item, ph]) => total + amp * Math.sin(rad(first) * item + ph), 0);

const ends = (first: number) => smooth(FROM, FROM + 14, first) * smooth(TO, TO - 14, first);

const stands = (first: number, x: number) =>
    ends(first) * smooth(ROAD_GAP, ROAD_GAP + 9, Math.abs(x - ROADS_X)) * (first < -60 ? smooth(BAY.x1 - 0.5, BAY.x1 + 3.5, x) : 1);

function facets(pos: number[], col?: number[])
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

const footR       = (first: number) => 50 + waves(first, [[3.5, 3, 1.1], [2, 7, 0.4]]);
const  HILL_DEPTH = 31;
const  ROUND      = 150;
const  ACROSS     = 7;

const ridgeH = (first: number) => (6.2 + waves(first, [[2.2, 5, 0.3], [1.6, 11, 2.0], [1.0, 17, 4.1]])) * (1 + 0.7 * smooth(120, 180, first));

const crestAt = (first: number) => 0.5 + 0.09 * Math.sin(rad(first) * 5 + 0.8);
const bump    = (x: number) => Math.exp(-x * x);

function hillY(first: number, time2: number)
{
    const front = Math.max(0, 1.5 + waves(first, [[1.5, 19, 0.6], [1.1, 31, 2.9]])) * bump((time2 - 0.17) / 0.1);
    const main  = ridgeH(first) * bump((time2 - crestAt(first)) / 0.27);
    const back  = 0.55 * ridgeH(first + 9) * bump((time2 - 0.86) / 0.1);

    return (front + main + back) * smooth(0, 0.07, time2) * smooth(1, 0.93, time2);
}

function onHills(first: number, time2: number): [number, number, number]
{
    const radius = footR(first) + time2 * HILL_DEPTH;
    const  x     = MID.x + Math.cos(rad(first)) * radius;

    return [x, hillY(first, time2) * stands(first, x) - 0.05, MID.z + Math.sin(rad(first)) * radius];
}

function ridge({ pos, col, seg, callback, callback2, depth, tint }: { pos: number[]; col: number[]; seg: number; callback: (first: number) => number; callback2: (first: number) => number; depth: number; tint: (factor: number, count2: number) => Color })
{
    const rows = (first: number, i: number) =>
    {
        const right   = callback(first);
        const  cos    = Math.cos(rad(first));
        const  sin    = Math.sin(rad(first));
        const  height = callback2(first) * ends(first);
        // (foot, lower and upper shoulder, crest, back), each [distance out, height], the shoulders in and out by turns
        const widthAt = (count2: number) => Math.sin(i * 1.7 + count2 * 2.3);

        return [[right - depth, -0.05], [right - depth * (0.62 + 0.08 * widthAt(1)), height * (0.34 + 0.1 * widthAt(2))], [right - depth * (0.28 + 0.07 * widthAt(3)), height * (0.7 + 0.08 * widthAt(4))], [right, height],
            [right + depth * 0.6, height * 0.35], [right + depth * 1.1, -0.05]].map(([distance, y]) => [MID.x + cos * distance, y, MID.z + sin * distance] as const);
    };

    let prev = rows(FROM, 0);

    for (let i = 1; i <= seg; i++)
    {
        const first = FROM + (TO - FROM) * i / seg;
        const  cur  = rows(first, i);

        for (let j = 0; j < prev.length - 1; j++)
        {
            const p0   = prev[j];
            const  p1  = prev[j + 1];
            const  c0  = cur[j];
            const  c1  = cur[j + 1];
            const  top = Math.max(prev[3][1], cur[3][1], 6);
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

const ringR  = (first: number) => footR(first) + HILL_DEPTH + 2.3;
const ringAt = (first: number): [number, number] => [MID.x + Math.cos(rad(first)) * ringR(first), MID.z + Math.sin(rad(first)) * ringR(first)];

const JOIN       = 62;
const  ROAD_END  = 65;
const  BEND      = 6;
const  ROAD_HALF = 1.3;

const SWEEP = 98;

function rounded(pts: [number, number][], rounds: number)
{
    for (let index2 = 0; index2 < rounds; index2++)
    {
        const out: [number, number][] = [pts[0]];

        for (let i = 0; i < pts.length - 1; i++)
        {
            const [ax, az]  = pts[i];
            const  [bx, bz] = pts[i + 1];
            out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
        }

        out.push(pts[pts.length - 1]);
        pts = out;
    }

    return pts;
}

function evenly(pts: [number, number][], step: number)
{
    const out: [number, number][] = [pts[0]];
    let need                      = step;

    for (let i = 0; i < pts.length - 1; i++)
    {
        const [ax, az]  = pts[i];
        const  [bx, bz] = pts[i + 1];
        const  len      = Math.hypot(bx - ax, bz - az);
        let at          = need;

        for (; at <= len; at += step)
        {
            out.push([ax + (bx - ax) * at / len, az + (bz - az) * at / len]);
        }

        need = at - len;
    }

    const [lx, lz]  = out[out.length - 1];
    const  [ex, ez] = pts[pts.length - 1];

    // (the last stretch may come out short: the end itself takes the place of a point that falls just before it)
    if (Math.hypot(ex - lx, ez - lz) < step * 0.4 && out.length > 1)
    {
        out.pop();
    }

    out.push([ex, ez]);

    return out;
}

// A dash's length: a third of the 2.2 m from one of the roads' dashes to the next, so every third stretch is a dash.
const DASH = 2.2 / 3;

function pave({ pos, col, line, dx = 0, startDir, endDir }: { pos: number[]; col: number[]; line: [number, number][]; dx?: number; startDir?: [number, number]; endDir?: [number, number] })
{
    const tar    = new Color(0x6B7785);
    const  kerb  = new Color(0xB4BEC8);
    const  white = new Color(0xE8EEF2);
    const  last  = line.length - 1;
    // each point's left-hand side, across the road
    const side = line.map((_, i) =>
    {
        const [ax, az]  = line[Math.max(0, i - 1)];
        const  [bx, bz] = line[Math.min(last, i + 1)];
        let tx          = bx - ax;
        let  tz         = bz - az;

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
        const at  = (factor: number, object: number) => [line[factor][0] + side[factor][0] * object - dx, y, line[factor][1] + side[factor][1] * object];
        const p0  = at(i, first);
        const  p1 = at(i, second);
        const  p2 = at(j, first);
        const  p3 = at(j, second);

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

function ringDir(first: number): [number, number]
{
    const [ax, az]  = ringAt(first - 0.2);
    const  [bx, bz] = ringAt(first + 0.2);

    return [bx - ax, bz - az];
}

function roadOnLine(x: number, scale: -1 | 1)
{
    const end = (zc: number, time2: number): [number, number] => [x + BEND * (1 - Math.cos(time2)), scale * (zc + BEND * Math.sin(time2))];
    // how far straight on before the bend, so the bend comes out on the road behind the hills
    let zc    = ROAD_END;
    let  best = Infinity;

    for (let z = ROAD_END; z < ROAD_END + 40; z += 0.1)
    {
        const [ex, ez] = end(z, rad(SWEEP));
        const  off     = Math.abs(Math.hypot(ex - MID.x, ez - MID.z) - ringR(Math.atan2(ez - MID.z, ex - MID.x) * 180 / Math.PI));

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
    const  from    = Math.abs(Math.atan2(lz - MID.z, lx - MID.x) * 180 / Math.PI) - 4;

    for (let angle = from; angle > JOIN; angle -= 3)
    {
        pts.push(ringAt(scale * angle));
    }

    pts.push(ringAt(scale * JOIN));

    return evenly(rounded(pts, 3), DASH);
}

function wear(pos: number[], col: number[], roll: () => number)
{
    const tar     = 0x6B7785;
    const  y      = 0.0075;
    const  color2 = new Color();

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
        const lane  = roll() < LANE_ROLL_THRESHOLD ? -1 : 1;
        const  kind = roll();
        const  from = z + roll() * 3;

        if (from > WEAR_FROM_THRESHOLD && from < WEAR_FROM_THRESHOLD_2)
        {
            continue;
        }

        const applyRoll = () =>
{
if (kind < WEAR_KIND_THRESHOLD)
        {
            // a mended patch: a rectangle in one lane, not quite square to the road
            const x0    = lane * (0.2 + roll() * 0.15);
            const  x1   = lane * (0.78 + roll() * 0.17);
            const  len  = 1.2 + roll() * 1.8;
            const  skew = (roll() - 0.5) * 0.25;
            quad({ x0, z0: from, x1, z1: from + skew, x2: x1, z2: from + len + skew, x3: x0, z3: from + len, colour: shade(tar, roll() < WEAR_ROLL_THRESHOLD ? 0.83 : 1.1) });
        }
        else
        {
            // a crack: a thin dark line wandering across the lane
            let px  = lane * 0.16;
            let  pz = from;

            for (let index2 = 0; index2 < WEAR_STEP_COUNT; index2++)
            {
                const nx  = lane * (0.16 + (index2 + 1) * 0.2);
                const  nz = pz + (roll() - 0.5) * 0.7;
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
        const pos: number[]  = [];
        const  col: number[] = [];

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

apart(() =>
{
    const matrix    = new Matrix4();
    const  rotation = new Quaternion();
    const  up       = new Vector3(0, 1, 0);
    const  point    = new Vector3();
    const  vector   = new Vector3();
    const  tmp      = new Color();

    addAddAddAddPine();

function addAddAddAddPine()
{
addAddAddPine();

function addAddAddPine()
{
{
        const right          = 150;
        const  geo           = new SphereGeometry(right, 24, 9, 0, Math.PI * 2, 0, Math.PI * 0.58);
        const  at            = geo.attributes.position;
        const  col: number[] = [];
        const zenith         = new Color(0.66, 0.83, 1);
        const  white         = new Color(1, 1, 1);

        for (let i = 0; i < at.count; i++)
        {
            tmp.copy(white).lerp(zenith, smooth(0.03, 0.8, at.getY(i) / right));
            col.push(tmp.r, tmp.g, tmp.b);
        }

        geo.setAttribute('color', new Float32BufferAttribute(col, 3));
        const mat  = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthTest: false, depthWrite: false });
        const dome = new Mesh(geo, mat);
        dome.renderOrder = -1000;
        dome.frustumCulled = false;

        dome.position.y = PARKED;

        dome.onBeforeRender = (_r, sc, cam) =>
        {
            if (sc.background instanceof Color)
            {
                mat.color.copy(sc.background);
            }

            dome.matrixWorld.makeTranslation(cam.position.x, cam.position.y, cam.position.z);
        };

        backdrop.sky.add(dome);
    }

    addAddPine();

function addAddPine()
{
{
        const pos: number[]  = [];
        const  col: number[] = [];

        const corner = (i: number, j: number) =>
        {
            // (pushed about a little off the grid, but for the foot and the far side)
            const inner  = j > 0 && j < ACROSS ? 1 : 0;
            const first  = FROM + (TO - FROM) * i / ROUND + inner * 0.55 * Math.sin(j * 1.9 + i * 0.83);
            const  time2 = j / ACROSS + inner * 0.03 * Math.sin(i * 1.3 + j);
            const shade  = j === 0 ? 0.94 : 0.86 + 0.07 * (1 + Math.sin(i * 0.9 + j * 2.3));

            return { at: onHills(first, time2), shade };
        };

        for (let i = 0; i < ROUND; i++)
        {
            for (let j = 0; j < ACROSS; j++)
            {
                const first     = corner(i, j);
                const  second   = corner(i + 1, j);
                const  color2   = corner(i, j + 1);
                const  distance = corner(i + 1, j + 1);

                for (const value of (i + j) % 2 ? [first, second, color2, color2, second, distance] : [first, second, distance, first, distance, color2])
                {
                    pos.push(...value.at);
                    col.push(value.shade, value.shade, value.shade);
                }
            }
        }

        const mat = seasonal(PAL.ground);
        mat.vertexColors = true;
        backdrop.hills.add(new Mesh(facets(pos, col), mat));
    }

    const roll                      = dice(0xB1C4D);
    const tiers                     = [0, 1].map(() => new ConeGeometry(1, 1, 5, 1, true).toNonIndexed());
    const parts: BufferGeometry[][] = [[], []];

    addPine();

function addPine()
{
const pine = ({ x, y, z, size, turn, shadeOf }: { x: number; y: number; z: number; size: number; turn: number; shadeOf: number }) =>
    {
    // (none on a load that starts on Potato, which leaves the far pines out: below)
        if (!highBuilt)
        {
            return;
        }

        for (let time2 = 0; time2 < 2; time2++)
        {
            rotation.setFromAxisAngle(up, turn * 6 + time2);
            matrix.compose(point.set(x, y + size * (0.75 + time2 * 0.8), z), rotation, vector.set(size * (0.95 - time2 * 0.3), size * 1.5, size * (0.95 - time2 * 0.3)));
            parts[(shadeOf + time2) % 2].push(tiers[time2].clone().applyMatrix4(matrix));
        }
    };

    const grove = (first2: number) => 0.07 + 0.93 * smooth(0.4, 0.62, 0.5 + 0.35 * Math.sin(rad(first2) * 9 + 0.7) + 0.2 * Math.sin(rad(first2) * 23 + 2.1));

    { let angle = FROM + 8;

        for (let  index2 = 0; angle < TO - 8; angle += 0.16, index2++)
        {
            if (roll() > grove(angle) * 0.8)
            {
                continue;
            }

            // somewhere up the slopes, more of them low down; none where the land's flat (the roads' dips, the foot)
            const time2      = 0.1 + Math.pow(roll(), 1.3) * 0.82;
            const  aa        = angle + (roll() - 0.5) * 0.6;
            const  [x, y, z] = onHills(aa, time2);
            const  size      = 0.5 + roll() * roll() * 0.9;

            if (y < BACKDROP_Y_THRESHOLD)
            {
                continue;
            }

            pine({ x, y: y - 0.1, z, size, turn: roll(), shadeOf: index2 });

            // (and often a smaller one beside it)
            if (index2 % 3 === 0)
            {
                const [x2, y2, z2] = onHills(aa + 0.5, time2 + 0.03);

                if (y2 > BACKDROP_Y_THRESHOLD)
                {
                    pine({ x: x2, y: y2 - 0.1, z: z2, size: size * 0.7, turn: (index2 * 0.37) % 1, shadeOf: index2 + 1 });
                }
            }
        }
    }

    // ---------- the village, east past her house (village.ts) ----------
    let nth = 0;
    backdrop.town.add(village((x, z, size) => pine({ x, y: 0, z, size, turn: (nth * 0.37) % 1, shadeOf: nth++ })));
    // (the pines' own seasonal colours, as world.ts' trees: their needles turn red and orange in autumn)
    [PAL.pine, PAL.pine2].forEach((color3, i) =>
    {
        if (parts[i].length)
        {
            backdrop.pines.add(new Mesh(merge(parts[i]), seasonal(color3)));
        }
    });
}
}
}

    {
        const pos: number[]  = [];
        const  col: number[] = [];
        const snow           = new Color(C.ice);
        const  near          = new Color(C.steel);
        const  far           = new Color(C.steel).lerp(snow, 0.45);
        const tintOf         = (rock: Color) => (factor: number, count2: number) => tmp.copy(rock).lerp(snow, smooth(0.58, 0.74, factor + 0.07 * Math.sin(count2 * 0.011)));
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
}

    {
        const pos: number[]  = [];
        const  col: number[] = [];

        const addBoat = () =>
{
const tri = ({ first2, second2, color: color3, cc }: { first2: number[]; second2: number[]; color: number[]; cc: Color }) =>
        {
            pos.push(...first2, ...second2, ...color3);

            for (let i = 0; i < TRI_COL_COUNT; i++)
            {
                col.push(cc.r, cc.g, cc.b);
            }
        };

        const paper = new Color(C.paper);
        const  wood = new Color(C.timber);

        const boat = ({ x, z, turn, factor, hc, gaff = false }: { x: number; z: number; turn: number; factor: number; hc: Color; gaff?: boolean }) =>
        {
            const cs      = Math.cos(turn);
            const  sn     = Math.sin(turn);
            const compute = (progress: number, y: number, width: number) => [x + (progress * cs - width * sn) * factor, y * factor, z + (progress * sn + width * cs) * factor];
            // a hull drawn in to its bow (+u), a strake in white along it
            const loser   = 1.7;
            const  winner = 0.55;
            const  hull   = [[-loser, -winner], [0.5, -winner], [loser, 0], [0.5, winner], [-loser, winner]];

            for (let i = 0; i < hull.length; i++)
            {
                const [u0, w0]  = hull[i];
                const  [u1, w1] = hull[(i + 1) % hull.length];
                tri({ first2: compute(u0, 0.45, w0), second2: compute(u0 * 0.9, 0, w0 * 0.6), color: compute(u1, 0.45, w1), cc: hc });
                tri({ first2: compute(u1, 0.45, w1), second2: compute(u0 * 0.9, 0, w0 * 0.6), color: compute(u1 * 0.9, 0, w1 * 0.6), cc: hc });
                tri({ first2: compute(0, 0.45, 0), second2: compute(u0, 0.45, w0), color: compute(u1, 0.45, w1), cc: wood });
            }

            // the mainsail and the jib, both sides
            const sails = ({ at, height, back, fore }: { at: number; height: number; back: number; fore: number }) =>
            {
                for (const side of [1, -1])
                {
                    tri({ first2: compute(at - 0.05, 0.6, 0), second2: side > 0 ? compute(at - back, 0.7, 0) : compute(at - 0.05, height, 0), color: side > 0 ? compute(at - 0.05, height, 0) : compute(at - back, 0.7, 0), cc: paper });
                    tri({ first2: compute(at + 0.08, 0.6, 0), second2: side > 0 ? compute(at + 0.08, height * 0.86, 0) : compute(at + fore, 0.6, 0), color: side > 0 ? compute(at + fore, 0.6, 0) : compute(at + 0.08, height * 0.86, 0), cc: paper });
                }
            };

            sails({ at: 0.1, height: 3.3, back: 1.35, fore: 1.4 });

            if (gaff)
            {
                sails({ at: -1.0, height: 2.3, back: 0.7, fore: 0.01 });
            }
        };

        // (clear of the casino yacht's way in from the north-west, casino.ts, and of the islands and the icebergs)
        const hulls = [new Color(C.navy), new Color(C.red), new Color(C.paper), new Color(C.slate)];
        boat({ x: -27, z: -44, turn: 0.4, factor: 1.0, hc: hulls[0] });
        boat({ x: -62, z: -24, turn: 2.6, factor: 1.15, hc: hulls[1], gaff: true });
        boat({ x: -6, z: -58, turn: -0.3, factor: 1.0, hc: hulls[2] });
        boat({ x: -46, z: -56, turn: 3.4, factor: 0.9, hc: hulls[3] });
        boat({ x: -80, z: -44, turn: 0.9, factor: 1.2, hc: hulls[0], gaff: true });
        boat({ x: -12, z: -34, turn: 2.2, factor: 0.7, hc: hulls[1] });
        backdrop.boats.add(seasonLayer(new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true })), SUMMER));
};
addBoat();
    }

    addAddLean();

function addAddLean()
{
{
        const roll3    = dice(0x1CEB6);
        const geometry = new IcosahedronGeometry(1, 0);
        const pp       = geometry.attributes.position;
        // (each corner is in several faces: pulled the same way in all of them, so the facets still meet)
        const pulls = new Map<string, number[]>();

        for (let i = 0; i < pp.count; i++)
        {
            const key = `${pp.getX(i).toFixed(3)},${pp.getY(i).toFixed(3)},${pp.getZ(i).toFixed(3)}`;
            let item  = pulls.get(key);

            if (!item)
            {
                pulls.set(key, item = [1 + roll3() * 0.35, 0.8 + roll3() * 0.5, 1 + roll3() * 0.35]);
            }

            pp.setXYZ(i, pp.getX(i) * item[0], Math.max(-0.3, pp.getY(i)) * item[1], pp.getZ(i) * item[2]);
        }

        geometry.computeVertexNormals();
        const big   = [[-21, -47, 2.6], [-17, -53, 1.6], [-49, -36, 2.2], [-55, -42, 3.0], [-8, -50, 1.4], [-38, -50, 1.9], [-70, -30, 2.4]];
        const spots = big.flatMap(([x, z, sz], i) => [
            { x, z, sz, turn: i * 2.3 + roll3() },
            ...(i % 2 ? [] : [{ x: x + sz * 2.4, z: z + sz * 0.9, sz: sz * 0.34, turn: i + 1.1 }, { x: x - sz * 1.6, z: z + sz * 1.9, sz: sz * 0.22, turn: i + 4.2 }]),
        ]);
        const bergs = new InstancedMesh(geometry, new MeshLambertMaterial({ color: C.ice, flatShading: true }), spots.length);
        bergs.userData.spots = spots;
        backdrop.bergs.add(bergs);
    }

    addLean();

function addLean()
{
if (highBuilt)
    {
        const roll4                  = dice(0xC10D5);
        const list: BufferGeometry[] = [];

        const puff = ({ x, y, z, width, height, distance2, yaw }: { x: number; y: number; z: number; width: number; height: number; distance2: number; yaw: number }) =>
        {
            const geometry2 = new IcosahedronGeometry(1, 1);
            const  at       = geometry2.attributes.position;

            // (flat underneath)
            for (let i = 0; i < at.count; i++)
            {
                if (at.getY(i) < -0.3)
                {
                    at.setY(i, -0.3);
                }
            }

            list.push(geometry2.applyMatrix4(matrix.compose(point.set(x, y, z), rotation.setFromAxisAngle(up, yaw), vector.set(width, height, distance2))));
        };

        const addClouds = () =>
{
for (let i = 0; i < BACKDROP_STEP_COUNT; i++)
        {
            const angle3  = rad(i * 360 / 11 + roll4() * 16);
            const  right2 = 128 + roll4() * 24;
            const  cx     = Math.cos(angle3) * right2;
            const  cz     = Math.sin(angle3) * right2;
            // every third a big bank, lower; the rest small, some higher up
            const bank    = i % 3 === 0;
            const  y      = bank ? 11 + roll4() * 4 : 15 + roll4() * 16;
            const  size   = bank ? 9 + roll4() * 3 : 4 + roll4() * 3;
            const  count2 = bank ? 4 : 2;

            for (let j = 0; j < count2; j++)
            {
                const along   = (j - (count2 - 1) / 2) * size * 1.25;
                const  factor = 1 - Math.abs(j - (count2 - 1) / 2) / count2 * 0.9;
                // along the bank, across the line of sight
                puff({ x: cx - Math.sin(angle3) * along, y: y + size * 0.3 * factor, z: cz + Math.cos(angle3) * along, width: size * 1.5 * factor, height: size * 0.62 * factor, distance2: size * factor, yaw: -angle3 });
            }
        }

        const cloudMat = new MeshLambertMaterial({ color: 0xFFFFFF, emissive: 0xFFFFFF, emissiveIntensity: 0.5, fog: false, transparent: true, opacity: 0.9, depthWrite: false });
        const clouds   = new Mesh(merge(list), cloudMat);
        clouds.frustumCulled = false;
        clouds.position.y = PARKED;

        clouds.onBeforeRender = (_r, _s, cam) =>
        {
            clouds.matrixWorld.makeTranslation(cam.position.x, cam.position.y, cam.position.z);
        };

        backdrop.clouds.add(clouds);
};
addClouds();
    }

    {
        const span  = 0.6;
        const  lift = 0.2;
        // two wings up from the body to their tips, swept back a little, and a stub of a tail
        const wings = [[0, 0, 0.18], [0, 0, -0.14], [span, lift, -0.02], [0, 0, 0.18], [-span, lift, -0.02], [0, 0, -0.14], [0, 0, -0.14], [0.06, 0, -0.34], [-0.06, 0, -0.34]];
        const geo   = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(wings.flat(), 3));
        geo.computeVertexNormals();
        const gulls = new InstancedMesh(geo, new MeshBasicMaterial({ color: C.paper, side: DoubleSide }), GULLS.length);
        gulls.frustumCulled = false;
        backdrop.gulls.add(gulls);
    }

    const lean = () =>
    {
        backdrop.pines.visible = backdrop.clouds.visible = !isPotato();
    };

    lean();
    onQuality(lean);
}
}

    const all = new Group();
    all.name = 'backdrop';
    all.add(...Object.values(backdrop));
    // (and never in a ray's way: the wardrobe's camera looks for what's between it and the player, customize.ts)
    all.traverse(object =>
    {
        if (object instanceof Mesh)
        {
            object.castShadow = false;
            object.receiveShadow = false;

            object.raycast = () =>
            {};

            object.matrixAutoUpdate = false;
            object.updateMatrix();
        }
    });
    scene.add(all);
}, dice(0xBAC4D));

// One geometry from many, positions and normals only, its facets flat.
function merge(list: BufferGeometry[])
{
    const pos: number[]  = [];
    const  nrm: number[] = [];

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

export const RIPPLE_TILE = 18;

export const seaRipples = apart(() =>
{
    const roll  = dice(0x51AEA);
    const angle = canvasTex(256, 256, (context, width, height) =>
    {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);

        for (let i = 0; i < ANGLE_STEP_COUNT; i++)
        {
            const x      = roll() * width;
            const  y     = roll() * height;
            const  len   = 26 + roll() * 60;
            const  thick = 1.2 + roll() * 2.2;
            context.fillStyle = `rgba(8,44,74,${0.07 + roll() * 0.1})`;

            // (drawn again across the edges it runs over, so the tile meets itself)
            for (const dx of [-width, 0, width])
            {
                for (const dy of [-height, 0, height])
                {
                    context.beginPath();
                    context.ellipse(x + dx, y + dy, len, thick, 0, 0, Math.PI * 2);
                    context.fill();
                }
            }
        }
    });
    angle.tex.wrapS = angle.tex.wrapT = RepeatWrapping;

    return angle.tex;
}, dice(0x51AEB));

function placeBergs()
{
    const factor = amount(FLOE_SIZE);
    const  bergs = backdrop.bergs.children[0] as InstancedMesh;
    (bergs.userData.spots as { x: number; z: number; sz: number; turn: number }[]).forEach(({ x, z, sz, turn }, i) =>
    {
        q2.setFromAxisAngle(UP, turn);
        bergs.setMatrixAt(i, m2.compose(p2.set(x, 0, z), q2, s2.set(sz * 1.6 * factor, sz * factor, sz * 1.3 * factor)));
    });
    bergs.instanceMatrix.needsUpdate = true;
    bergs.computeBoundingSphere();
    backdrop.bergs.visible = factor > PLACE_BERGS_FACTOR_THRESHOLD;
}

const m2  = new Matrix4();
const  q2 = new Quaternion();
const  p2 = new Vector3();
const  s2 = new Vector3();
const  UP = new Vector3(0, 1, 0);
placeBergs();
onBlend(placeBergs);

export function backdropNight(factor: number)
{
    backdrop.gulls.visible = factor < BACKDROP_NIGHT_FACTOR_THRESHOLD;
    const clouds = backdrop.clouds.children[0] as Mesh | undefined;

    if (!clouds)
    {
        return;
    }

    const mat = clouds.material as MeshLambertMaterial;
    mat.color.setHex(C.snow).lerp(sky.bg, 0.3);
    mat.emissive.copy(mat.color);
    mat.opacity = 0.9 * (1 - factor);
    clouds.visible = factor < BACKDROP_NIGHT_FACTOR_THRESHOLD_2;
}

const e2 = new Euler();

export function updBackdrop(time: number)
{
    const gulls = backdrop.gulls.children[0] as InstancedMesh;
    GULLS.forEach((group, i) =>
    {
        const angle = group.at + time * Math.PI * 2 / group.turn;
        const  way  = Math.sign(group.turn);
        // flapping while this slow wave's up, gliding (wings a little raised) while it's down
        const flapping = Math.max(0, Math.sin(time * 0.6 + group.at * 2));
        const  beat    = Math.sin(time * 9 + group.at * 5);
        // (its nose along the way it's going, the wing on the inside of the turn down)
        q2.setFromEuler(e2.set(0, way > 0 ? -angle : Math.PI - angle, way * 0.35, 'YXZ'));
        gulls.setMatrixAt(i, m2.compose(
            p2.set(group.x + Math.cos(angle) * group.r, group.y + Math.sin(time * 0.4 + group.at) * 0.6, group.z + Math.sin(angle) * group.r), q2, s2.set(1, 0.6 + flapping * beat * 1.6, 1)));
    });
    gulls.instanceMatrix.needsUpdate = true;
}
