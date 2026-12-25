import { type BufferAttribute, LatheGeometry, type Matrix4, type Mesh, Vector2 } from 'three';
import { at, Build, K, quietly, rbox, shade, tube } from './kit';
import { G } from './render';

const LANTERN_PTS_COUNT           = 8;
const TORO_BUILD_COUNT            = 6;
const SERVING_COUNTER_BUILD_COUNT = 3;

export const HALL = {
    board:     0x7A4A30, board2:    0x86533A, boardSide: 0x6B4130, stone:     0x9AA4AC, step:      0x8E979E,
    post:      0x6B2E22, beam:      0x4A2418, frame:     0x5B3424, paper:     0xF7F1E3,
    tile:      0x4A5866, tileBed:   0x3B4652, tileDark:  0x2B333B, red:       0xC0392B, ink:       0x2B1A14, cap:       0x1B2430, gold:      0xF2C14E,
};
const SNOW      = 0xFFFFFF;
const END_GRAIN = 0x8A5A3B;

export function floorBoards({ width, distance, top, rx, ry }: { width: number; distance: number; top: number; rx: number; ry: number })
{
    const build  = new Build();
    const rows   = Math.round(8 * ry);
    const rw     = distance / rows;
    const span   = width / rx;
    const height = 0.08;
    build.add({ geo: rbox({ width, height: 0.2, depth: distance, radius: 0.02 }), color: HALL.boardSide, x: 0, y: top - height - 0.08, z: 0 });

    for (let row = 0; row < rows; row++)
    {
        const z     = -distance / 2 + rw * (row + 0.5);
        const i     = row % 8;
        const joint = (i * 97 + 40) % 256 / 256 * span;
        const cuts  = [-width / 2];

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
            build.add({ geo: rbox({ width: len, height, depth: +(rw - 0.03).toFixed(3), radius: 0.02 }), color: i % 2 ? HALL.board : HALL.board2, x: (cuts[index] + cuts[index + 1]) / 2, y: top - height / 2, z });
        }
    }

    return build;
}

export function kerb({ build, width, depth: distance, height, x, z }: { build: Build; width: number; depth: number; height: number; x: number; z: number })
{
    const len    = Math.max(width, distance);
    const time   = Math.min(width, distance);
    const ry     = distance > width ? Math.PI / 2 : 0;
    const run    = new Build();
    const count2 = Math.max(1, Math.round(len / 1.1));
    const bw     = len / count2;

    for (let i = 0; i < count2; i++)
    {
        const cx = -len / 2 + bw * (i + 0.5);
        run.add({ geo: rbox({ width: +(bw - 0.03).toFixed(3), height: height - 0.06, depth: time - 0.02, radius: 0.04 }), color: HALL.stone, x: cx, y: (height - 0.06) / 2, z: 0 });
        run.add({ geo: rbox({ width: +(bw - 0.02).toFixed(3), height: 0.07, depth: time, radius: 0.025 }), color: shade(HALL.stone, 1.07), x: cx, y: height - 0.035, z: 0 });
    }

    return build.addAll(run, at({ x, y: 0, z, ry }));
}

export function post({ radius, y0, stone, top }: { radius: number; y0: number; stone: number; top: number })
{
    const build = new Build();
    build.add({ geo: rbox({ width: radius * 2.7, height: 0.1, depth: radius * 2.7, radius: 0.035 }), color: HALL.step, x: 0, y: stone + 0.05, z: 0 });
    build.add({ geo: tube({ top: radius * 1.12, bottom: radius * 1.15, height: 0.16, sides: 10 }), color: HALL.ink, x: 0, y: stone + 0.18, z: 0 });
    build.add({ geo: tube({ top: radius, bottom: radius * 1.04, height: top - 0.12 - y0, sides: 10 }), color: HALL.post, x: 0, y: (top - 0.12 + y0) / 2, z: 0 });
    build.add({ geo: rbox({ width: radius * 2.5, height: 0.12, depth: radius * 2.5, radius: 0.03 }), color: HALL.beam, x: 0, y: top - 0.06, z: 0 });
    build.add({ geo: rbox({ width: radius * 2.7, height: 0.025, depth: radius * 2.7, radius: 0.01 }), color: shade(HALL.beam, 0.75), x: 0, y: top - 0.13, z: 0 });

    return build;
}

