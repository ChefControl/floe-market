import { AdditiveBlending, BackSide, BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { DEN_BAR } from './ecs/cellarPlan';
import { Build, K, quietly, rbox, shade, tube } from './kit';
import { ARENA, type CellarRoom, CRAFT, DEN, DOORS, GROW, KITCHEN, LANDING, LOANS, PREP, ROOMS } from './layout';
import { canvasTex, FONT, G, mat, mesh, MINCHO, rr } from './render';
import { ACROSS_X_THRESHOLD, BENCH_TOP_STEP_COUNT, CELLAR_BUILD_COUNT, CELLAR_SCALE_COUNT, CELLAR_SIDE_LIMIT, CELLAR_STEP_COUNT, CY, DIRT_STEP_COUNT_5, DIRT_STEP_COUNT_6, DIRT_STEP_COUNT_7, DIRT_STEP_COUNT_8, DIRT_THRESHOLD_VALUE, LANTERN_PAPER, RING, RING_FOOT, RING_HALF, RING_R, RING_TOP, STRAW, WOOD, WOOD_DARK, add, box, cellar, compute, later, parts, type Rect } from './cellarFloor';
import { FRAME_H, WALL, lantern } from './cellarWalls';

const acrossX = (time: (typeof DOORS)[number]) => !Object.values(ROOMS).some(radius => Math.abs(radius.x1 - time.x0) < ACROSS_X_THRESHOLD || Math.abs(radius.x0 - time.x1) < ACROSS_X_THRESHOLD);
later(() =>
{
    for (const time of DOORS)
    {

        if (time.b === 'den' || (time.a === 'resto' && time.b === 'wing'))
        {
            continue;
        }

        const ax     = acrossX(time);
        const cx     = (time.x0 + time.x1) / 2;
        const cz     = (time.z0 + time.z1) / 2;
        const width2 = (ax ? time.x1 - time.x0 : time.z1 - time.z0) + 0.6;

        const chooseGroup = () =>
        {
            if (time.b === 'grow')
            {
                return parts.grow;
            }

            if (time.b === 'loans' || time.b === 'vip' || time.b === 'cards')
            {
                return parts.den;
            }

            return cellar;
        };

        const group = chooseGroup();

        for (const scale2 of [-1, 1])
        {
            ax ? box({ parent: group, color: WOOD_DARK, x: cx + scale2 * width2 / 2, y: CY + FRAME_H / 2, z: cz, sx: 0.2, sy: FRAME_H, sz: 0.22 }) : box({ parent: group, color: WOOD_DARK, x: cx, y: CY + FRAME_H / 2, z: cz + scale2 * width2 / 2, sx: 0.22, sy: FRAME_H, sz: 0.2 });
        }

        ax ? box({ parent: group, color: WOOD_DARK, x: cx, y: CY + FRAME_H, z: cz, sx: width2 + 0.3, sy: 0.2, sz: 0.26 }) : box({ parent: group, color: WOOD_DARK, x: cx, y: CY + FRAME_H, z: cz, sx: 0.26, sy: 0.2, sz: width2 + 0.3 });
    }
});

function sign({ text, x, y, z, parent = cellar, width: width2 = 1.3 }: { text: string; x: number; y: number; z: number; parent?: Object3D; width?: number })
{
    const height = width2 * 0.3;
    const tex    = canvasTex(256, 77, (context, cw, ch) =>
    {
        context.fillStyle = '#15181D';
        rr({ context, x: 4, y: 4, width: cw - 8, height: ch - 8, radius: 16 });
        context.fill();
        context.fillStyle = '#F2C14E';
        context.font = '800 44px ' + FONT;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        // (a long name's squeezed to fit)
        const factor = Math.min(1, (cw - 30) / context.measureText(text).width);
        context.save();
        context.translate(cw / 2, ch / 2 + 3);
        context.scale(factor, 1);
        context.fillText(text, 0, 0);
        context.restore();
    });
    const edge  = mat(0x15181D);
    const mesh2 = add(parent, new Mesh(new BoxGeometry(width2, height, 0.04), [edge, edge, edge, edge, new MeshBasicMaterial({ map: tex.tex }), edge]));
    mesh2.position.set(x, CY + y, z);
}

const onLow       = (radius: Rect) => radius.z0 - 0.3 + 0.1;
const onTall      = (radius: Rect) => radius.z0 - 0.1;
const onRail      = WALL + 0.08 + 0.2;
const mid         = (radius: Rect) => (radius.x0 + radius.x1) / 2;
export const door = (to: CellarRoom) => DOORS.find(time => time.b === to)!;
later(() =>
{
    sign({ text: 'RING', x: mid(ARENA), y: 2.85, z: onTall(ARENA), parent: cellar, width: 2.2 });
    sign({ text: 'KITCHEN', x: KITCHEN.x1 - 0.95, y: onRail, z: onLow(KITCHEN) - 0.1 });

    sign({ text: 'COOKWARE', x: 8.45, y: onRail, z: onLow(CRAFT) - 0.1, parent: cellar, width: 1.6 });
    // (the prep hall's stands on the rail of its back wall, the stone one or the plank one after it: the two are as high)
    sign({ text: 'PREP', x: mid(PREP) - 1.5, y: onRail, z: onLow(PREP) - 0.1 });
    sign({ text: 'GROW ROOM', x: mid(GROW), y: 2.85, z: onTall(GROW), parent: parts.grow, width: 2.2 });
    sign({ text: 'OFFICE', x: (door('office').x0 + door('office').x1) / 2, y: FRAME_H + 0.3, z: LANDING.z0 - 0.15, parent: cellar, width: 1.15 });
    // (the Undertow's high on its back wall, over the bar's shelves)
    sign({ text: 'THE UNDERTOW', x: (DEN_BAR.x0 + DEN_BAR.x1) / 2, y: 2.3, z: onLow(DEN) + 0.06, parent: parts.den, width: 1.9 });
    sign({ text: 'LOANS', x: mid(LOANS) + 1.05, y: 2.45, z: onLow(LOANS) + 0.06, parent: parts.den, width: 1.2 });
});
later(() =>
{
    { let x = ARENA.x0 + 1.5;

        for (let  i = 0; x <= ARENA.x1 - 1; x += 2.4, i++)
        {
            lantern({ parent: cellar, x, y: CY + 3.6, z: ARENA.z0 + 0.1, red: i % 2 === 0 });
        }
    }

    { let z = ARENA.z0 + 1.5;

        for (let  i = 0; z <= ARENA.z1 - 1; z += 2.4, i++)
        {
            lantern({ parent: cellar, x: ARENA.x0 + 0.1, y: CY + 3.6, z, red: i % 2 === 1 });
        }
    }
});

export const sag = ({ vector, second, drop, count: count2 }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count2 + 1 }, (_, i) =>
{
    const time  = i / count2;
    const point = vector.clone().lerp(second, time);
    point.y -= drop * 4 * time * (1 - time);

    return point;
});
export const PIT_STEPS = [{ out: 0.28, top: 0.42 }, { out: 0.74, top: 0.22 }];
const CORDON           = RING_HALF + RING_FOOT + 0.15;
const PIT_PX           = 512 / (RING_HALF * 2);
later(() => quietly(() =>
{
    const group = add(cellar, new Group());
    group.position.copy(RING);
    const build = new Build();
    const thin  = new Build();
    const right = RING_TOP;
    // the mound, and the bales round its sides, two rows, bound in rope
    build.add({ geo: rbox({ width: RING_HALF * 2 - 0.2, height: right - 0.02, depth: RING_HALF * 2 - 0.2, radius: 0.04 }), color: 0x4A3826, x: 0, y: (right - 0.02) / 2, z: 0 });
    const BALE_LEN = 2.15;
    const baleGeo  = new CylinderGeometry(0.15, 0.15, BALE_LEN, 10);
    const band     = new TorusGeometry(0.152, 0.022, 4, 12);

    addBeam();

    // the dirt on top: Mr. Fugu's name sprayed in a corner, a chalk puffer in another, the tallies, scuffs and stones
    const dirt = canvasTex(512, 512, (cx, width2, height2) =>
    {
        cx.fillStyle = '#7A5A3E';
        cx.fillRect(0, 0, width2, height2);
        const radius = RING_R * PIT_PX;
        const ring   = cx.createRadialGradient(width2 / 2, height2 / 2, radius * 0.5, width2 / 2, height2 / 2, radius);
        ring.addColorStop(0, 'rgba(160,125,90,.25)');
        ring.addColorStop(1, 'rgba(160,125,90,0)');
        cx.fillStyle = ring;
        cx.fillRect(0, 0, width2, height2);

        const rnd = (i: number) =>
        {
            const x = Math.sin(i * 12.9898 + 0.7) * 43758.5453;

            return x - Math.floor(x);
        };

        cx.fillStyle = 'rgba(30,18,8,.25)';

        drawRnd();

        drawBeginPath5();

        function drawRnd()
        {
            for (let i = 0; i < DIRT_STEP_COUNT_5; i++)
            {
                cx.beginPath();
                cx.ellipse(rnd(i * 3) * width2, rnd(i * 7) * height2, 6 + rnd(i) * 14, 4 + rnd(i + 1) * 8, rnd(i + 2) * 3, 0, Math.PI * 2);
                cx.fill();
            }

            for (let i = 0; i < DIRT_STEP_COUNT_6; i++)
            {
                cx.fillStyle = i % 3 ? 'rgba(40,25,12,.18)' : 'rgba(220,190,150,.16)';
                cx.fillRect(rnd(i + 0.5) * width2, rnd(i + 0.25) * height2, 2, 2);
            }

            cx.save();
            cx.translate(width2 * 0.84, height2 * 0.84);
            cx.rotate(-0.5);
            cx.fillStyle = 'rgba(200,40,30,.75)';
            cx.font = `800 46px ${MINCHO}`;
            cx.textAlign = 'center';
            cx.fillText('河豚', 0, 0);
            cx.restore();
            cx.strokeStyle = 'rgba(240,235,225,.65)';
            cx.lineWidth = 4;
            cx.beginPath();
            cx.arc(width2 * 0.16, height2 * 0.16, 22, 0, Math.PI * 2);
            cx.stroke();
        }

        function drawBeginPath5()
        {
            for (let i = 0; i < DIRT_STEP_COUNT_7; i++)
            {
                const angle2 = (i / 8) * Math.PI * 2;
                cx.beginPath();
                cx.moveTo(width2 * 0.16 + Math.cos(angle2) * 22, height2 * 0.16 + Math.sin(angle2) * 22);
                cx.lineTo(width2 * 0.16 + Math.cos(angle2) * 31, height2 * 0.16 + Math.sin(angle2) * 31);
                cx.stroke();
            }

            cx.strokeStyle = 'rgba(240,235,225,.5)';
            cx.lineWidth = 3;

            for (let i = 0; i < DIRT_STEP_COUNT_8; i++)
            {
                const x = width2 * 0.72 + (i % 5) * 9;
                const y = height2 * 0.12 + Math.floor(i / 5) * 30;
                cx.beginPath();
                cx.moveTo(x, y);
                cx.lineTo(x + (i % 5 === DIRT_THRESHOLD_VALUE ? -36 : 0), y + 22);
                cx.stroke();
            }
        }
    });
    const top = add(group, new Mesh(new PlaneGeometry(RING_HALF * 2 - 0.24, RING_HALF * 2 - 0.24), new MeshLambertMaterial({ map: dirt.tex })));
    top.rotation.x = -Math.PI / 2;
    top.position.y = right + 0.002;
    top.receiveShadow = true;
    // a sign leaning on the chain, south, for the crowd
    const sign = canvasTex(256, 96, (cx, width2, height2) =>
    {
        cx.fillStyle = '#B79363';
        cx.fillRect(0, 0, width2, height2);
        cx.fillStyle = 'rgba(0,0,0,.12)';

        for (let y = 0; y < height2; y += 24)
        {
            cx.fillRect(0, y, width2, 2);
        }

        cx.fillStyle = '#B5281E';
        cx.font = `800 40px ${FONT}`;
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText('NO REFUNDS', width2 / 2, height2 / 2 + 4);
    });
    const board = add(group, new Mesh(new PlaneGeometry(1.3, 0.5), new MeshLambertMaterial({ map: sign.tex, side: DoubleSide })));
    board.position.set(1.6, 0.62, CORDON + 0.06);
    board.rotation.x = -0.25;

    function addBeam()
    {
        for (let side = 0; side < CELLAR_SIDE_LIMIT; side++)
        {
            const angle = (side * Math.PI) / 2;
            const nx    = Math.cos(angle);
            const nz    = Math.sin(angle);
            const out   = RING_HALF - 0.08;
            // (lying along the side: along z on the east and west, along x on the north and south)
            const alongZ                            = side % 2 === 0;
            const rot: [number, number, number]     = alongZ ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
            const bandRot: [number, number, number] = alongZ ? [0, 0, 0] : [0, Math.PI / 2, 0];

            for (const [row, alongs] of [[0, [-2.2, 0, 2.2]], [1, [-1.1, 1.1]]] as const)
            {
                alongs.forEach((along2, i) =>
                {
                    const x = nx * out - nz * along2;
                    const z = nz * out + nx * along2;
                    const y = 0.15 + row * 0.29;
                    build.add({ geo: baleGeo, color: (i + row + side) % 2 ? STRAW : 0xC9AE68, x, y, z, rot });

                    for (const factor of [-0.7, 0, 0.7])
                    {
                        build.add({ geo: band, color: 0x6E5530, x: x - nz * factor, y, z: z + nx * factor, rot: bandRot });
                    }
                });
            }
        }

        // the hawser: two strands twisted round each other, round the ring
        addStandRails();

        // (the dish's inside, dark, so it reads as a dish from below the rim)
        add(group, mesh({ geo: new ConeGeometry(0.74, 0.44, 24, 1, true), material: new MeshLambertMaterial({ color: 0x24302A, side: BackSide }), x: 0, y: 5.75, z: 0 }));
        const beam = add(group, mesh({ geo: new ConeGeometry(3.3, 5.5, 32, 1, true), material: new MeshBasicMaterial({ color: 0xFFE2A0, transparent: true, opacity: 0.045, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }) }));
        beam.position.y = 5.55 - 2.75;
        beam.renderOrder = 2;

        function addStandRails()
        {
            for (const ph of [0, Math.PI])
            {
                const pts = Array.from({ length: 480 }, (_, i) =>
                {
                    const angle2 = (i / 480) * Math.PI * 2;
                    const tw     = angle2 * 90 + ph;

                    return compute(Math.cos(angle2) * (RING_R + 0.055 * Math.cos(tw)), right + 0.07 + 0.055 * Math.sin(tw), Math.sin(angle2) * (RING_R + 0.055 * Math.cos(tw)));
                });
                build.add({ geo: new TubeGeometry(new CatmullRomCurve3(pts, true), 720, 0.07, 6, true), color: ph ? 0x9C8050 : 0xB79A62, x: 0, y: 0, z: 0 });
            }

            // the chalk lines they crouch behind
            for (const scale2 of [-1, 1])
            {
                thin.add({ geo: rbox({ width: 0.08, height: 0.012, depth: 0.7, radius: 0.004 }), color: 0xEDE6D8, x: scale2 * 0.42, y: right + 0.008, z: 0 });
            }

            // the pallets up to it, east and west: slats on bearers
            for (const scale3 of [-1, 1])
            {
                for (const { out, top } of PIT_STEPS)
                {
                    const x = scale3 * (RING_HALF + out);
                    build.add({ geo: rbox({ width: 0.42, height: top - 0.05, depth: 1.25, radius: 0.02 }), color: 0x6A4E32, x, y: (top - 0.05) / 2, z: 0 });

                    for (let j = 0; j < CELLAR_BUILD_COUNT; j++)
                    {
                        build.add({ geo: rbox({ width: 0.44, height: 0.04, depth: 0.2, radius: 0.01 }), color: j % 2 ? 0x9A7A52 : 0xA88760, x, y: top - 0.02, z: -0.6 + j * 0.3 });
                    }
                }
            }

            const color2 = RING_HALF - 0.55;
            const lip    = new TorusGeometry(1, 0.1, 5, 16);
            addPosts();

            // the dish lamp, on its chain, over the middle
            build.add({ geo: new ConeGeometry(0.75, 0.45, 24, 1, true), color: 0x3D5A45, x: 0, y: 5.75, z: 0 });
            build.add({ geo: tube({ top: 0.02, bottom: 0.02, height: 3.4, sides: 5 }), color: 0x555555, x: 0, y: 7.6, z: 0 });
            add(group, build.mesh({ cast: true }));
            add(group, thin.mesh({ cast: false }));
            add(group, mesh({ geo: G.sphere, material: LANTERN_PAPER, x: 0, y: 5.57, z: 0 })).scale.setScalar(0.16);

            function addPosts()
            {
                build.add({ geo: tube({ top: 0.2, bottom: 0.17, height: 0.32, sides: 12 }), color: 0x8A9096, x: color2, y: right + 0.16, z: -color2 });
                thin.add({ geo: lip, color: 0x9AA0A6, x: color2, y: right + 0.32, z: -color2, rot: [Math.PI / 2, 0, 0], scale: 0.2 });
                thin.add({ geo: tube({ top: 0.185, bottom: 0.185, height: 0.02, sides: 12 }), color: 0xF4F1EA, x: color2, y: right + 0.322, z: -color2 });
                thin.add({ geo: K.dome, color: 0xF4F1EA, x: color2, y: right + 0.33, z: -color2, rot: null, scale: [0.15, 0.05, 0.15] });
                build.add({ geo: tube({ top: 0.21, bottom: 0.18, height: 0.3, sides: 12 }), color: 0x8A9096, x: -color2, y: right + 0.15, z: color2 });
                thin.add({ geo: lip, color: 0x9AA0A6, x: -color2, y: right + 0.3, z: color2, rot: [Math.PI / 2, 0, 0], scale: 0.21 });
                thin.add({ geo: tube({ top: 0.195, bottom: 0.195, height: 0.02, sides: 12 }), color: 0x3C6E8F, x: -color2, y: right + 0.302, z: color2 });
                build.add({ geo: tube({ top: 0.015, bottom: 0.015, height: 0.5, sides: 5 }), color: WOOD, x: -color2 + 0.1, y: right + 0.4, z: color2, rot: [0, 0, 0.5] });
                // the chain round its foot, on steel pipes, open east and west for the wrestlers
                const height                    = CORDON;
                const posts: [number, number][] = [[-height, -1], [-height, -height], [0, -height], [height, -height], [height, -1], [height, 1], [height, height], [0, height], [-height, height], [-height, 1]];

                for (const [x, z] of posts)
                {
                    build.add({ geo: tube({ top: 0.045, bottom: 0.045, height: 1, sides: 8 }), color: 0x6A6E72, x, y: 0.5, z });
                    build.add({ geo: K.ball, color: 0x6A6E72, x, y: 1.0, z, rot: null, scale: 0.06 });
                }

                for (let i = 0; i < posts.length; i++)
                {
                    const [x0, z0] = posts[i];
                    const [x1, z1] = posts[(i + 1) % posts.length];

                    if (x0 === x1 && Math.abs(x0) === height && Math.abs(z0) === 1 && Math.abs(z1) === 1)
                    {
                        continue;
                    } // (the gaps)

                    const pts = Array.from({ length: 11 }, (_, factor) =>
                    {
                        const time = factor / 10;

                        return compute(x0 + (x1 - x0) * time, 0.95 - 0.25 * 4 * time * (1 - time), z0 + (z1 - z0) * time);
                    });
                    thin.add({ geo: new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.022, 4), color: 0x9AA0A6, x: 0, y: 0, z: 0 });
                }
            }
        }
    }
}));
export interface Place { pos: Vector3; h: number; part: 'base' | 'bleachers' | 'tier' | 'vip' }
export const places: Place[] = [];
// A stand's tiers: three when it's all built, the highest at the back wall, stepping down towards the ring.
const TIERS            = 3;
export const GOZA      = 0xC8B47A;
export const GOZA_EDGE = 0x24242A;

