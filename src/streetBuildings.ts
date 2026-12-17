import { Euler, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, Quaternion, Shape, TorusGeometry, Vector2, Vector3 } from 'three';
import { at, Build, K, quietly, rbox, shade, tube } from './kit';
import type { Part } from './render';

const TURNED_DISTANCE_THRESHOLD        = 1e-6;
const PINE_TRUNK_BUILD2_COUNT          = 3;
const ROAD_Z_LIMIT                     = 64;
const FRAMED_TRIM_COUNT                = 5;
const HOUSE_THRESHOLD                  = 0.05;
const HOUSE_WALL_VALUE                 = 3;
const HOUSE_BODY_COUNT                 = 12;
const HOUSE_TRIM_COUNT                 = 6;
export const STREET_LAMP_TRIM_COUNT    = 4;
export const FACTOR_DISTANCE_THRESHOLD = 1.14;
export const SNOW                      = 0xFFFFFF;

export function turned({ profile, seg, lumps = 0, out = 0, droop = 0, from = 0.45 }: { profile: [number, number][]; seg: number; lumps?: number; out?: number; droop?: number; from?: number })
{
    const geometry  = new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), seg);
    const position2 = geometry.attributes.position;

    applyPosition2();

    geometry.computeVertexNormals();
    // the lathe's first and last columns are the same points: share their normals so the seam doesn't show
    const normal2 = geometry.attributes.normal;
    const count2  = profile.length;
    const vector  = new Vector3();
    const vector2 = new Vector3();

    for (let j = 0; j < count2; j++)
    {
        const first  = j;
        const second = seg * count2 + j;
        vector.fromBufferAttribute(normal2, first).add(vector2.fromBufferAttribute(normal2, second)).normalize();
        normal2.setXYZ(first, vector.x, vector.y, vector.z);
        normal2.setXYZ(second, vector.x, vector.y, vector.z);
    }

    return geometry;

    function applyPosition2()
    {
        if (lumps)
        {
            for (let i = 0; i < position2.count; i++)
            {
                const x        = position2.getX(i);
                const z        = position2.getZ(i);
                const distance = Math.hypot(x, z);

                if (distance < TURNED_DISTANCE_THRESHOLD)
                {
                    continue;
                }

                const wave   = Math.cos(lumps * Math.atan2(x, z));
                const factor = Math.max(0, Math.min(1, (distance - from) / (1 - from))) ** 1.5;
                const scale2 = 1 + out * wave * factor;
                position2.setXYZ(i, x * scale2, position2.getY(i) - droop * (1 + wave) / 2 * factor, z * scale2);
            }
        }
    }
}

const rotation = new Quaternion();
const angles   = new Euler();
const p3       = new Vector3();
const s3       = new Vector3();

export const partMatrix = (part: Part) => new Matrix4().compose(
    p3.set(...part.at), rotation.setFromEuler(angles.set(...(part.rot ?? [0, 0, 0]))), s3.set(...(part.scale ?? [1, 1, 1])));
const TUFTS = 6;
const PINE  = quietly(() => ({

    tier: turned({ profile: [[0.2, -0.42], [0.86, -0.56], [1.0, -0.47], [0.62, -0.08], [0, 0.52]], seg: TUFTS * 2, lumps: TUFTS, out: 0.1, droop: 0.08 }),

    drift: turned({ profile: [[0.6, -0.24], [0.8, -0.3], [0.7, -0.15], [0.32, 0.26], [0, 0.575]], seg: TUFTS * 2, lumps: TUFTS, out: 0.1, droop: 0.08 }),

    trunk: turned({ profile: [[1.5, -0.5], [1.05, -0.35], [0.9, 0.1], [0.8, 0.9]], seg: 6 }),

    lump: new IcosahedronGeometry(1, 1),
}));
// The middle tier is turned half a tuft, so its tufts sit between the ones above and below it.
const STAGGER = new Matrix4().makeRotationY(Math.PI / TUFTS);