export function beam(len: number, height: number, distance: number)
{
    const build = new Build().add({ geo: rbox({ width: len, height, depth: distance, radius: 0.04 }), color: HALL.beam, x: 0, y: 0, z: 0 });

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.26, height: height * 0.78, depth: distance * 0.8, radius: 0.04 }), color: HALL.beam, x: scale * (len / 2 + 0.11), y: -0.02, z: 0 });
        build.add({ geo: rbox({ width: 0.02, height: height * 0.62, depth: distance * 0.62, radius: 0.008 }), color: END_GRAIN, x: scale * (len / 2 + 0.245), y: -0.02, z: 0 });
    }

    return build;
}

export const bracket = (len: number) => new Build().add({ geo: rbox({ width: len, height: 0.09, depth: 0.17, radius: 0.03 }), color: shade(HALL.beam, 1.15), x: 0, y: 0, z: 0 });

export function roofSlope({ len, depth, ridge, snow }: { len: number; depth: number; ridge: [number, number]; snow: Build })
{
    const build = new Build();
    const top   = 0.07;
    build.add({ geo: rbox({ width: len, height: 0.14, depth, radius: 0.03 }), color: HALL.tileBed, x: 0, y: 0, z: 0 });
    build.add({ geo: rbox({ width: len + 0.04, height: 0.12, depth: 0.09, radius: 0.025 }), color: HALL.beam, x: 0, y: -0.06, z: depth / 2 - 0.03 });
    const rows    = Math.round(len / 0.3);
    const pitch   = len / rows;
    const run     = depth - 0.3;
    const courses = Math.max(1, Math.round(run / 0.42));
    const cl      = run / courses;

    addHall();

    return build;

    function addHall()
    {
        for (let i = 0; i < rows; i++)
        {
            const x = -len / 2 + pitch * (i + 0.5);

            for (let column = 0; column < courses; column++)
            {
            // each course a little wider at its foot, lapping over the next one down
                build.add({ geo: tube({ top: 0.078, bottom: 0.064, height: +(cl + 0.04).toFixed(3), sides: 6, open: true }), color: HALL.tile, x, y: top, z: depth / 2 - run + cl * (column + 0.5), rot: [Math.PI / 2, 0, 0] });
            }

            build.add({ geo: tube({ top: 0.085, bottom: 0.085, height: 0.05, sides: 6 }), color: HALL.tileDark, x, y: top, z: depth / 2 + 0.01, rot: [Math.PI / 2, 0, 0] });
        }

        const [r0, r1] = ridge;
        const rl       = r1 - r0;
        const rm       = (r0 + r1) / 2;
        const rz       = -depth / 2 + 0.14;
        build.add({ geo: rbox({ width: rl, height: 0.16, depth: 0.26, radius: 0.04 }), color: HALL.tileDark, x: rm, y: top + 0.06, z: rz });
        build.add({ geo: tube({ top: 0.085, bottom: 0.085, height: rl, sides: 8 }), color: HALL.tile, x: rm, y: top + 0.15, z: rz, rot: [0, 0, Math.PI / 2] });

        for (const x of [r0, r1])
        {
            build.add({ geo: rbox({ width: 0.18, height: 0.3, depth: 0.3, radius: 0.05 }), color: HALL.tileDark, x, y: top + 0.12, z: rz });
        }

        // winter: snow over the upper slope and along the ridge, leaving the eave's tiles showing
        const sd = depth * 0.62;
        snow.add({ geo: rbox({ width: len - 0.3, height: 0.06, depth: sd, radius: 0.03 }), color: SNOW, x: 0, y: top + 0.09, z: -depth / 2 + 0.25 + sd / 2 });
        snow.add({ geo: tube({ top: 0.1, bottom: 0.1, height: rl - 0.1, sides: 8 }), color: SNOW, x: rm, y: top + 0.2, z: rz, rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.8] });
    }
}