const seatHash = (i: number) =>
{
    const x = Math.sin(i * 12.9898 + 0.31) * 43758.5453;

    return x - Math.floor(x);
};

function benchTop({ object, along, cx, top, cz, len, out, first, gap, factor }: { object: Object3D; along: 'x' | 'z'; cx: number; top: number; cz: number; len: number; out: number; first: number; gap: number; factor: number })
{
    const ax = along === 'x';
    const at = (progress: number, value: number): [number, number] => (ax ? [cx + progress, cz + value * out] : [cx + value * out, cz + progress]);

    for (let j = 0; j < BENCH_TOP_STEP_COUNT; j++)
    {
        const [x, z] = at(0, -0.28 + j * 0.28);
        box({ parent: object, color: shade(WOOD, 0.88 + seatHash(factor + j) * 0.2), x, y: top + 0.01, z, sx: ax ? len : 0.27, sy: 0.02, sz: ax ? 0.27 : len, cast: false });
    }

    const [x, z] = at(0, 0);
    box({ parent: object, color: GOZA, x, y: top + 0.024, z, sx: ax ? len - 0.1 : 0.5, sy: 0.012, sz: ax ? 0.5 : len - 0.1, cast: false });

    for (const scale2 of [-1, 1])
    {
        const [ex, ez] = at(0, scale2 * 0.245);
        box({ parent: object, color: GOZA_EDGE, x: ex, y: top + 0.026, z: ez, sx: ax ? len - 0.1 : 0.03, sy: 0.012, sz: ax ? 0.03 : len - 0.1, cast: false });
    }

    // (the mat's weave, a faint line between seats)
    for (let progress = first + gap / 2; progress < len / 2 - 0.1; progress += gap)
    {
        const [wx, wz] = at(progress, 0);
        box({ parent: object, color: shade(GOZA, 0.86), x: wx, y: top + 0.031, z: wz, sx: ax ? 0.012 : 0.46, sy: 0.004, sz: ax ? 0.46 : 0.012, cast: false });
    }
}

