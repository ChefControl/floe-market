import { AdditiveBlending, type BufferGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, TorusGeometry, Vector3 } from 'three';
import { CY, WALL } from './cellar';
import { BAR, FLAP } from './cellarPlan';
import { Person } from './characters';
import type { Role } from './fight';
import { Build, detail, K, rbox, tube } from './kit';
import { CRAFT, DOORS, KITCHEN, PREP } from './layout';
import { canvasTex, G, MINCHO, mesh } from './render';
import { ALONG_X_THRESHOLD, BUILD_BOWLS_BUILD_COUNT, BUILD_BOWLS_FINS_COUNT, BUILD_BOWLS_LIT_COUNT, BUILD_BOWLS_SECOND_COUNT, STRINGS_STEP_COUNT, add, balls, board, compute, crestCloth, glow, look, sag, sheet, sheets, stoneTiles, tracks, wire } from './cellarMaterials';
import { POLE, POST, SIDES } from './cellarStreet';

export function buildBowls()
{
    const bowls2                      = tracks.bowls;
    const { x0, x1, z0, d, top: TOP } = BAR;
    const MX                          = (x0 + x1) / 2;
    const tops                        = POST.map(vector => compute(vector.x, CY + POLE - 0.1, vector.z));

    // 1–2: its bamboo poles and the crossbar along its back, as they were
    {
        const group = look({ track: bowls2, from: 1, to: 3, x: MX, y: CY, z: BAR.z });
        const build = new Build();
        const SEG   = POLE / 3;

        for (const vector of POST)
        {
            for (let index = 0; index < BUILD_BOWLS_BUILD_COUNT; index++)
            {
                build.add({ geo: G.cyl, color: index % 2 ? 0x8FA552 : 0x7E9446, x: vector.x, y: CY + (index + 0.5) * SEG, z: vector.z, rot: null, scale: [0.06, SEG, 0.06] });
                build.add({ geo: G.cyl, color: 0x5E6E30, x: vector.x, y: CY + (index + 1) * SEG, z: vector.z, rot: null, scale: [0.072, 0.04, 0.072] });
            }
        }

        build.add({ geo: G.cyl, color: 0x7E9446, x: MX, y: CY + POLE - 0.04, z: z0 + 0.08, rot: [0, 0, Math.PI / 2], scale: [0.05, x1 - x0 - 0.1, 0.05] });
        add(group, build.mesh({ cast: true }));
    }

    const strings = (object: Object3D, hang: (at: Vector3, side: number, factor: number) => void) =>
    {
        SIDES.forEach(([i, j], side) =>
        {
            const along = sag({ vector: tops[i], second: tops[j], drop: 0.3, count: 10 });
            wire({ object, pts: along, radius: 0.012, color: 0x1A1614 });

            for (let index2 = 2; index2 < STRINGS_STEP_COUNT; index2 += 2)
            {
                hang(along[index2], side, index2 / 2);
            }
        });
    };

    // 1: rags on the frame, bare bulbs in tin-can shades on the strings, and a scrap of cardboard for a sign
    drawLook2();

    function drawLook2()
    {
        {
            const group2           = look({ track: bowls2, from: 1, to: 2, x: MX, y: CY + POLE, z: z0 });
            const second           = new Build();
            const bulbs: Vector3[] = [];
            const RAG              = [0x9A5A48, 0x5E6E7A, 0xA8946A, 0x7A6E5E];
            strings(group2, (point, side, factor) =>
            {
                if ((factor + side) % 2)
                {
                    bulbs.push(compute(point.x, point.y - 0.32, point.z));
                    second.add({ geo: tube({ top: 0.05, bottom: 0.09, height: 0.1, sides: 8, open: true }), color: 0x8A9096, x: point.x, y: point.y - 0.18, z: point.z });
                    second.add({ geo: G.cyl, color: 0x2A2420, x: point.x, y: point.y - 0.06, z: point.z, rot: null, scale: [0.008, 0.14, 0.008] });
                }
                else
                {
                    second.add({ geo: G.box, color: RAG[(factor + side) % 4], x: point.x, y: point.y - 0.26, z: point.z, rot: [0, side === 1 ? 0 : Math.PI / 2, (factor % 2 ? 1 : -1) * 0.12], scale: [0.26, 0.52, 0.015] });
                }
            });

            // (rags over the crossbar too, between where the strings hang)
            for (let i = 0; i < BUILD_BOWLS_SECOND_COUNT; i++)
            {
                second.add({ geo: G.box, color: RAG[(i + 1) % 4], x: x0 + 0.55 + i * 0.85, y: CY + POLE - 0.36, z: z0 + 0.11, rot: [0, 0, (i % 2 ? 1 : -1) * 0.07], scale: [0.46, 0.62, 0.015] });
            }

            balls({ object: group2, material: glow(0xFFF6D8, 0xFFD27A), at: bulbs, radius: 0.085, ry: 0.11 });
            add(group2, second.mesh({ cast: true }));
            const card = board(128, 64, (context, width, height) =>
            {
                context.fillStyle = '#B08A5C';
                context.fillRect(0, 0, width, height);
                context.fillStyle = 'rgba(90,60,30,.25)';

                for (let x = 0; x < width; x += 6)
                {
                    context.fillRect(x, 0, 2, height);
                }

                context.fillStyle = '#1E1612';
                context.font = `800 30px ${MINCHO}`;
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.save();
                context.translate(width / 2, height / 2 + 2);
                context.rotate(-0.06);
                context.fillText('ちゃんこ', 0, 0);
                context.restore();
            });
            sheet({ object: group2, material: card, x: MX, y: CY + POLE + 0.2, z: z0 + 0.13, width: 1.05, height: 0.52, ry: 0, rz: 0.07 });
        }

        drawDrawWoodSign();
    }

    function drawDrawWoodSign()
    {
        drawWoodSign();

        function drawWoodSign()
        {
            const woodSign = () => board(128, 48, (context, width, height) =>
            {
                context.fillStyle = '#C9A877';
                context.fillRect(0, 0, width, height);
                context.fillStyle = 'rgba(120,80,40,.18)';

                for (let y = 4; y < height; y += 7)
                {
                    context.fillRect(0, y, width, 1.5);
                }

                context.strokeStyle = '#5B3424';
                context.lineWidth = 4;
                context.strokeRect(2, 2, width - 4, height - 4);
                context.fillStyle = '#2A1810';
                context.font = `800 28px ${MINCHO}`;
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.fillText('ちゃんこ', width / 2, height / 2 + 2);
            });
            const PAPER = glow(0xFFF6E6, 0xFFD48A);

            // 2: white paper lanterns on the strings, and a small wooden sign
            {
                const group3         = look({ track: bowls2, from: 2, to: 3, x: MX, y: CY + POLE, z: z0 });
                const build2         = new Build();
                const lit: Vector3[] = [];
                strings(group3, point =>
                {
                    lit.push(compute(point.x, point.y - 0.22, point.z));

                    for (const scale2 of [-1, 1])
                    {
                        build2.add({ geo: G.cyl, color: 0x1B2430, x: point.x, y: point.y - 0.22 + scale2 * 0.175, z: point.z, rot: null, scale: [0.07, 0.03, 0.07] });
                    }
                });
                balls({ object: group3, material: PAPER, at: lit, radius: 0.14, ry: 0.18 });
                add(group3, build2.mesh({ cast: false }));
                sheet({ object: group3, material: woodSign(), x: MX, y: CY + POLE + 0.12, z: z0 + 0.1, width: 0.8, height: 0.3 });
            }

            {
                const group4         = look({ track: bowls2, from: 3, to: 99, x: MX, y: CY, z: BAR.z });
                const build3         = new Build();
                const lit: Vector3[] = [];
                const RAIL           = CY + POLE - 0.06;

                for (const point of POST)
                {
                    build3.add({ geo: rbox({ width: 0.1, height: POLE, depth: 0.1, radius: 0.015 }), color: 0x3A2116, x: point.x, y: CY + POLE / 2, z: point.z });
                }

                const addVector2 = () =>
                {
                    for (const [i, j] of SIDES)
                    {
                        const vector2 = POST[i];
                        const vector3 = POST[j];
                        const alongX  = Math.abs(vector2.x - vector3.x) > ALONG_X_THRESHOLD;
                        const len     = alongX ? Math.abs(vector2.x - vector3.x) : Math.abs(vector2.z - vector3.z);
                        build3.add({ geo: rbox({ width: alongX ? len + 0.1 : 0.08, height: 0.08, depth: alongX ? 0.08 : len + 0.1, radius: 0.01 }), color: 0x3A2116, x: (vector2.x + vector3.x) / 2, y: RAIL, z: (vector2.z + vector3.z) / 2 });

                        if (alongX)
                        {
                            continue;
                        }

                        for (let index2 = 1; index2 <= BUILD_BOWLS_LIT_COUNT; index2++)
                        {
                            const z = vector2.z + (vector3.z - vector2.z) * (index2 / 4);
                            lit.push(compute(vector2.x, RAIL - 0.3, z));
                            build3.add({ geo: G.cyl, color: 0x1B2430, x: vector2.x, y: RAIL - 0.1, z, rot: null, scale: [0.006, 0.16, 0.006] });

                            for (const scale2 of [-1, 1])
                            {
                                build3.add({ geo: G.cyl, color: 0x1B2430, x: vector2.x, y: RAIL - 0.3 + scale2 * 0.175, z, rot: null, scale: [0.07, 0.03, 0.07] });
                            }
                        }
                    }

                    balls({ object: group4, material: PAPER, at: lit, radius: 0.14, ry: 0.18 });
                    add(group4, build3.mesh({ cast: true }));
                    sheet({ object: group4, material: woodSign(), x: MX, y: RAIL + 0.2, z: z0 + 0.08, width: 0.8, height: 0.3 });
                    const span  = POST[1].x - POST[0].x - 0.16;
                    const width = span / 3;
                    sheets(group4, crestCloth(), [0, 1, 2].map(factor => [POST[0].x + 0.08 + width * (factor + 0.5), RAIL - 0.33, z0 + 0.08, width - 0.04, 0.54] as [number, number, number, number, number]));
                };

                addVector2();
            }
        }

        {
            const group5 = look({ track: bowls2, from: 4, to: 99, x: MX, y: CY + TOP, z: BAR.z });
            const build4 = new Build();
            const GOLD   = 0xD2AA4A;
            const y      = CY + TOP + 0.009;

            for (const vector4 of POST)
            {
                for (const height of [0.12, POLE - 0.2])
                {
                    build4.add({ geo: G.box, color: GOLD, x: vector4.x, y: CY + height, z: vector4.z, rot: null, scale: [0.11, 0.05, 0.11] });
                }
            }

            const line = ({ ax, az, bx, bz }: { ax: number; az: number; bx: number; bz: number }) => build4.add({ geo: G.box, color: GOLD, x: (ax + bx) / 2, y, z: (az + bz) / 2, rot: null, scale: [Math.max(0.02, Math.abs(bx - ax)), 0.006, Math.max(0.02, Math.abs(bz - az))] });
            // (the north counter's top, then the west one's, each just in from its edges)
            line({ ax: x0 - 0.01, az: z0 - 0.01, bx: x1, bz: z0 - 0.01 });
            line({ ax: x0 + d + 0.01, az: z0 + d + 0.01, bx: x1, bz: z0 + d + 0.01 });
            line({ ax: x0 - 0.01, az: z0 - 0.01, bx: x0 - 0.01, bz: FLAP.z0 - 0.02 });
            line({ ax: x0 + d + 0.01, az: z0 + d + 0.01, bx: x0 + d + 0.01, bz: FLAP.z0 - 0.02 });
            add(group5, build4.mesh({ cast: false }));
            const vector5 = POST[3];

            const addArm = () =>
            {
                const fx  = vector5.x - 0.46;
                const fy  = CY + 2.25;
                const fz  = vector5.z - 0.05;
                const arm = new Build();
                arm.add({ geo: rbox({ width: 0.5, height: 0.05, depth: 0.05, radius: 0.01 }), color: 0x3A2116, x: vector5.x - 0.22, y: CY + 2.6, z: vector5.z });
                arm.add({ geo: G.cyl, color: 0x1B2430, x: fx, y: CY + 2.47, z: fz, rot: null, scale: [0.008, 0.26, 0.008] });
                arm.add({ geo: K.dot, color: 0x1E1612, x: fx - 0.2, y: fy + 0.04, z: fz + 0.08, rot: null, scale: 0.035 });
                arm.add({ geo: K.dot, color: 0x1E1612, x: fx - 0.2, y: fy + 0.04, z: fz - 0.08, rot: null, scale: 0.035 });
                add(group5, arm.mesh({ cast: false }));
                const body = add(group5, mesh({ geo: K.ball, material: glow(0xF6C552, 0xE89A2A), x: fx, y: fy, z: fz }));
                body.scale.set(0.26, 0.22, 0.22);
                // (High: its spines, its tail and fins)
                const fins = new Build();

                for (let i = 0; i < BUILD_BOWLS_FINS_COUNT; i++)
                {
                    const angle = (i / 14) * Math.PI * 2;
                    const entry = (i % 2 ? 0.5 : -0.3);
                    fins.add({ geo: G.cone, color: 0xE8A23A, x: fx + Math.cos(angle) * 0.25, y: fy + Math.sin(entry) * 0.12, z: fz + Math.sin(angle) * 0.21, rot: [Math.sin(angle) * 1.3, 0, -Math.cos(angle) * 1.3], scale: [0.025, 0.07, 0.025] });
                }

                fins.add({ geo: G.cone, color: 0xE8A23A, x: fx + 0.3, y: fy, z: fz, rot: [0, 0, -Math.PI / 2], scale: [0.1, 0.14, 0.03] });

                for (const scale3 of [-1, 1])
                {
                    fins.add({ geo: G.cone, color: 0xE8A23A, x: fx - 0.02, y: fy - 0.04, z: fz + scale3 * 0.2, rot: [scale3 * 1.2, 0, 0], scale: [0.05, 0.1, 0.02] });
                }

                detail(null, add(group5, fins.mesh({ cast: false })));
            };

            addArm();
        }
    }
}