export function upturn({ mesh, len, depth, lift }: { mesh: Mesh; len: number; depth: number; lift: number })
{
    const bufferAttribute = mesh.geometry.getAttribute('position') as BufferAttribute;
    const entry           = Math.min(2.4, len / 3);

    for (let i = 0; i < bufferAttribute.count; i++)
    {
        const progress = Math.min(1, Math.max(0, (Math.abs(bufferAttribute.getX(i)) - (len / 2 - entry)) / entry));
        const width    = Math.min(1, Math.max(0, (bufferAttribute.getZ(i) + depth / 2) / depth));

        if (progress > 0)
        {
            bufferAttribute.setY(i, bufferAttribute.getY(i) + lift * progress * progress * width * width);
        }
    }

    bufferAttribute.needsUpdate = true;
}

export function roofTip()
{
    const build     = new Build();
    const tileDark2 = HALL.tileDark;
    let x           = -0.42;
    let y           = -0.18;

    for (const [angle, left, radius] of [[0.15, 0.24, 0.085], [0.45, 0.2, 0.075], [0.85, 0.18, 0.065], [1.25, 0.14, 0.055]])
    {
        const dx = Math.cos(angle) * left;
        const dy = Math.sin(angle) * left;
        build.add({ geo: tube({ top: radius * 0.9, bottom: radius, height: left + 0.03, sides: 6 }), color: tileDark2, x: x + dx / 2, y: y + dy / 2, z: 0, rot: [0, 0, angle - Math.PI / 2] });
        x += dx;
        y += dy;
    }

    build.add({ geo: K.ball, color: tileDark2, x, y: y + 0.02, z: 0, rot: null, scale: 0.07 });
    build.add({ geo: K.ring, color: tileDark2, x: x - 0.04, y: y + 0.06, z: 0, rot: null, scale: [0.06, 0.06, 0.6] });

    return build;
}

const LANTERN = quietly(() =>
{
    const pts: Vector2[] = [];

    for (let i = 0; i <= LANTERN_PTS_COUNT; i++)
    {
        const y    = -0.93 + 1.86 * i / 8;
        const root = Math.sqrt(1 - y * y) * (i % 2 ? 0.955 : 1);
        pts.push(new Vector2(Math.max(0.52, root), y));
    }

    return new LatheGeometry(pts, 10);
});

export function chochin({ body, trim, scale, x, y, z, red }: { body: Build; trim: Build; scale: number; x: number; y: number; z: number; red: boolean })
{
    body.add({ geo: LANTERN, color: 0xFFFFFF, x, y, z, rot: null, scale: [0.22 * scale, 0.29 * scale, 0.22 * scale] });

    for (const distance of [-1, 1])
    {
        trim.add({ geo: tube({ top: 0.12 * scale, bottom: 0.125 * scale, height: 0.06 * scale, sides: 8 }), color: HALL.cap, x, y: y + distance * 0.265 * scale, z });
    }

    trim.add({ geo: K.ring, color: HALL.cap, x, y: y + 0.31 * scale, z, rot: null, scale: [0.03 * scale, 0.03 * scale, 0.6] });
    trim.add({ geo: K.post, color: HALL.ink, x, y: y - 0.33 * scale, z, rot: null, scale: [0.008 * scale, 0.07 * scale, 0.008 * scale] });
    trim.add({ geo: tube({ top: 0.014 * scale, bottom: 0.04 * scale, height: 0.13 * scale, sides: 6 }), color: red ? HALL.gold : HALL.red, x, y: y - 0.42 * scale, z });
    trim.add({ geo: K.dot, color: red ? HALL.gold : HALL.red, x, y: y - 0.36 * scale, z, rot: null, scale: 0.022 * scale });
}