export function pineTier({ needles, drift, part, stagger }: { needles: Build; drift: Build; part: Part; stagger: boolean })
{
    const matrix = partMatrix(part);

    if (stagger)
    {
        matrix.multiply(STAGGER);
    }

    needles.pieces.push({ geo: PINE.tier, c: 0xFFFFFF, m: matrix });
    drift.pieces.push({ geo: PINE.drift, c: 0xFFFFFF, m: matrix });
}

export function pineTrunk(build: Build, part: Part)
{
    const build2 = new Build();
    const bark   = 0x7A5236;
    build2.add({ geo: PINE.trunk, color: bark, x: 0, y: 0, z: 0 });

    for (let i = 0; i < PINE_TRUNK_BUILD2_COUNT; i++)
    {
        const angle = i * 2.1 + 0.4;
        build2.add({ geo: K.dot, color: shade(bark, 0.88), x: Math.sin(angle) * 1.15, y: -0.48, z: Math.cos(angle) * 1.15, rot: [0, angle, 0], scale: [0.5, 0.09, 0.75] });
    }

    build.addAll(build2, partMatrix(part));
}

const BUSH: [x: number, y: number, z: number, radius: number][] = [
    [0, 0.05, 0, 0.85],
    ...[0, 1, 2].map(i => [Math.sin(i * 2.1) * 0.55, 0.02, Math.cos(i * 2.1) * 0.55, 0.55 - (i % 2) * 0.06] as [number, number, number, number]),
];

export function bush(build: Build, part: Part)
{
    const matrix = partMatrix(part);
    const build2 = new Build();
    // turned by where it stands, so they don't all look alike
    const ry = (part.at[0] * 1.7 + part.at[2] * 2.3) % (Math.PI * 2);

    for (const [x, y, z, radius] of BUSH)
    {
        const cosine = Math.cos(ry);
        const sine   = Math.sin(ry);
        build2.add({ geo: PINE.lump, color: 0xFFFFFF, x: x * cosine + z * sine, y, z: z * cosine - x * sine, rot: null, scale: radius });
    }

    build.addAll(build2, matrix);
}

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

// ---------- her house ----------
export const WALL    = 0xE7B3AC;
export const TRIM    = 0xF6EEEA;
export const FASCIA  = 0x8E4B45;
export const TILE    = 0xB0574F;
export const DOOR    = 0x8E2B2B;
export const SHUTTER = 0x9C5A50;
export const IRON    = 0x2C3A47;
export interface Lit { body: Build; trim: Build; glow: Build; snow: Build }
export const lit = (): Lit => ({ body: new Build(), trim: new Build(), glow: new Build(), snow: new Build() });

function place(to: Lit, from: Lit, matrix: Matrix4)
{
    to.body.addAll(from.body, matrix);
    to.trim.addAll(from.trim, matrix);
    to.glow.addAll(from.glow, matrix);
    to.snow.addAll(from.snow, matrix);
}