const WALLS = (() =>
{
    const door    = (first2: string, second: string) => DOORS.find(object => object.a === first2 && object.b === second)!;
    const gate    = door('prep', 'grow');
    const prep    = door('kitchen', 'prep');
    const landing = door('landing', 'kitchen');
    const arena   = door('kitchen', 'arena');
    const shop    = door('kitchen', 'craft');

    return [
        { hall: true, side: 'n' as const, a0: PREP.x0 - 0.3, a1: gate.x0 - 0.9, face: PREP.z0 - 0.09 },
        { hall: true, side: 'w' as const, a0: PREP.z0 - 0.3, a1: prep.z0 - 0.3, face: PREP.x0 - 0.2 },
        { hall: true, side: 'w' as const, a0: prep.z1 + 0.3, a1: PREP.z1 + 0.1, face: PREP.x0 - 0.2 },
        { hall: false, side: 'n' as const, a0: KITCHEN.x0 - 0.3, a1: landing.x0 - 0.3, face: KITCHEN.z0 - 0.2 },
        { hall: false, side: 'n' as const, a0: landing.x1 + 0.3, a1: KITCHEN.x1 + 0.3, face: KITCHEN.z0 - 0.2 },
        { hall: false, side: 'w' as const, a0: KITCHEN.z0 - 0.3, a1: arena.z0 - 0.3, face: KITCHEN.x0 - 0.2 },
        { hall: false, side: 'w' as const, a0: arena.z1 + 0.3, a1: KITCHEN.z1 + 0.3, face: KITCHEN.x0 - 0.2 },
        { hall: false, side: 'n' as const, a0: CRAFT.x0 - 0.3, a1: shop.x0 - 0.3, face: CRAFT.z0 - 0.2 },
        { hall: false, side: 'n' as const, a0: shop.x1 + 0.3, a1: CRAFT.x1 + 0.3, face: CRAFT.z0 - 0.2 },
        { hall: false, side: 'w' as const, a0: CRAFT.z0 - 0.3, a1: CRAFT.z1 + 0.1, face: CRAFT.x0 },
    ];
})();