export function shoji({ paper, wood, len, height, time, matrix }: { paper: Build; wood: Build; len: number; height: number; time: number; matrix: Matrix4 })
{
    const build  = new Build();
    const build2 = new Build();
    const frame2 = HALL.frame;
    const rail   = 0.08;
    const head   = 0.06;
    build.add({ geo: rbox({ width: len, height, depth: 0.04, radius: 0.01 }), color: HALL.paper, x: 0, y: height / 2, z: 0 });
    build2.add({ geo: rbox({ width: len, height: rail, depth: time, radius: 0.025 }), color: frame2, x: 0, y: rail / 2, z: 0 });
    build2.add({ geo: rbox({ width: len, height: head, depth: time, radius: 0.02 }), color: frame2, x: 0, y: height - head / 2, z: 0 });
    const count2 = Math.max(1, Math.round(len / 2));
    const pw     = len / count2;
    const sw     = 0.07;

    addCols();

    paper.addAll(build, matrix);
    wood.addAll(build2, matrix);

    function addCols()
    {
        for (let i = 0; i <= count2; i++)
        {
            const x = Math.min(len / 2 - sw / 2, Math.max(-len / 2 + sw / 2, -len / 2 + i * pw));
            build2.add({ geo: rbox({ width: sw, height, depth: time, radius: 0.02 }), color: frame2, x, y: height / 2, z: 0 });
        }

        const cols  = Math.max(2, Math.round(pw / 0.5));
        const inner = height - rail - head;
        const rows  = Math.max(2, Math.round(inner / 0.6));

        for (let i = 0; i < count2; i++)
        {
            for (let index = 1; index < cols; index++)
            {
                build2.add({ geo: G.box, color: frame2, x: -len / 2 + i * pw + index * pw / cols, y: rail + inner / 2, z: 0, rot: null, scale: [0.025, inner, time * 0.5] });
            }
        }

        for (let row = 1; row < rows; row++)
        {
            build2.add({ geo: G.box, color: frame2, x: 0, y: rail + row * inner / rows, z: 0, rot: null, scale: [len - 0.04, 0.025, time * 0.5] });
        }
    }
}

export function torii(span: number, y0: number, snow: Build)
{
    const build = new Build();
    const red   = HALL.red;
    const ink   = HALL.ink;

    for (const scale of [-1, 1])
    {
        const x = scale * span / 2;
        build.add({ geo: rbox({ width: 0.62, height: 0.15, depth: 0.62, radius: 0.05 }), color: HALL.step, x, y: y0 - 0.06, z: 0 });
        build.add({ geo: tube({ top: 0.19, bottom: 0.215, height: 3.84, sides: 12 }), color: red, x, y: y0 + 1.92, z: 0 });
        build.add({ geo: tube({ top: 0.235, bottom: 0.24, height: 0.36, sides: 12 }), color: ink, x, y: y0 + 0.18, z: 0 });
        build.add({ geo: K.ring, color: shade(ink, 1.6), x, y: y0 + 0.37, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.23, 0.23, 0.3] });
        // the wedges holding the nuki
        build.add({ geo: rbox({ width: 0.07, height: 0.26, depth: 0.33, radius: 0.02 }), color: shade(ink, 1.3), x: x + scale * 0.26, y: y0 + 3.4, z: 0 });
    }

    // the nuki, its ends past the posts
    build.add({ geo: rbox({ width: span + 1.05, height: 0.2, depth: 0.3, radius: 0.04 }), color: ink, x: 0, y: y0 + 3.4, z: 0 });
    // the strut in the middle, between the nuki and the kasagi
    build.add({ geo: rbox({ width: 0.32, height: 0.26, depth: 0.22, radius: 0.03 }), color: red, x: 0, y: y0 + 3.63, z: 0 });
    // the shimaki (a darker red) and the kasagi over it, in short lengths that rise toward the ends
    build.add({ geo: rbox({ width: span + 1.5, height: 0.2, depth: 0.38, radius: 0.04 }), color: shade(red, 0.78), x: 0, y: y0 + 3.86, z: 0 });
    const count2 = 12;
    const width  = span + 2.25;
    const sl     = width / count2;
    const lift   = (x: number) => 0.24 * Math.pow(Math.abs(x) / (width / 2), 3);

    addLift();

    return build;

    function addLift()
    {
        for (let i = 0; i < count2; i++)
        {
            const xa    = -width / 2 + i * sl;
            const xb    = xa + sl;
            const ya    = lift(xa);
            const yb    = lift(xb);
            const angle = Math.atan2(yb - ya, sl);
            build.add({ geo: rbox({ width: +(sl + 0.04).toFixed(3), height: 0.16, depth: 0.46, radius: 0.04 }), color: red, x: (xa + xb) / 2, y: y0 + 4.04 + (ya + yb) / 2, z: 0, rot: [0, 0, angle] });
            snow.add({ geo: rbox({ width: +(sl + 0.03).toFixed(3), height: 0.05, depth: 0.4, radius: 0.02 }), color: SNOW, x: (xa + xb) / 2, y: y0 + 4.13 + (ya + yb) / 2, z: 0, rot: [0, 0, angle] });
        }
    }
}

