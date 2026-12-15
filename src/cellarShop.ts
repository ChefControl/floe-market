import { Group, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, TorusGeometry } from 'three';
import { BENCH } from './cellarPlan';
import { Build, K, rbox, shade, tube } from './kit';
import { CRAFT } from './layout';
import { canvasTex, FONT, G, mesh } from './render';
import { CELLAR_BUILD_COUNT_2, CELLAR_BUILD_COUNT_3, CELLAR_DZ_THRESHOLD, CY, WOOD, WOOD_DARK, add, box, cellar, later } from './cellarFloor';
import { FRAME_H, lantern } from './cellarWalls';
import { door } from './cellarStand';
import { BAMBOO, BAMBOO_DARK, HINOKI } from './cellarHearth';
import { ALUMINIUM, BLACK_IRON, CLAY_GLAZE, CRATES, CROCK, DONABE, INDIGO, LACQUER_RED, PORCELAIN, POTS, POT_STEEL, SHELF, SHOP_GLASS, SHOWCASE, STEAMERS, TANSU, pictures, placed } from './cellarMachines';
import { buildShopBench } from './shopBench';

later(() =>
{

    const BOWL     = tube({ top: 1, bottom: 0.6, height: 0.6, sides: 12 });
    const PLATE    = tube({ top: 1, bottom: 0.8, height: 0.1, sides: 14 });
    const POT_BODY = tube({ top: 1, bottom: 1, height: 1, sides: 16 });
    const CUP      = tube({ top: 1, bottom: 0.75, height: 1, sides: 10 });
    // everything small in the shop baked into two meshes: what casts a shadow, and what's too small to
    const build   = new Build();
    const build2  = new Build();
    const offsetY = CY;

    drawDrawAddBox();

    function drawDrawAddBox()
    {
        const stack = ({ x, y, z, count: count2, color: color2, radius = 0.1 }: { x: number; y: number; z: number; count: number; color: number | number[]; radius?: number }) =>
        {
            for (let i = 0; i < count2; i++)
            {
                build.add({ geo: BOWL, color: Array.isArray(color2) ? color2[i % color2.length] : color2, x, y: y + 0.035 + i * 0.035, z, rot: null, scale: [radius, 0.07, radius] });
            }
        };

        const plates = ({ x, y, z, count: count2, color: color2, radius = 0.13 }: { x: number; y: number; z: number; count: number; color: number; radius?: number }) =>
        {
            for (let i = 0; i < count2; i++)
            {
                build.add({ geo: PLATE, color: color2, x, y: y + 0.008 + i * 0.016, z, rot: null, scale: [radius, 1, radius] });
            }
        };

        const { w: winner, d: distance2 } = BENCH;
        const TOP                         = 0.85;
        const offsetX                     = BENCH.x;
        buildShopBench({ offsetX, winner, build, offsetY, distance2, TOP, build2, lantern });

        const time = door('craft');
        const span = time.x1 - time.x0 + 0.6;
        const x    = (time.x0 + time.x1) / 2;
        const z    = (time.z0 + time.z1) / 2 + 0.06;
        const ny   = CY + FRAME_H - 0.27;

        for (let i = -1; i <= 1; i++)
        {
            const mesh2 = box({ parent: cellar, color: INDIGO, x: x + i * span / 3, y: ny, z, sx: span / 3 - 0.04, sy: 0.34, sz: 0.02, cast: false });
            mesh2.receiveShadow = false;
        }

        add(cellar, mesh({ geo: new TorusGeometry(0.075, 0.02, 4, 16), material: PORCELAIN, x, y: ny, z: z + 0.015 }));

        drawDrawCrate();

        function drawDrawCrate()
        {
            for (const [i, factor] of [[-1, '道'], [1, '具']] as const)
            {
                const letter = canvasTex(64, 64, (context, width2, height) =>
                {
                    context.fillStyle = '#F4F1EA';
                    context.font = `800 46px ${FONT}`;
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText(factor, width2 / 2, height / 2 + 2);
                });
                const mesh3 = add(cellar, new Mesh(new PlaneGeometry(0.22, 0.22), new MeshLambertMaterial({ map: letter.tex, transparent: true })));
                mesh3.position.set(x + i * span / 3, ny, z + 0.012);
            }

            lantern({ parent: cellar, x: time.x1 + 0.6, y: CY + 2.2, z: CRAFT.z0 + 0.15, red: true });
            // (its back doorway's, from Mama Moray's dining wing, is hers: resto.ts)

            const ch = add(cellar, new Group());
            ch.position.set(TANSU.x, CY, TANSU.z);
            const TW    = 0.9;
            const TH    = 0.66;
            const TD    = 0.42;
            const front = TD / 2 + 0.006;
            const ARC   = new TorusGeometry(0.035, 0.008, 4, 10, Math.PI);
            box({ parent: ch, color: 0x3A1C12, x: 0, y: 0.03, z: 0, sx: TW - 0.06, sy: 0.06, sz: TD - 0.06 });
            box({ parent: ch, color: 0x5A2E1C, x: 0, y: 0.06 + TH / 2, z: 0, sx: TW, sy: TH, sz: TD });
            box({ parent: ch, color: 0x4A2416, x: 0, y: 0.08 + TH, z: 0, sx: TW + 0.04, sy: 0.04, sz: TD + 0.04 });

            drawCrate();

            function drawCrate()
            {
                for (const [dx, y, width2, pulls] of [[0, 0.58, 0.84, [-0.22, 0.22]], [-0.215, 0.38, 0.41, [0]], [0.215, 0.38, 0.41, [0]], [0, 0.17, 0.84, [-0.22, 0.22]]] as const)
                {
                    box({ parent: ch, color: 0x6E3A24, x: dx, y, z: front, sx: width2, sy: 0.17, sz: 0.012 });

                    for (const px of pulls)
                    {
                        const plate = add(ch, mesh({ geo: G.cyl, material: BLACK_IRON, x: dx + px, y, z: front + 0.008 }));
                        plate.scale.set(0.03, 0.006, 0.03);
                        plate.rotation.x = Math.PI / 2;
                        add(ch, mesh({ geo: ARC, material: BLACK_IRON, x: dx + px, y: y + 0.005, z: front + 0.018 })).rotation.z = Math.PI;
                    }
                }

                box({ parent: ch, color: BLACK_IRON, x: 0, y: 0.58, z: front + 0.008, sx: 0.1, sy: 0.09, sz: 0.008 });
                box({ parent: ch, color: 0xC9A23A, x: 0, y: 0.58, z: front + 0.013, sx: 0.02, sy: 0.035, sz: 0.004, cast: false });

                addBall();

                function addBall()
                {
                    for (const sx of [-1, 1])
                    {
                        for (const y of [0.09, TH + 0.03])
                        {
                            box({ parent: ch, color: BLACK_IRON, x: sx * (TW / 2 - 0.035), y, z: front + 0.01, sx: 0.08, sy: 0.06, sz: 0.008 });
                        }
                    }

                    for (const sx of [-1, 1])
                    {
                        add(ch, mesh({ geo: new TorusGeometry(0.06, 0.012, 4, 12), material: BLACK_IRON, x: sx * (TW / 2 + 0.012), y: 0.5, z: 0 })).rotation.y = Math.PI / 2;
                    }

                    {
                        // (the cat: white, sat up, a red collar with a gold bell, its left paw raised)
                        const cx = TANSU.x + 0.22;
                        const cy = offsetY + 0.1 + TH;
                        const cz = TANSU.z + 0.05;
                        build.add({ geo: K.ball, color: PORCELAIN, x: cx, y: cy + 0.11, z: cz, rot: null, scale: [0.1, 0.12, 0.09] });
                        build.add({ geo: K.ball, color: PORCELAIN, x: cx, y: cy + 0.29, z: cz + 0.01, rot: null, scale: [0.095, 0.085, 0.085] });

                        const addCone = () =>
                        {
                            for (const scale4 of [-1, 1])
                            {
                                build2.add({ geo: G.cone, color: PORCELAIN, x: cx + scale4 * 0.06, y: cy + 0.37, z: cz, rot: [0, 0, -scale4 * 0.3], scale: [0.03, 0.06, 0.025] });
                            }

                            for (const scale5 of [-1, 1])
                            {
                                build2.add({ geo: G.cone, color: 0xE07A7A, x: cx + scale5 * 0.058, y: cy + 0.365, z: cz + 0.012, rot: [0, 0, -scale5 * 0.3], scale: [0.017, 0.04, 0.01] });
                            }

                            build2.add({ geo: K.ring, color: LACQUER_RED, x: cx, y: cy + 0.205, z: cz + 0.005, rot: [Math.PI / 2, 0, 0], scale: [0.075, 0.075, 0.3] });
                            build2.add({ geo: K.dot, color: 0xE8C14A, x: cx, y: cy + 0.19, z: cz + 0.08, rot: null, scale: 0.022 });
                            build2.add({ geo: K.ball, color: PORCELAIN, x: cx - 0.09, y: cy + 0.3, z: cz + 0.03, rot: null, scale: [0.035, 0.05, 0.035] });
                            build2.add({ geo: K.ball, color: PORCELAIN, x: cx + 0.06, y: cy + 0.09, z: cz + 0.08, rot: null, scale: [0.03, 0.03, 0.035] });

                            for (const scale6 of [-1, 1])
                            {
                                build2.add({ geo: K.dot, color: 0x1E1812, x: cx + scale6 * 0.035, y: cy + 0.3, z: cz + 0.083, rot: null, scale: [0.012, 0.006, 0.006] });
                            }
                        };

                        addCone();
                    }
                }

                const brand = canvasTex(128, 48, (context, width3, height) =>
                {
                    context.fillStyle = '#B88A5C';
                    context.fillRect(0, 0, width3, height);
                    context.fillStyle = 'rgba(70,40,20,.35)';

                    for (const y of [15, 31])
                    {
                        context.fillRect(0, y, width3, 2);
                    }

                    context.strokeStyle = '#A32A1E';
                    context.lineWidth = 3;
                    context.beginPath();
                    context.arc(width3 / 2, height / 2, 17, 0, Math.PI * 2);
                    context.stroke();
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillStyle = '#A32A1E';
                    context.font = `800 26px ${FONT}`;
                    context.fillText('器', width3 / 2, height / 2 + 1);
                    context.fillStyle = '#2A1A12';
                    context.font = `800 15px ${FONT}`;
                    context.fillText('有田', 22, height / 2 + 1);
                    context.fillText('瀬戸', width3 - 22, height / 2 + 1);
                });
                const ends: Matrix4[] = [];

                const crate = ({ x, y, z, turn, top }: { x: number; y: number; z: number; turn: number; top: boolean }) =>
                {
                    const group = add(cellar, new Group());
                    group.position.set(x, CY + y, z);
                    group.rotation.y = turn;
                    box({ parent: group, color: 0xA87B50, x: 0, y: 0.1, z: 0, sx: 0.62, sy: 0.2, sz: 0.42 });
                    box({ parent: group, color: 0x8C6440, x: 0, y: 0.1, z: -0.212, sx: 0.64, sy: 0.2, sz: 0.012, cast: false });
                    box({ parent: group, color: top ? 0xC9B271 : 0x2A1E17, x: 0, y: 0.199, z: 0, sx: 0.56, sy: 0.004, sz: 0.36, cast: false });

                    if (top)
                    {
                        for (const [dx, dz, color2] of [[-0.16, -0.05, PORCELAIN], [0.04, 0.06, INDIGO], [0.19, -0.07, PORCELAIN]] as const)
                        {
                            add(group, mesh({ geo: BOWL, material: color2, x: dx, y: 0.2, z: dz })).scale.set(0.09, 0.05, 0.09);
                        }
                    }

                    ends.push(placed({ x, y: CY + y, z, turn }).multiply(placed({ x: 0, y: 0.1, z: 0.213 })));
                };

                for (const [y, turn, top] of [[0, 0, false], [0.2, 0.03, false], [0.4, -0.04, true]] as const)
                {
                    crate({ x: CRATES.x - 0.33, y, z: CRATES.z, turn, top });
                }

                for (const [y, turn, top] of [[0, -0.02, false], [0.2, 0.08, true]] as const)
                {
                    crate({ x: CRATES.x + 0.34, y, z: CRATES.z + 0.01, turn, top });
                }

                pictures(new PlaneGeometry(0.6, 0.19), brand.tex, ends);

                build.add({ geo: G.box, color: WOOD_DARK, x: DONABE.x, y: offsetY + 0.04, z: DONABE.z, rot: null, scale: [1.0, 0.08, 0.5] });
            }

            addDonabe();

            function addDonabe()
            {
                addDonabe2();

                function addDonabe2()
                {
                    for (const [dx, scale7] of [[-0.27, 1], [0.27, 0.88]] as const)
                    {
                        const x = DONABE.x + dx;
                        const y = offsetY + 0.08;
                        build.add({ geo: K.ball, color: CLAY_GLAZE, x, y: y + 0.13 * scale7, z: DONABE.z, rot: null, scale: [0.22 * scale7, 0.14 * scale7, 0.22 * scale7] });
                        build.add({ geo: K.dome, color: 0x6E4A34, x, y: y + 0.19 * scale7, z: DONABE.z, rot: null, scale: [0.2 * scale7, 0.09 * scale7, 0.2 * scale7] });
                        build2.add({ geo: K.ring, color: 0xD8C8A8, x, y: y + 0.195 * scale7, z: DONABE.z, rot: [Math.PI / 2, 0, 0], scale: [0.2 * scale7, 0.2 * scale7, 0.3] });
                        build2.add({ geo: K.ball, color: 0xD8C8A8, x, y: y + 0.29 * scale7, z: DONABE.z, rot: null, scale: [0.035, 0.025, 0.035] });

                        for (const entry of [-1, 1])
                        {
                            build2.add({ geo: G.box, color: CLAY_GLAZE, x: x + entry * 0.22 * scale7, y: y + 0.15 * scale7, z: DONABE.z, rot: null, scale: [0.05, 0.03, 0.08] });
                        }

                        build2.add({ geo: G.box, color: 0xF4F1EA, x: x + 0.1 * scale7, y: y + 0.12 * scale7, z: DONABE.z + 0.22 * scale7, rot: [0, 0, 0.2], scale: [0.06, 0.035, 0.004] });
                    }
                }

                // shelves of crockery along the east wall: donburi, rice bowls in stacks, plates, teapots and sake flasks
                addAddBox3();

                function addAddBox3()
                {
                    addBox3();

                    function addBox3()
                    {
                        {
                            const sx    = SHELF.x;
                            const sz    = SHELF.z;
                            const loser = 1.74;
                            const DEP   = 0.44;

                            for (const ex of [-1, 1])
                            {
                                for (const ez of [-1, 1])
                                {
                                    build.add({ geo: G.box, color: WOOD_DARK, x: sx + ex * (DEP / 2 - 0.02), y: offsetY + 0.9, z: sz + ez * (loser / 2 - 0.02), rot: null, scale: [0.04, 1.8, 0.04] });
                                }
                            }

                            const shelves = [0.12, 0.6, 1.08, 1.56];

                            for (const y of shelves)
                            {
                                build.add({ geo: G.box, color: WOOD, x: sx, y: offsetY + y, z: sz, rot: null, scale: [DEP, 0.03, loser] });
                            }

                            build.add({ geo: G.box, color: shade(WOOD_DARK, 0.8), x: sx + DEP / 2 - 0.01, y: offsetY + 0.9, z: sz, rot: null, scale: [0.02, 1.7, loser - 0.04] });
                            const on = (factor2: number) => offsetY + shelves[factor2] + 0.015;
                            [-0.6, -0.2, 0.2, 0.6].forEach((dz, i) => stack({ x: sx - 0.03, y: on(0), z: sz + dz, count: 3, color: i % 2 ? 0x1E1E22 : LACQUER_RED, radius: 0.14 }));
                            [-0.66, -0.33, 0, 0.33, 0.66].forEach((dz, i) => stack({ x: sx - 0.04, y: on(1), z: sz + dz, count: 4, color: [PORCELAIN, INDIGO, 0x8FB8A0][i % 3], radius: 0.1 }));

                            const addCyl = () =>
                            {
                                for (const dz of [-0.55, 0.05])
                                {
                                    plates({ x: sx - 0.02, y: on(2), z: sz + dz, count: 6, color: dz < 0 ? PORCELAIN : 0x8FB8A0, radius: 0.15 });
                                }

                                for (const dz of [-0.25, 0.4, 0.68])
                                {
                                    const x = sx - 0.04;
                                    const y = on(2);
                                    const z = sz + dz;
                                    build.add({ geo: K.ball, color: dz > CELLAR_DZ_THRESHOLD ? 0x5A3A2A : 0x2E4A3A, x, y: y + 0.08, z, rot: null, scale: [0.09, 0.08, 0.09] });
                                    build2.add({ geo: K.dot, color: 0x1E1E22, x, y: y + 0.165, z, rot: null, scale: 0.02 });
                                    build2.add({ geo: G.cyl, color: dz > CELLAR_DZ_THRESHOLD ? 0x5A3A2A : 0x2E4A3A, x: x - 0.1, y: y + 0.1, z, rot: [0, 0, 0.9], scale: [0.015, 0.09, 0.015] });
                                    build2.add({ geo: G.cyl, color: WOOD_DARK, x, y: y + 0.09, z: z + 0.1, rot: [Math.PI / 2, 0, 0], scale: [0.012, 0.09, 0.012] });
                                }

                                for (let i = 0; i < CELLAR_BUILD_COUNT_2; i++)
                                {
                                    const x = sx - 0.05 + (i % 2) * 0.08;
                                    const y = on(3);
                                    const z = sz - 0.68 + i * 0.27;
                                    build.add({ geo: K.ball, color: i % 3 === 1 ? INDIGO : PORCELAIN, x, y: y + 0.08, z, rot: null, scale: [0.06, 0.08, 0.06] });
                                    build2.add({ geo: G.cyl, color: i % 3 === 1 ? INDIGO : PORCELAIN, x, y: y + 0.18, z, rot: null, scale: [0.022, 0.06, 0.022] });
                                }

                                // (a price card hung off each shelf's edge)
                                for (const [factor2, dz] of [[0, -0.4], [1, 0.16], [2, -0.25], [3, 0.4]] as const)
                                {
                                    build2.add({ geo: G.box, color: 0xF4F1EA, x: sx - DEP / 2 - 0.004, y: offsetY + shelves[factor2] - 0.035, z: sz + dz, rot: null, scale: [0.004, 0.05, 0.09] });
                                    build2.add({ geo: K.dot, color: 0xC0392B, x: sx - DEP / 2 - 0.007, y: offsetY + shelves[factor2] - 0.035, z: sz + dz - 0.025, rot: null, scale: 0.01 });
                                }
                            };

                            addCyl();
                        }
                    }

                    {
                        const x0     = SHOWCASE.x;
                        const z0     = SHOWCASE.z;
                        const loser2 = 1.7;
                        const DEP    = 0.6;
                        const BASE   = 0.7;
                        const GH     = 0.36;
                        build.add({ geo: G.box, color: 0x2A1810, x: x0, y: offsetY + 0.04, z: z0, rot: null, scale: [loser2 - 0.06, 0.08, DEP - 0.06] });
                        build.add({ geo: rbox({ width: loser2, height: BASE - 0.08, depth: DEP, radius: 0.02 }), color: 0x4A2416, x: x0, y: offsetY + 0.08 + (BASE - 0.08) / 2, z: z0 });

                        for (const dx of [-0.56, 0, 0.56])
                        {
                            build2.add({ geo: rbox({ width: 0.5, height: BASE - 0.26, depth: 0.012, radius: 0.004 }), color: 0x5E3020, x: x0 + dx, y: offsetY + 0.08 + (BASE - 0.08) / 2, z: z0 + DEP / 2 + 0.006 });
                        }

                        build.add({ geo: rbox({ width: loser2 + 0.04, height: 0.03, depth: DEP + 0.04, radius: 0.01 }), color: HINOKI, x: x0, y: offsetY + BASE + 0.015, z: z0 });

                        // (the white steps: a low front one, a higher back one)
                        const addMakeAddBall2 = () =>
                        {
                            const state = offsetY + BASE + 0.03;
                            build.add({ geo: G.box, color: 0xF4F4EE, x: x0, y: state + 0.02, z: z0 + 0.1, rot: null, scale: [loser2 - 0.08, 0.04, 0.3] });
                            build.add({ geo: G.box, color: 0xF4F4EE, x: x0, y: state + 0.06, z: z0 - 0.14, rot: null, scale: [loser2 - 0.08, 0.12, 0.22] });
                            const front = state + 0.04;
                            const back  = state + 0.12;

                            // (ramen: a red bowl, the broth, noodles, a halved egg, chashu, a slice of naruto and a sheet of nori)
                            {
                                const x = x0 - 0.6;
                                const z = z0 + 0.1;
                                const y = front;
                                build.add({ geo: BOWL, color: LACQUER_RED, x, y: y + 0.045, z, rot: null, scale: [0.13, 0.09, 0.13] });
                                build2.add({ geo: G.cyl, color: 0xC98A4A, x, y: y + 0.085, z, rot: null, scale: [0.115, 0.006, 0.115] });

                                const addBox4 = () =>
                                {
                                    for (const [dx, dz] of [[-0.04, -0.03], [0, 0.03], [0.04, -0.02]])
                                    {
                                        build2.add({ geo: G.box, color: 0xF1D57A, x: x + dx, y: y + 0.09, z: z + dz, rot: [0, dx * 9, 0], scale: [0.09, 0.008, 0.012] });
                                    }

                                    build2.add({ geo: K.ball, color: 0xF4F1EA, x: x + 0.05, y: y + 0.095, z: z + 0.045, rot: null, scale: [0.03, 0.015, 0.022] });
                                    build2.add({ geo: K.dot, color: 0xF2A33A, x: x + 0.05, y: y + 0.106, z: z + 0.045, rot: null, scale: [0.014, 0.006, 0.012] });
                                    build2.add({ geo: G.cyl, color: 0x9A5A3A, x: x - 0.05, y: y + 0.093, z: z + 0.04, rot: null, scale: [0.04, 0.008, 0.04] });
                                    build2.add({ geo: G.cyl, color: 0xF4EDE8, x: x - 0.03, y: y + 0.094, z: z - 0.06, rot: null, scale: [0.025, 0.006, 0.025] });
                                    build2.add({ geo: G.box, color: 0x1F3A2A, x: x + 0.02, y: y + 0.13, z: z - 0.1, rot: [0.25, 0, 0], scale: [0.07, 0.09, 0.004] });
                                };

                                addBox4();
                            }

                            // (nigiri on a little wooden board)
                            const makeAddBall2 = () =>
                            {
                                addBox();

                                function addBox()
                                {
                                    {
                                        const x = x0 - 0.18;
                                        const z = z0 - 0.14;
                                        const y = back;
                                        build.add({ geo: G.box, color: HINOKI, x, y: y + 0.015, z, rot: null, scale: [0.34, 0.03, 0.14] });
                                        [0xFF8A5C, 0xD8394B, 0xFFD24A, 0xFF8A5C].forEach((color2, i) =>
                                        {
                                            const dx = -0.12 + i * 0.08;
                                            build2.add({ geo: G.box, color: 0xF4F1EA, x: x + dx, y: y + 0.045, z, rot: null, scale: [0.05, 0.03, 0.08] });
                                            build2.add({ geo: G.box, color: color2, x: x + dx, y: y + 0.065, z, rot: null, scale: [0.058, 0.014, 0.09] });
                                        });
                                    }

                                    // (omurice: an oval plate, the egg, a line of ketchup)
                                    {
                                        const x = x0 + 0.12;
                                        const z = z0 + 0.1;
                                        const y = front;
                                        build.add({ geo: G.cyl, color: PORCELAIN, x, y: y + 0.006, z, rot: null, scale: [0.16, 0.012, 0.11] });
                                        build.add({ geo: K.ball, color: 0xF6D35A, x, y: y + 0.02, z, rot: null, scale: [0.11, 0.05, 0.065] });
                                        build2.add({ geo: G.box, color: 0xC0392B, x, y: y + 0.07, z, rot: [0, 0.3, 0], scale: [0.12, 0.006, 0.014] });
                                    }
                                }

                                // (tempura: two prawns and a leaf on a plate)
                                const addBall2 = () =>
                                {
                                    {
                                        const x = x0 + 0.5;
                                        const z = z0 + 0.1;
                                        const y = front;
                                        build.add({ geo: PLATE, color: 0x2B2B30, x, y: y + 0.006, z, rot: null, scale: [0.13, 1, 0.13] });

                                        for (const [dz, radius] of [[-0.03, 0.3], [0.04, -0.2]])
                                        {
                                            build2.add({ geo: K.ball, color: 0xE3A84A, x, y: y + 0.035, z: z + dz, rot: [0, radius, 0], scale: [0.11, 0.028, 0.03] });
                                            build2.add({ geo: G.cone, color: 0xE0533A, x: x + 0.11 * Math.cos(radius), y: y + 0.04, z: z + dz - 0.11 * Math.sin(radius), rot: [0, radius, -Math.PI / 2], scale: [0.025, 0.04, 0.01] });
                                        }

                                        build2.add({ geo: K.ball, color: 0x6E9A4A, x: x - 0.06, y: y + 0.03, z: z - 0.05, rot: null, scale: [0.04, 0.008, 0.03] });
                                    }

                                    // (the parfait: a tall glass of layers, cream on top, a cherry and a wafer)
                                    {
                                        const x = x0 + 0.42;
                                        const z = z0 - 0.14;
                                        const y = back;
                                        [[0xF4E6C8, 0.05], [0xE89AA8, 0.05], [0x6E3A22, 0.04], [0xF4E6C8, 0.04]].reduce((at, [color2, height]) =>
                                        {
                                            build.add({ geo: CUP, color: color2, x, y: at + height / 2, z, rot: null, scale: [0.05 + (at - y) * 0.15, height, 0.05 + (at - y) * 0.15] });

                                            return at + height;
                                        }, y);
                                        build2.add({ geo: K.dome, color: 0xFBF8F0, x, y: y + 0.18, z, rot: null, scale: [0.055, 0.05, 0.055] });
                                        build2.add({ geo: K.dot, color: 0xC0182B, x, y: y + 0.235, z, rot: null, scale: 0.018 });
                                        build2.add({ geo: G.box, color: 0xD9A25A, x: x + 0.03, y: y + 0.24, z: z - 0.01, rot: [0, 0, 0.3], scale: [0.012, 0.09, 0.03] });
                                    }

                                    // (the price cards along the front step)
                                    for (const dx of [-0.6, -0.18, 0.12, 0.42, 0.5])
                                    {
                                        build2.add({ geo: G.box, color: 0xFFFDF5, x: x0 + dx, y: front + 0.02, z: z0 + 0.235, rot: [-0.3, 0, 0], scale: [0.08, 0.04, 0.004] });
                                    }
                                };

                                addBall2();

                                // (the glass case on it, in a chrome frame)
                                const gy = offsetY + BASE + 0.03;

                                addBox2();

                                function addBox2()
                                {
                                    for (const ex of [-1, 1])
                                    {
                                        for (const ez of [-1, 1])
                                        {
                                            build2.add({ geo: G.box, color: 0xD5DEE5, x: x0 + ex * (loser2 / 2 - 0.01), y: gy + GH / 2, z: z0 + ez * (DEP / 2 - 0.01), rot: null, scale: [0.02, GH, 0.02] });
                                        }
                                    }
                                }

                                for (const scale8 of [-1, 1])
                                {
                                    build2.add({ geo: G.box, color: 0xD5DEE5, x: x0, y: gy + GH, z: z0 + scale8 * (DEP / 2 - 0.01), rot: null, scale: [loser2, 0.02, 0.02] });
                                    build2.add({ geo: G.box, color: 0xD5DEE5, x: x0 + scale8 * (loser2 / 2 - 0.01), y: gy + GH, z: z0, rot: null, scale: [0.02, 0.02, DEP] });
                                }

                                return gy;
                            };

                            const gy = makeAddBall2();

                            add(cellar, mesh({ geo: G.box, material: SHOP_GLASS, x: x0, y: gy + GH / 2, z: z0 })).scale.set(loser2 - 0.02, GH, DEP - 0.02);
                        };

                        addMakeAddBall2();
                    }

                    addPot();

                    function addPot()
                    {
                        addSteamers();

                        function addSteamers()
                        {
                            for (const [dx, count2] of [[-0.3, 5], [0.3, 3]] as const)
                            {
                                const x = STEAMERS.x + dx;
                                const z = STEAMERS.z;

                                for (let i = 0; i < count2; i++)
                                {
                                    build.add({ geo: POT_BODY, color: BAMBOO, x, y: offsetY + 0.05 + i * 0.1, z, rot: null, scale: [0.22, 0.09, 0.22] });
                                    build2.add({ geo: K.ring, color: BAMBOO_DARK, x, y: offsetY + 0.095 + i * 0.1, z, rot: [Math.PI / 2, 0, 0], scale: [0.222, 0.222, 0.2] });
                                }

                                build.add({ geo: K.dome, color: BAMBOO, x, y: offsetY + count2 * 0.1, z, rot: null, scale: [0.22, 0.05, 0.22] });
                                build2.add({ geo: G.cyl, color: BAMBOO_DARK, x, y: offsetY + count2 * 0.1 + 0.05, z, rot: null, scale: [0.04, 0.02, 0.04] });
                            }
                        }

                        {
                            const x = POTS.x;
                            const z = POTS.z;

                            const pot = ({ px, y, radius: radius2, height }: { px: number; y: number; radius: number; height: number }) =>
                            {
                                build.add({ geo: POT_BODY, color: POT_STEEL, x: px, y: y + height / 2, z, rot: null, scale: [radius2, height, radius2] });
                                build2.add({ geo: K.ring, color: shade(POT_STEEL, 0.85), x: px, y: y + height, z, rot: [Math.PI / 2, 0, 0], scale: [radius2, radius2, 0.2] });

                                for (const entry2 of [-1, 1])
                                {
                                    build2.add({ geo: G.box, color: shade(POT_STEEL, 0.8), x: px + entry2 * (radius2 + 0.02), y: y + height * 0.8, z, rot: null, scale: [0.04, 0.02, 0.08] });
                                }

                                return y + height;
                            };

                            const lid = (px: number, y: number, radius2: number) =>
                            {
                                build.add({ geo: K.dome, color: POT_STEEL, x: px, y, z, rot: null, scale: [radius2, 0.05, radius2] });
                                build2.add({ geo: K.dot, color: 0x1E1E22, x: px, y: y + 0.055, z, rot: null, scale: [0.03, 0.015, 0.03] });
                            };

                            lid(x - 0.38, pot({ px: x - 0.38, y: offsetY, radius: 0.25, height: 0.42 }), 0.25);
                            lid(x + 0.12, pot({ px: x + 0.12, y: pot({ px: x + 0.12, y: offsetY, radius: 0.2, height: 0.28 }), radius: 0.16, height: 0.22 }), 0.16);

                            for (let i = 0; i < CELLAR_BUILD_COUNT_3; i++)
                            {
                                const y       = offsetY + 0.035 + i * 0.05;
                                const radius2 = 0.13 - i * 0.012;
                                const turn    = 0.5 - i * 0.35;
                                build.add({ geo: POT_BODY, color: ALUMINIUM, x: x + 0.52, y, z, rot: null, scale: [radius2, 0.06, radius2] });
                                build2.add({ geo: G.cyl, color: WOOD, x: x + 0.52 + Math.sin(turn) * (radius2 + 0.09), y: y + 0.02, z: z + Math.cos(turn) * (radius2 + 0.09), rot: [Math.PI / 2, turn, 0], scale: [0.016, 0.18, 0.016] });
                            }
                        }
                    }
                }

                {
                    const x = CROCK.x;
                    const z = CROCK.z;
                    build.add({ geo: tube({ top: 0.17, bottom: 0.14, height: 0.42, sides: 14 }), color: 0x6E3A22, x, y: offsetY + 0.21, z });
                    build2.add({ geo: K.ring, color: 0xD8C8A8, x, y: offsetY + 0.36, z, rot: [Math.PI / 2, 0, 0], scale: [0.165, 0.165, 0.4] });

                    // (standing in it, leaning out a little each: wooden spoons, a ladle, a spatula and a bundle of long chopsticks)
                    const addSpoon = () =>
                    {
                        for (const [dx, dz, lean, turn, factor3] of [
                            [-0.06, -0.04, 0.12, 0.4, 'spoon'], [0.05, -0.05, 0.1, 2.2, 'spoon'], [0.04, 0.05, 0.16, -0.8, 'ladle'],
                            [-0.05, 0.05, 0.14, 3.6, 'spatula'], [0, 0, 0.05, 1.2, 'sticks'],
                        ] as const)
                        {
                            const ox                            = Math.sin(turn) * lean;
                            const oz                            = Math.cos(turn) * lean;
                            const len                           = factor3 === 'sticks' ? 0.62 : 0.56;
                            const rot: [number, number, number] = [oz, 0, -ox];
                            const tx                            = x + dx + ox * len;
                            const tz                            = z + dz + oz * len;
                            const ty                            = offsetY + 0.15 + len;

                            if (factor3 === 'sticks')
                            {
                                for (const entry2 of [-0.012, 0, 0.012])
                                {
                                    build2.add({ geo: G.box, color: 0xD9B98A, x: x + dx + entry2 + ox * len / 2, y: offsetY + 0.15 + len / 2, z: z + dz + oz * len / 2, rot, scale: [0.008, len, 0.008] });
                                }
                            }
                            else
                            {
                                build2.add({ geo: G.cyl, color: factor3 === 'ladle' ? POT_STEEL : 0xC9A06A, x: x + dx + ox * len / 2, y: offsetY + 0.15 + len / 2, z: z + dz + oz * len / 2, rot, scale: [0.012, len, 0.012] });
                            }

                            if (factor3 === 'spoon')
                            {
                                build.add({ geo: K.ball, color: 0xC9A06A, x: tx, y: ty + 0.02, z: tz, rot, scale: [0.035, 0.06, 0.015] });
                            }

                            if (factor3 === 'ladle')
                            {
                                build.add({ geo: K.ball, color: POT_STEEL, x: tx, y: ty + 0.02, z: tz, rot, scale: [0.05, 0.035, 0.05] });
                            }

                            if (factor3 === 'spatula')
                            {
                                build.add({ geo: G.box, color: 0xC9A06A, x: tx, y: ty + 0.03, z: tz, rot, scale: [0.08, 0.1, 0.012] });
                            }
                        }
                    };

                    addSpoon();
                }

                add(cellar, build.mesh());
                add(cellar, build2.mesh({ cast: false }));
            }
        }
    }
});