function stand({ group, part, along, a0, a1, wall, out, from, tiers, gap }: { group: Group | null; part: Place['part']; along: 'x' | 'z'; a0: number; a1: number; wall: number; out: number; from: number; tiers: number; gap: number })
{
    for (let i = from; i < from + tiers; i++)
    {
        const height   = 0.3 + (TIERS - 1 - i) * 0.42;
        const at       = wall + out * (0.45 + i * 0.85);
        const len      = Math.abs(a1 - a0);
        const mid      = (a0 + a1) / 2;
        const [cx, cz] = along === 'x' ? [mid, at] : [at, mid];

        const applyBenchTop = () =>
        {
            if (group)
            {
                box({ parent: group, color: i % 2 ? 0x6E4A33 : 0x7A5238, x: cx, y: CY + height / 2, z: cz, sx: along === 'x' ? len : 0.85, sy: height, sz: along === 'x' ? 0.85 : len });
                // the boards nailed over the crates: a seam along the top, and one along the face towards the ring
                box({ parent: group, color: WOOD_DARK, x: cx, y: CY + height + 0.002, z: cz, sx: along === 'x' ? len : 0.02, sy: 0.004, sz: along === 'x' ? 0.02 : len, cast: false });
                const [fx, fz] = along === 'x' ? [cx, cz + out * 0.426] : [cx + out * 0.426, cz];
                box({ parent: group, color: WOOD_DARK, x: fx, y: CY + height * 0.55, z: fz, sx: along === 'x' ? len : 0.02, sy: 0.02, sz: along === 'x' ? 0.02 : len, cast: false });
                benchTop({ object: group, along, cx, top: CY + height, cz, len, out, first: -len / 2 + 0.4, gap, factor: i * 7 + (along === 'x' ? 0 : 50) });

                // the crates' slats, on the face towards the ring
                for (let index2 = -len / 2 + 0.6; index2 < len / 2; index2 += 2.1)
                {
                    const [bx, bz] = along === 'x' ? [cx + index2, cz + out * 0.43] : [cx + out * 0.43, cz + index2];
                    box({ parent: group, color: WOOD_DARK, x: bx, y: CY + height / 2, z: bz, sx: along === 'x' ? 0.6 : 0.02, sy: height - 0.02, sz: along === 'x' ? 0.02 : 0.6, cast: false });
                }
            }
        };

        applyBenchTop();

        const chooseFace = () =>
        {
            if (along === 'x')
            {
                if (out > 0)
                {
                    return 0;
                }

                return Math.PI;
            }

            if (out > 0)
            {
                return Math.PI / 2;
            }

            return -Math.PI / 2;
        };

        const face = chooseFace();

        { let index3 = -len / 2 + 0.4;

            for (let  index4 = 0; index3 < len / 2 - 0.2; index3 += gap, index4++)
            {
                const [px, pz] = along === 'x' ? [cx + index3, cz] : [cx, cz + index3];

                if (!group)
                {
                    places.push({ pos: compute(px, CY + height, pz), h: face, part });
                }

            }
        }
    }
}