export function signBoard(width: number, height: number)
{
    const build = new Build();
    build.add({ geo: rbox({ width, height, depth: 0.07, radius: 0.03 }), color: HALL.ink, x: 0, y: 0, z: -0.045 });

    for (const scale of [-1, 1])
    {
        build.add({ geo: K.ring, color: HALL.gold, x: scale * width * 0.32, y: height / 2 + 0.02, z: -0.04, rot: null, scale: [0.035, 0.035, 0.6] });
    }

    return build;
}

export function norenRod(len: number)
{
    const build = new Build().add({ geo: tube({ top: 0.03, bottom: 0.03, height: len, sides: 8 }), color: HALL.frame, x: 0, y: 0, z: 0, rot: [0, 0, Math.PI / 2] });

    for (const scale of [-1, 1])
    {
        build.add({ geo: K.ball, color: HALL.ink, x: scale * len / 2, y: 0, z: 0, rot: null, scale: 0.045 });
    }

    return build;
}

export function toro(glow: Build, snow: Build)
{
    const build  = new Build();
    const base   = 0x9AA4AC;
    const pillar = 0xA7B0B8;
    const roof   = 0x8A949C;
    build.add({ geo: tube({ top: 0.3, bottom: 0.34, height: 0.12, sides: 6 }), color: base, x: 0, y: 0.06, z: 0 });
    build.add({ geo: tube({ top: 0.22, bottom: 0.27, height: 0.08, sides: 6 }), color: shade(base, 1.05), x: 0, y: 0.16, z: 0 });
    build.add({ geo: tube({ top: 0.13, bottom: 0.16, height: 0.64, sides: 8 }), color: pillar, x: 0, y: 0.52, z: 0 });
    build.add({ geo: K.ring, color: shade(pillar, 0.9), x: 0, y: 0.5, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.15, 0.15, 0.4] });
    build.add({ geo: tube({ top: 0.3, bottom: 0.19, height: 0.16, sides: 6 }), color: base, x: 0, y: 0.91, z: 0 });
    build.add({ geo: rbox({ width: 0.55, height: 0.05, depth: 0.55, radius: 0.02 }), color: pillar, x: 0, y: 1.015, z: 0 });
    build.add({ geo: rbox({ width: 0.55, height: 0.05, depth: 0.55, radius: 0.02 }), color: pillar, x: 0, y: 1.385, z: 0 });

    addGlow();

    build.add({ geo: tube({ top: 0.06, bottom: 0.08, height: 0.06, sides: 8 }), color: roof, x: 0, y: 1.72, z: 0 });
    build.add({ geo: K.ball, color: roof, x: 0, y: 1.8, z: 0, rot: null, scale: 0.085 });
    build.add({ geo: tube({ top: 0, bottom: 0.05, height: 0.08, sides: 8 }), color: roof, x: 0, y: 1.9, z: 0 });
    snow.add({ geo: tube({ top: 0.1, bottom: 0.5, height: 0.18, sides: 6 }), color: SNOW, x: 0, y: 1.625, z: 0 });

    return build;

    function addGlow()
    {
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
        {
            build.add({ geo: rbox({ width: 0.1, height: 0.34, depth: 0.1, radius: 0.02 }), color: pillar, x: dx * 0.225, y: 1.2, z: dz * 0.225 });
        }

        glow.add({ geo: rbox({ width: 0.36, height: 0.33, depth: 0.36, radius: 0.03 }), color: 0xFFFFFF, x: 0, y: 1.2, z: 0 });
        build.add({ geo: tube({ top: 0.6, bottom: 0.62, height: 0.06, sides: 6 }), color: roof, x: 0, y: 1.44, z: 0 });
        build.add({ geo: tube({ top: 0.13, bottom: 0.6, height: 0.22, sides: 6 }), color: roof, x: 0, y: 1.58, z: 0 });

        for (let i = 0; i < TORO_BUILD_COUNT; i++)
        {
            const angle = i * Math.PI / 3;
            build.add({ geo: K.dot, color: roof, x: Math.sin(angle) * 0.62, y: 1.5, z: Math.cos(angle) * 0.62, rot: null, scale: [0.06, 0.08, 0.06] });
        }
    }
}