function framed(width: number, height2: number, sh: number)
{
    const lit2 = lit();
    const item = 0.08;
    lit2.glow.add({ geo: rbox({ width: 0.03, height: height2 - 0.1, depth: width - 0.1, radius: 0.01 }), color: 0, x: -0.02, y: 0, z: 0 });

    for (const scale2 of [-1, 1])
    {
        lit2.trim.add({ geo: rbox({ width: 0.08, height: height2, depth: item, radius: 0.02 }), color: TRIM, x: -0.04, y: 0, z: scale2 * (width / 2 - item / 2) });
        lit2.trim.add({ geo: rbox({ width: 0.08, height: item, depth: width, radius: 0.02 }), color: TRIM, x: -0.04, y: scale2 * (height2 / 2 - item / 2), z: 0 });
    }

    lit2.trim.add({ geo: rbox({ width: 0.04, height: height2 - 0.1, depth: 0.045, radius: 0.012 }), color: TRIM, x: -0.05, y: 0, z: 0 });
    lit2.trim.add({ geo: rbox({ width: 0.04, height: 0.045, depth: width - 0.1, radius: 0.012 }), color: TRIM, x: -0.05, y: 0.03, z: 0 });
    lit2.body.add({ geo: rbox({ width: 0.15, height: 0.06, depth: width + 0.16, radius: 0.02 }), color: TRIM, x: -0.075, y: -height2 / 2 - 0.03, z: 0 });
    lit2.snow.add({ geo: rbox({ width: 0.13, height: 0.05, depth: width + 0.1, radius: 0.024 }), color: SNOW, x: -0.08, y: -height2 / 2 + 0.02, z: 0 });

    if (sh > 0)
    {
        for (const scale3 of [-1, 1])
        {
            const z = scale3 * (width / 2 + sh / 2 + 0.01);
            lit2.body.add({ geo: rbox({ width: 0.04, height: height2, depth: sh, radius: 0.015 }), color: SHUTTER, x: -0.025, y: 0, z });

            for (let index = 0; index < FRAMED_TRIM_COUNT; index++)
            {
                lit2.trim.add({ geo: rbox({ width: 0.02, height: 0.03, depth: sh - 0.08, radius: 0.008 }), color: shade(SHUTTER, 0.8), x: -0.05, y: -height2 / 2 + 0.16 + index * (height2 - 0.32) / 4, z });
            }
        }
    }

    return lit2;
}