function wainscot({ object, fill, frame, trim, all = false }: { object: Object3D; fill: number; frame: number; trim?: number; all?: boolean })
{
    const build  = new Build();
    const y0     = 0.2;
    const y1     = WALL - 0.08;
    const height = y1 - y0;

    for (const scale2 of WALLS.filter(width => all || width.hall))
    {
        const len   = scale2.a1 - scale2.a0;
        const count = Math.max(1, Math.round(len / 1.2));
        const at    = (first2: number, out: number): [number, number] => scale2.side === 'n' ? [first2, scale2.face + out] : [scale2.face + out, first2];

        const piece = ({ first2, y, width, hh, out, depth, color: color2 }: { first2: number; y: number; width: number; hh: number; out: number; depth: number; color: number }) =>
        {
            const [x, z] = at(first2, out);
            build.add({ geo: G.box, color: color2, x, y: CY + y, z, rot: null, scale: scale2.side === 'n' ? [width, hh, depth] : [depth, hh, width] });
        };

        piece({ first2: (scale2.a0 + scale2.a1) / 2, y: (y0 + y1) / 2, width: len, hh: height, out: 0, depth: 0.02, color: fill });

        const applyWainscot = () =>
        {
            for (const y of [y0, y1])
            {
                piece({ first2: (scale2.a0 + scale2.a1) / 2, y, width: len, hh: 0.06, out: 0.012, depth: 0.03, color: frame });
            }

            for (let index = 0; index <= count; index++)
            {
                piece({ first2: scale2.a0 + (len * index) / count, y: (y0 + y1) / 2, width: 0.07, hh: height, out: 0.012, depth: 0.03, color: frame });
            }

            if (trim !== undefined)
            {
                for (let index2 = 0; index2 < count; index2++)
                {
                    const a0 = scale2.a0 + (len * index2) / count + 0.12;
                    const a1 = scale2.a0 + (len * (index2 + 1)) / count - 0.12;

                    for (const y of [y0 + 0.1, y1 - 0.1])
                    {
                        piece({ first2: (a0 + a1) / 2, y, width: a1 - a0, hh: 0.012, out: 0.016, depth: 0.004, color: trim });
                    }

                    for (const first2 of [a0, a1])
                    {
                        piece({ first2, y: (y0 + y1) / 2, width: 0.012, hh: height - 0.2, out: 0.016, depth: 0.004, color: trim });
                    }
                }
            }
        };

        applyWainscot();
    }

    return add(object, build.mesh({ cast: false }));
}