export function steppingStone({ build, x, z, ry, sx, sz, color }: { build: Build; x: number; z: number; ry: number; sx: number; sz: number; color: number })
{
    build.add({ geo: tube({ top: 1, bottom: 1.05, height: 1, sides: 10 }), color: shade(color, 0.92), x, y: 0.02, z, rot: [0, ry, 0], scale: [sx, 0.04, sz] });
    build.add({ geo: K.dome, color, x, y: 0.035, z, rot: [0, ry, 0], scale: [sx * 0.97, 0.045, sz * 0.97] });
}

const PADS     = [[0.05, 0.36, 0.02, 0.5, 0.17], [-0.12, 0.62, -0.05, 0.36, 0.15], [0.16, 0.66, 0.08, 0.26, 0.12], [0.02, 0.92, 0, 0.27, 0.15]];
const TIP_GOLD = 0xF2B640;

export function niwaki({ trunk, pads, drift, x, z, ry }: { trunk: Build; pads: Build; drift: Build; x: number; z: number; ry: number })
{
    const matrix = at({ x, y: 0, z, ry });
    const build  = new Build();
    const point  = new Build();
    const build2 = new Build();
    let px       = 0;
    let py       = 0;

    for (const [nx, ny, radius] of [[0.07, 0.36, 0.065], [-0.05, 0.7, 0.05], [0.02, 0.96, 0.035]])
    {
        const dx       = nx - px;
        const dy       = ny - py;
        const distance = Math.hypot(dx, dy);
        build.add({ geo: tube({ top: radius * 0.8, bottom: radius, height: distance + 0.04, sides: 6 }), color: 0xFFFFFF, x: (px + nx) / 2, y: (py + ny) / 2, z: 0, rot: [0, 0, -Math.atan2(dx, dy)] });
        px = nx;
        py = ny;
    }

    for (const [x0, y0, z0, radius2, height] of PADS)
    {
        point.add({ geo: K.ball, color: 0xFFFFFF, x: x0, y: y0, z: z0, rot: null, scale: [radius2, height, radius2 * 0.92] });
        build2.add({ geo: K.dome, color: 0xFFFFFF, x: x0, y: y0 + height * 0.45, z: z0, rot: null, scale: [radius2 * 0.82, height * 0.6, radius2 * 0.76] });
    }

    trunk.addAll(build, matrix);
    pads.addAll(point, matrix);
    drift.addAll(build2, matrix);
}

// What a pine like that has on top of its pads in autumn.
export function goldenTips({ tips, x, z, ry }: { tips: Build; x: number; z: number; ry: number })
{
    const gold = new Build();

    for (const [padX, y, padZ, radius, height] of PADS)
    {
        gold.add({ geo: K.dome, color: TIP_GOLD, x: padX, y: y + height * 0.84, z: padZ, rot: null, scale: [radius * 0.42, height * 0.32, radius * 0.38] });
    }

    tips.addAll(gold, at({ x, y: 0, z, ry }));
}

// ---------- tea tables ----------
const TABLE_WOOD = 0x6B4A2E;
const LEG        = 0x4A3220;
const STOOL      = 0xC0392B;