export function house({ width, depth: distance, height: height2, chimney }: { width: number; depth: number; height: number; chimney: [x: number, z: number] })
{
    const lit2                 = lit();
    const { body, trim, snow } = lit2;
    const x0                   = -width / 2;
    buildFacade();

    // the roof: a gable end in the walls' colour, tiled slopes with eaves, a ridge and barge boards; snow on it in winter
    const span  = width / 2 + 0.35;
    const rise  = 1.6;
    const slope = Math.hypot(span, rise);
    const angle = Math.atan2(rise, span);
    const deep  = distance + 0.5;
    addGable();

    const time = 0.1;
    const len  = slope + 0.14;
    const rows = 6;

    addRoofTrim();

    return lit2;

    function buildFacade()
    {
        body.add({ geo: rbox({ width, height: height2, depth: distance, radius: 0.05 }), color: WALL, x: 0, y: height2 / 2, z: 0 });
        body.add({ geo: rbox({ width: width + 0.08, height: 0.22, depth: distance + 0.08, radius: 0.03 }), color: shade(WALL, 0.78), x: 0, y: 0.11, z: 0 });
        // the openings in each wall (where they are along it, how wide, from and to what height), to run the siding round
        const front = [[0, 0.62, 0, 1.95], [-1.65, 0.62, 0.8, 1.9], [1.65, 0.62, 0.8, 1.9]];
        const side  = [[-0.85, 0.62, 0.8, 1.9], [0.85, 0.62, 0.8, 1.9]];
        const lap   = shade(WALL, 0.93);

        addCuts();

        for (const sx of [-1, 1])
        {
            for (const sz of [-1, 1])
            {
                body.add({ geo: rbox({ width: 0.1, height: height2 - 0.2, depth: 0.1, radius: 0.03 }), color: TRIM, x: sx * width / 2, y: height2 / 2 + 0.1, z: sz * distance / 2 });
            }
        }

        function addCuts()
        {
            for (let y = 0.36; y < height2 - 0.1; y += 0.22)
            {
                for (const [wall, holes, len] of [[0, front, distance], [1, [], distance], [2, [], width], [3, side, width]] as [number, number[][], number][])
                {
                    const cuts: [number, number][] = [[-len / 2 + 0.06, len / 2 - 0.06]];

                    for (const [color, hw, y0, y1] of holes)
                    {
                        if (y < y0 || y > y1)
                        {
                            continue;
                        }

                        const i = cuts.findIndex(([first, second]) => color > first && color < second);

                        if (i < 0)
                        {
                            continue;
                        }

                        const [first, second] = cuts[i];
                        cuts.splice(i, 1, [first, color - hw], [color + hw, second]);
                    }

                    for (const [first2, second2] of cuts)
                    {
                        if (second2 - first2 < HOUSE_THRESHOLD)
                        {
                            continue;
                        }

                        const left  = +(second2 - first2).toFixed(3);
                        const model = (first2 + second2) / 2;

                        if (wall < 2)
                        {
                            trim.add({ geo: rbox({ width: 0.025, height: 0.04, depth: left, radius: 0.012 }), color: lap, x: (wall ? 1 : -1) * (width / 2 + 0.005), y, z: model });
                        }
                        else
                        {
                            trim.add({ geo: rbox({ width: left, height: 0.04, depth: 0.025, radius: 0.012 }), color: lap, x: model, y, z: (wall === HOUSE_WALL_VALUE ? 1 : -1) * (distance / 2 + 0.005) });
                        }
                    }
                }
            }
        }
    }

    function addGable()
    {
        const gable = new Shape();
        gable.moveTo(-span + 0.05, 0);
        gable.lineTo(0, rise - 0.04);
        gable.lineTo(span - 0.05, 0);
        gable.closePath();
        const gableGeo = new ExtrudeGeometry(gable, { depth: deep - 0.04, bevelEnabled: false });
        gableGeo.translate(0, 0, -(deep - 0.04) / 2);
        body.add({ geo: gableGeo, color: WALL, x: 0, y: height2, z: 0 });
        body.add({ geo: rbox({ width: width + 0.75, height: 0.12, depth: distance + 0.55, radius: 0.03 }), color: FASCIA, x: 0, y: height2 + 0.02, z: 0 });
    }

    function addRoofTrim()
    {
        for (const scale2 of [-1, 1])
        {
            // along the slope (down it) and out of it
            const dx = scale2 * Math.cos(angle);
            const dy = -Math.sin(angle);
            const nx = scale2 * Math.sin(angle);
            const ny = Math.cos(angle);

            const addBody = () =>
            {
                const rz = -scale2 * angle;
                const mx = scale2 * span / 2 + dx * 0.07;
                const my = height2 + rise / 2 + dy * 0.07;
                body.add({ geo: rbox({ width: len, height: time, depth: deep + 0.1, radius: 0.03 }), color: FASCIA, x: mx + nx * time / 2, y: my + ny * time / 2, z: 0, rot: [0, 0, rz] });
                // rows of tiles, each lapping over the one below it, its bottom edge standing proud, their joints staggered
                const tw = (deep + 0.06) / 11;

                for (let row = 0; row < rows; row++)
                {
                    const along = -len / 2 + (row + 0.5) * len / rows;
                    const lift  = time + 0.035;
                    const z0    = -(deep + 0.06) / 2;

                    for (let index = 0; index < HOUSE_BODY_COUNT; index++)
                    {
                        const a0 = Math.max(z0, z0 + (index - (row % 2) * 0.5) * tw);
                        const a1 = Math.min(-z0, z0 + (index + 1 - (row % 2) * 0.5) * tw);

                        if (a1 - a0 < HOUSE_THRESHOLD)
                        {
                            continue;
                        }

                        body.add({ geo:   rbox({ width: len / rows + 0.06, height: 0.05, depth: +(a1 - a0 - 0.025).toFixed(3), radius: 0.022 }), color: row % 2 ? TILE : shade(TILE, 1.05),
                            x:     mx + dx * along + nx * lift, y:     my + dy * along + ny * lift, z:     (a0 + a1) / 2, rot:   [0, 0, rz + scale2 * 0.06] });
                    }
                }

                snow.add({ geo: rbox({ width: len - 0.08, height: 0.09, depth: deep, radius: 0.04 }), color: SNOW, x: mx + nx * (time + 0.1), y: my + ny * (time + 0.1), z: 0, rot: [0, 0, rz] });

                for (let z = -deep / 2 + 0.25; z < deep / 2 - 0.1; z += 0.42)
                {
                    snow.add({ geo:   K.ball, color: SNOW, x:     mx + dx * (len / 2 - 0.05) + nx * (time + 0.08), y:     my + dy * (len / 2 - 0.05) + ny * (time + 0.08), z,
                        rot:   [0, 0, rz], scale: [0.12, 0.07, 0.24] });
                }

                for (const sz of [-1, 1])
                {
                    trim.add({ geo: rbox({ width: len, height: 0.15, depth: 0.06, radius: 0.025 }), color: FASCIA, x: mx + nx * 0.01, y: my + ny * 0.01, z: sz * (deep / 2 + 0.04), rot: [0, 0, rz] });
                }
            };

            addBody();
        }

        body.add({ geo: tube({ top: 0.09, bottom: 0.09, height: deep + 0.16, sides: 8 }), color: shade(FASCIA, 0.9), x: 0, y: height2 + rise + 0.16, z: 0, rot: [Math.PI / 2, 0, 0] });
        snow.add({ geo: tube({ top: 0.1, bottom: 0.1, height: deep + 0.06, sides: 8 }), color: SNOW, x: 0, y: height2 + rise + 0.22, z: 0, rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.75] });

        // the chimney: brick courses, a cap and a pot
        const [cx, cz] = chimney;
        const brick    = 0x9C5A50;
        body.add({ geo: rbox({ width: 0.5, height: 1.1, depth: 0.5, radius: 0.03 }), color: brick, x: cx, y: height2 + 1.1, z: cz });

        addTrim2();

        addTrim3();

        function addTrim2()
        {
            for (let y = height2 + 1.22; y < height2 + 1.6; y += 0.13)
            {
                trim.add({ geo: rbox({ width: 0.52, height: 0.022, depth: 0.52, radius: 0.008 }), color: shade(brick, 0.82), x: cx, y, z: cz });
            }

            body.add({ geo: rbox({ width: 0.64, height: 0.08, depth: 0.64, radius: 0.025 }), color: shade(brick, 0.68), x: cx, y: height2 + 1.69, z: cz });
            body.add({ geo: tube({ top: 0.08, bottom: 0.1, height: 0.18, sides: 8 }), color: 0x7E4A3E, x: cx + 0.08, y: height2 + 1.82, z: cz });
            trim.add({ geo: K.dome, color: 0x2A1E1A, x: cx + 0.08, y: height2 + 1.905, z: cz, rot: null, scale: [0.065, 0.01, 0.065] });
            snow.add({ geo: rbox({ width: 0.6, height: 0.06, depth: 0.6, radius: 0.025 }), color: SNOW, x: cx, y: height2 + 1.75, z: cz });

            // the door on the front: a frame with a little hood, raised panels, a brass knob and a stone step
            trim.add({ geo: rbox({ width: 0.06, height: 1.75, depth: 0.95, radius: 0.02 }), color: DOOR, x: x0 - 0.03, y: 0.88, z: 0 });

            for (const y of [0.45, 1.25])
            {
                for (const z of [-0.2, 0.2])
                {
                    trim.add({ geo: rbox({ width: 0.025, height: 0.6, depth: 0.3, radius: 0.012 }), color: shade(DOOR, 1.12), x: x0 - 0.065, y, z });
                }
            }

            for (const scale3 of [-1, 1])
            {
                body.add({ geo: rbox({ width: 0.09, height: 1.86, depth: 0.09, radius: 0.025 }), color: TRIM, x: x0 - 0.04, y: 0.93, z: scale3 * 0.52 });
            }

            body.add({ geo: rbox({ width: 0.14, height: 0.1, depth: 1.24, radius: 0.03 }), color: TRIM, x: x0 - 0.05, y: 1.86, z: 0 });
            body.add({ geo: rbox({ width: 0.22, height: 0.05, depth: 1.22, radius: 0.02 }), color: FASCIA, x: x0 - 0.09, y: 1.94, z: 0 });
            snow.add({ geo: rbox({ width: 0.2, height: 0.05, depth: 1.16, radius: 0.022 }), color: SNOW, x: x0 - 0.09, y: 1.98, z: 0 });
            trim.add({ geo: rbox({ width: 0.015, height: 0.14, depth: 0.06, radius: 0.008 }), color: 0xC9A23E, x: x0 - 0.065, y: 0.85, z: -0.32 });
            trim.add({ geo: K.ball, color: 0xF2C14E, x: x0 - 0.1, y: 0.85, z: -0.32, rot: null, scale: 0.045 });
            body.add({ geo: rbox({ width: 0.34, height: 0.12, depth: 1.2, radius: 0.035 }), color: 0xB4ADA6, x: x0 - 0.17, y: 0.06, z: 0 });

            // the windows: two on the front, her bedroom's two on the side toward the camera (+z), and the attic's round one
            for (const z of [-1.65, 1.65])
            {
                place(lit2, framed(1.05, 0.95, 0.34), at({ x: x0, y: 1.35, z }));
            }
        }

        function addTrim3()
        {
            for (const x of [-0.85, 0.85])
            {
                place(lit2, framed(1.05, 0.95, 0.27), at({ x, y: 1.35, z: distance / 2, ry: Math.PI / 2 }));
            }

            const az = deep / 2;
            const ay = height2 + 0.55;
            lit2.glow.add({ geo: tube({ top: 0.3, bottom: 0.3, height: 0.04, sides: 16 }), color: 0, x: 0, y: ay, z: az, rot: [Math.PI / 2, 0, 0] });
            trim.add({ geo: new TorusGeometry(0.32, 0.05, 6, 18), color: TRIM, x: 0, y: ay, z: az + 0.02 });
            trim.add({ geo: rbox({ width: 0.6, height: 0.04, depth: 0.04, radius: 0.012 }), color: TRIM, x: 0, y: ay, z: az + 0.03 });
            trim.add({ geo: rbox({ width: 0.04, height: 0.6, depth: 0.04, radius: 0.012 }), color: TRIM, x: 0, y: ay, z: az + 0.03 });

            // the lantern by the door
            const lx = x0 - 0.12;
            const ly = 1.95;
            const lz = 0.75;
            trim.add({ geo: rbox({ width: 0.14, height: 0.03, depth: 0.03, radius: 0.01 }), color: IRON, x: x0 - 0.06, y: ly + 0.1, z: lz });
            lit2.glow.add({ geo: tube({ top: 0.065, bottom: 0.065, height: 0.15, sides: 6 }), color: 0, x: lx, y: ly, z: lz });
            trim.add({ geo: tube({ top: 0.02, bottom: 0.1, height: 0.07, sides: 6 }), color: IRON, x: lx, y: ly + 0.11, z: lz });
            trim.add({ geo: tube({ top: 0.075, bottom: 0.05, height: 0.03, sides: 6 }), color: IRON, x: lx, y: ly - 0.09, z: lz });

            for (let i = 0; i < HOUSE_TRIM_COUNT; i++)
            {
                const angle2 = i * Math.PI / 3 + Math.PI / 6;
                trim.add({ geo: rbox({ width: 0.012, height: 0.15, depth: 0.012, radius: 0.004 }), color: IRON, x: lx + Math.sin(angle2) * 0.066, y: ly, z: lz + Math.cos(angle2) * 0.066 });
            }

            trim.add({ geo: K.dot, color: IRON, x: lx, y: ly + 0.16, z: lz, rot: null, scale: 0.02 });
            snow.add({ geo: K.dome, color: SNOW, x: lx, y: ly + 0.13, z: lz, rot: null, scale: [0.085, 0.04, 0.085] });
        }
    }
}

export const PICKET = quietly(() =>
{
    const shape = new Shape();
    const hw    = 0.035;
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, 0.5);
    shape.quadraticCurveTo(hw, 0.55, 0, 0.6);
    shape.quadraticCurveTo(-hw, 0.55, -hw, 0.5);
    shape.closePath();
    const geometry = new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 3 });
    geometry.translate(0, 0, -0.015);

    return geometry;
});