const LAMPS = [13.8, 16.1, 18.4].map(x => compute(x, CY + 2.7, (PREP.z0 + PREP.z1) / 2 + 0.2));

export function buildCrew()
{
    const cellarcrew2 = tracks.cellarcrew;
    const NX          = (PREP.x0 + PREP.x1) / 2;

    addPrep();

    function addPrep()
    {
        wainscot({ object: look({ track: cellarcrew2, from: 3, to: 8, x: NX, y: CY, z: PREP.z0 }), fill: 0xEFEBE2, frame: 0x3A2116 });
        wainscot({ object: look({ track: cellarcrew2, from: 8, to: 99, x: KITCHEN.x1, y: CY, z: KITCHEN.z1 }), fill: 0x4A2618, frame: 0x2E160E, trim: 0xD2AA4A, all: true });

        {
            const group = look({ track: cellarcrew2, from: 4, to: 99, x: NX, y: CY + WALL, z: PREP.z0 - 0.3 });
            const z     = PREP.z0 - 0.3;
            const build = new Build();
            const at    = [PREP.x0 + 1.5, PREP.x0 + 4.5];
            sheets(group, crestCloth(), at.map(x => [x, CY + 1.6, z, 0.5, 0.7] as [number, number, number, number, number]));

            for (const x of at)
            {
                build.add({ geo: G.cyl, color: 0x2A1810, x, y: CY + 1.97, z, rot: [0, 0, Math.PI / 2], scale: [0.02, 0.62, 0.02] });

                for (const scale2 of [-1, 1])
                {
                    build.add({ geo: G.box, color: 0x2A1810, x: x + scale2 * 0.3, y: CY + (WALL + 0.08 + 1.97) / 2, z, rot: null, scale: [0.03, 1.97 - WALL - 0.08, 0.03] });
                }
            }

            add(group, build.mesh({ cast: false }));
        }
    }

    // 5–: three warm pendant lamps on long cords (High: the light pooled on the floor under each)
    drawLook();

    function drawLook()
    {
        {
            const group2 = look({ track: cellarcrew2, from: 5, to: 99, x: NX, y: CY + 2.7, z: LAMPS[0].z });
            const second = new Build();

            for (const vector of LAMPS)
            {
                second.add({ geo: G.cyl, color: 0x1E1612, x: vector.x, y: vector.y + 1.9, z: vector.z, rot: null, scale: [0.008, 3.6, 0.008] });
                second.add({ geo: tube({ top: 0.06, bottom: 0.26, height: 0.2, sides: 14, open: true }), color: 0xB8862E, x: vector.x, y: vector.y + 0.06, z: vector.z });
                second.add({ geo: tube({ top: 0.04, bottom: 0.06, height: 0.05, sides: 8 }), color: 0x2A2420, x: vector.x, y: vector.y + 0.18, z: vector.z });
            }

            add(group2, second.mesh({ cast: false }));
            balls({ object: group2, material: glow(0xFFE6B0, 0xFFB850), at: LAMPS.map(left => compute(left.x, left.y - 0.02, left.z)), radius: 0.09 });
            const pool = canvasTex(64, 64, (context, width, height) =>
            {
                const gr = context.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, width / 2);
                gr.addColorStop(0, 'rgba(255,200,120,.55)');
                gr.addColorStop(1, 'rgba(255,200,120,0)');
                context.fillStyle = gr;
                context.fillRect(0, 0, width, height);
            });
            const material = new MeshBasicMaterial({ map: pool.tex, transparent: true, depthWrite: false, blending: AdditiveBlending });
            const pools    = new Group();

            for (const left of LAMPS)
            {
                const mesh2 = add(pools, new Mesh(new CircleGeometry(1.1, 20), material));
                mesh2.rotation.x = -Math.PI / 2;
                mesh2.position.set(left.x, CY + 0.02, left.z);
                mesh2.renderOrder = 2;
            }

            detail(null, add(group2, pools));
        }
    }

    // 7–: the arena's stone floor (as its level 5 lays), a border of dark wood round it
    {
        const group3   = look({ track: cellarcrew2, from: 7, to: 99, x: NX, y: CY, z: (PREP.z0 + PREP.z1) / 2 });
        const width    = PREP.x1 - PREP.x0;
        const distance = PREP.z1 - PREP.z0;
        const mesh3    = add(group3, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
        mesh3.rotation.x = -Math.PI / 2;
        mesh3.position.set(NX, CY + 0.003, (PREP.z0 + PREP.z1) / 2);
        mesh3.receiveShadow = true;
        const build2 = new Build();
        const end    = 0.14;

        for (const scale3 of [-1, 1])
        {
            build2.add({ geo: G.box, color: 0x4A2A1C, x: NX, y: CY + 0.005, z: (PREP.z0 + PREP.z1) / 2 + scale3 * (distance / 2 - end / 2), rot: null, scale: [width, 0.006, end] });
            build2.add({ geo: G.box, color: 0x4A2A1C, x: NX + scale3 * (width / 2 - end / 2), y: CY + 0.005, z: (PREP.z0 + PREP.z1) / 2, rot: null, scale: [end, 0.006, distance - end * 2] });
        }

        add(group3, build2.mesh({ cast: false }));
    }
}

export const RAGS: Record<Role, [number, number]> = {
    washer:    [0x7A6650, 0x9A8A6A], salter:    [0x6B6F5E, 0xA8977A], picker:    [0x857257, 0x8A7A62],
    cook:      [0x6E5E52, 0x9C8A6A], attendant: [0x7C6A5C, 0xA8977A],
};

export const wear = ({ person, geo, color: color2, x, y, z, scale: scale2, rx = 0 }: { person: Person; geo: BufferGeometry; color: number; x: number; y: number; z: number; scale: [number, number, number]; rx?: number }) =>
{
    const mesh2 = mesh({ geo, material: color2, x, y, z });
    mesh2.scale.set(...scale2);
    mesh2.rotation.x = rx;
    person.sew(mesh2);

    return mesh2;
};

let collarGeo: TorusGeometry | null = null;
export const COLLAR                 = () => (collarGeo ??= new TorusGeometry(0.19, 0.035, 5, 14));