export function teaTable(top: number)
{
    const build = new Build();
    build.add({ geo: tube({ top: 1, bottom: 1, height: 1, sides: 18 }), color: TABLE_WOOD, x: 0, y: top, z: 0, rot: null, scale: [0.4, 0.06, 0.31] });
    build.add({ geo: tube({ top: 1, bottom: 1, height: 1, sides: 18 }), color: shade(TABLE_WOOD, 0.8), x: 0, y: top - 0.035, z: 0, rot: null, scale: [0.39, 0.03, 0.3] });
    build.add({ geo: tube({ top: 0.05, bottom: 0.065, height: top - 0.06, sides: 8 }), color: LEG, x: 0, y: (top - 0.06) / 2, z: 0 });
    build.add({ geo: rbox({ width: 0.22, height: 0.05, depth: 0.22, radius: 0.02 }), color: LEG, x: 0, y: top - 0.08, z: 0 });
    build.add({ geo: tube({ top: 0.2, bottom: 0.24, height: 0.05, sides: 12 }), color: LEG, x: 0, y: 0.025, z: 0 });

    return build;
}

export function stool()
{
    const build = new Build();
    build.add({ geo: tube({ top: 0.21, bottom: 0.22, height: 0.44, sides: 12 }), color: STOOL, x: 0, y: 0.22, z: 0 });

    for (const y of [0.07, 0.38])
    {
        build.add({ geo: K.ring, color: LEG, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.218, 0.218, 0.3] });
    }

    build.add({ geo: K.dome, color: shade(STOOL, 1.12), x: 0, y: 0.44, z: 0, rot: null, scale: [0.2, 0.05, 0.2] });

    return build;
}

export function wagasa({ height, top, radius, rise, snow }: { height: number; top: number; radius: number; rise: number; snow: Build })
{
    const build = new Build();
    const red   = STOOL;
    const wood  = TABLE_WOOD;
    const ribs  = 16;
    const y0    = top - rise / 2;
    build.add({ geo: tube({ top: 0.035, bottom: 0.04, height, sides: 8 }), color: wood, x: 0, y: height / 2, z: 0 });
    build.add({ geo: K.ring, color: shade(wood, 0.7), x: 0, y: height * 0.55, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.04, 0.04, 0.4] });
    build.add({ geo: tube({ top: 0.1, bottom: 0.13, height: 0.08, sides: 8 }), color: 0x8E979E, x: 0, y: 0.04, z: 0 });
    build.add({ geo: tube({ top: 0.03, bottom: radius, height: rise, sides: ribs }), color: red, x: 0, y: top, z: 0 });
    build.add({ geo: tube({ top: radius * 1.005, bottom: radius, height: 0.025, sides: ribs, open: true }), color: shade(red, 0.75), x: 0, y: y0 + 0.012, z: 0 });
    const slope    = Math.atan2(rise, radius);
    const distance = Math.hypot(rise, radius);

    addBox();

    build.add({ geo: K.ring, color: 0xF7F1E3, x: 0, y: top + rise * 0.22 + 0.01, z: 0, rot: [Math.PI / 2, 0, 0], scale: [radius * 0.28, radius * 0.28, 0.35] });
    build.add({ geo: K.dome, color: shade(red, 0.6), x: 0, y: top + rise / 2 - 0.01, z: 0, rot: null, scale: [0.07, 0.05, 0.07] });
    snow.add({ geo: tube({ top: 0.04, bottom: radius * 0.45, height: rise * 0.45, sides: ribs }), color: SNOW, x: 0, y: top + rise * 0.27 + 0.03, z: 0 });

    return build;

    function addBox()
    {
        for (let i = 0; i < ribs; i++)
        {
            const angle = i * Math.PI * 2 / ribs;
            const cx    = Math.sin(angle);
            const cz    = Math.cos(angle);
            const mid   = radius / 2;
            build.add({ geo: G.box, color: shade(red, 0.72), x: cx * mid, y: top + 0.012, z: cz * mid, rot: [0, angle - Math.PI / 2, -slope], scale: [distance, 0.016, 0.018] });

            if (i % 2 === 0)
            {
            // the struts under it, from a runner on the pole out to the ribs
                const sr = radius * 0.55;
                const sy = y0 - 0.01;
                const ry = sy - 0.3;
                const sl = Math.hypot(sr, sy - ry);
                build.add({ geo: G.box, color: wood, x: cx * sr / 2, y: (sy + ry) / 2, z: cz * sr / 2, rot: [0, angle - Math.PI / 2, Math.atan2(sy - ry, sr)], scale: [sl, 0.014, 0.014] });
            }
        }
    }
}