export const BACK = { a0: RING.x - 5.6, a1: RING.x + 5.6, wall: ARENA.z0 + 0.1 };
export const WEST = { a0: RING.z - 3.7, a1: RING.z + 3.7, wall: ARENA.x0 + 0.1 };

const seating = (base: Group | null) =>
{
    stand({ group: base, part: 'base', along: 'x', a0: BACK.a0, a1: BACK.a1, wall: BACK.wall, out: 1, from: 0, tiers: 2, gap: 0.62 });
    stand({ group: base && parts.bleachers, part: 'bleachers', along: 'z', a0: WEST.a0, a1: WEST.a1, wall: WEST.wall, out: 1, from: 0, tiers: 2, gap: 0.62 });
    stand({ group: base && parts.tier, part: 'tier', along: 'x', a0: BACK.a0, a1: BACK.a1, wall: BACK.wall, out: 1, from: 2, tiers: 1, gap: 0.62 });
    stand({ group: base && parts.tier, part: 'tier', along: 'z', a0: WEST.a0, a1: WEST.a1, wall: WEST.wall, out: 1, from: 2, tiers: 1, gap: 0.62 });
};

seating(null);
later(() => seating(add(cellar, new Group())));
export const VIP_Z = RING.z + RING_HALF + RING_FOOT + 0.7;
later(() =>
{
    const height = 0.4;
    const width2 = 7.2;
    box({ parent: parts.vip, color: WOOD_DARK, x: RING.x, y: CY + height / 2, z: VIP_Z, sx: width2, sy: height, sz: 0.9 });
    box({ parent: parts.vip, color: WOOD, x: RING.x, y: CY + height + 0.01, z: VIP_Z, sx: width2 - 0.04, sy: 0.02, sz: 0.86, cast: false });
    box({ parent: parts.vip, color: 0x5E5443, x: RING.x, y: CY + height * 0.55, z: VIP_Z + 0.455, sx: width2 - 0.1, sy: height * 0.6, sz: 0.02, cast: false });

    for (const scale2 of [-1, 1])
    {
        box({ parent: parts.vip, color: WOOD_DARK, x: RING.x, y: CY + height + 0.07, z: VIP_Z + scale2 * 0.42, sx: width2, sy: 0.14, sz: 0.06 });
    }

    for (let j = 0; j <= CELLAR_STEP_COUNT; j++)
    {
        box({ parent: parts.vip, color: WOOD_DARK, x: RING.x - width2 / 2 + j * 1.8, y: CY + height + 0.07, z: VIP_Z, sx: 0.06, sy: 0.14, sz: 0.9 });
    }

    for (let j = 0; j < CELLAR_SCALE_COUNT; j += 2)
    {
        const x = RING.x - 2.7 + j * 1.8;
        add(parts.vip, mesh({ geo: G.cyl, material: 0x3E2A1C, x, y: CY + height + 0.12, z: VIP_Z - 0.25 })).scale.set(0.06, 0.22, 0.06);

        for (const scale3 of [-1, 1])
        {
            add(parts.vip, mesh({ geo: G.cyl, material: 0x9A8A70, x: x + scale3 * 0.14, y: CY + height + 0.04, z: VIP_Z - 0.25 })).scale.set(0.035, 0.05, 0.035);
        }
    }
});