export function servingCounter({ width, depth: distance, height, bell }: { width: number; depth: number; height: number; bell: [number, number] })
{
    const build = new Build();
    const wood  = 0x6B4A2E;
    const top   = 0x8A5A3B;
    const red   = 0xC0392B;
    const bh    = height - 0.05;
    build.add({ geo: rbox({ width: width - 0.04, height: 0.08, depth: distance - 0.04, radius: 0.02 }), color: shade(wood, 0.7), x: 0, y: 0.04, z: 0 });
    build.add({ geo: rbox({ width, height: bh - 0.08, depth: distance, radius: 0.035 }), color: wood, x: 0, y: 0.08 + (bh - 0.08) / 2, z: 0 });

    addShade();

    const [bx, bz] = bell;
    build.add({ geo: tube({ top: 0.06, bottom: 0.06, height: 0.015, sides: 10 }), color: 0x7A5A2A, x: bx, y: height + 0.008, z: bz });
    build.add({ geo: K.dome, color: 0xF2C14E, x: bx, y: height + 0.015, z: bz, rot: null, scale: [0.06, 0.055, 0.06] });
    build.add({ geo: K.dot, color: 0xF2C14E, x: bx, y: height + 0.075, z: bz, rot: null, scale: 0.014 });

    return build;

    function addShade()
    {
        for (const scale of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.05, height: bh - 0.12, depth: 0.03, radius: 0.012 }), color: shade(wood, 1.15), x: scale * (width / 2 - 0.03), y: 0.08 + (bh - 0.08) / 2, z: distance / 2 + 0.005 });
        }

        build.add({ geo: rbox({ width: width + 0.1, height: 0.05, depth: distance + 0.08, radius: 0.02 }), color: top, x: 0, y: height - 0.025, z: 0 });
        build.add({ geo: rbox({ width: width + 0.12, height: 0.02, depth: 0.03, radius: 0.008 }), color: shade(top, 1.15), x: 0, y: height - 0.04, z: distance / 2 + 0.045 });
        // the cloth, in three panels hung from a rod under the top
        const cw = (width - 0.1) / 3;
        build.add({ geo: tube({ top: 0.015, bottom: 0.015, height: width - 0.06, sides: 6 }), color: 0x4A3220, x: 0, y: height - 0.075, z: distance / 2 + 0.02, rot: [0, 0, Math.PI / 2] });

        for (let i = 0; i < SERVING_COUNTER_BUILD_COUNT; i++)
        {
            const x = -(width - 0.1) / 2 + cw * (i + 0.5);
            build.add({ geo: rbox({ width: +(cw - 0.03).toFixed(3), height: 0.3, depth: 0.02, radius: 0.008 }), color: red, x, y: height - 0.22, z: distance / 2 + 0.011 });
            build.add({ geo: rbox({ width: +(cw - 0.03).toFixed(3), height: 0.04, depth: 0.024, radius: 0.008 }), color: shade(red, 0.72), x, y: height - 0.35, z: distance / 2 + 0.011 });
        }
    }
}

export function tray()
{
    const build = new Build();
    const color = 0x8E2B2B;
    build.add({ geo: tube({ top: 0.3, bottom: 0.29, height: 0.03, sides: 18 }), color, x: 0, y: 0, z: 0 });
    build.add({ geo: K.ring, color: shade(color, 0.7), x: 0, y: 0.016, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.305, 0.305, 0.22] });
    build.add({ geo: tube({ top: 0.2, bottom: 0.2, height: 0.004, sides: 18 }), color: shade(color, 1.12), x: 0, y: 0.016, z: 0 });

    return build;
}
