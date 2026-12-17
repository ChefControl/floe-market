import { CylinderGeometry, DoubleSide, Mesh, MeshLambertMaterial, PlaneGeometry, TorusGeometry, Vector3 } from 'three';
import { CY, PIT_STEPS, type Place, places, RING, RING_HALF, RING_R } from './cellar';
import { BAR, TUNNELS } from './ecs/cellarPlan';
import { Build, detail, K, rbox, tube } from './kit';
import { ARENA } from './layout';
import { canvasTex, FONT, G, MINCHO } from './render';
import { BANNERS, BUILD_STREET_BUILD4_COUNT, BUILD_STREET_SIDE_LIMIT, COUNTERCLOCKWISE, LANTERNS, PALLET_BUILD_COUNT, TIN, TOP_STEP_COUNT, add, balls, banner, board, clad, compute, flat, glow, hash, look, onBack, panels, planks, right, sag, sawdust, seatGroups, sheet, sheets, stoneTiles, tracks, wire } from './cellarMaterials';

export function buildStreet()
{
    const street2 = tracks.street;
    const NX      = (ARENA.x0 + ARENA.x1) / 2;
    const NZ      = ARENA.z0 - 0.1;

    // 1–2: scrap tin patched over the piles, the ARENA board, and bare bulbs on a wire (the bulbs stay)
    drawArena();

    addRing();

    // 2–7: the ring's bales mended, a rope tied round them here and there (High: its loose ends)
    buildArenaSigns();

    const walkway = (from: number, to: number, color3: number[]) =>
    {
        const group6 = look({ track: street2, from, to, x: -9.6, y: CY, z: 2.4 });
        const build3 = new Build();
        const steps  = RING.x - RING_HALF - PIT_STEPS[1].out - 0.2;

        { let i = 0;

            for (let  z = 6.3; z > RING.z + 0.45; z -= 0.22, i++)
            {
                build3.add({ geo: G.box, color: color3[i % color3.length], x: -9.6, y: CY + 0.012, z, rot: null, scale: [0.95, 0.024, 0.2] });
            }
        }

        { let i = 0;

            for (let  x = -9.1; x < steps; x += 0.22, i++)
            {
                build3.add({ geo: G.box, color: color3[(i + 1) % color3.length], x: x + 0.11, y: CY + 0.012, z: RING.z, rot: null, scale: [0.2, 0.024, 0.95] });
            }
        }

        for (const scale4 of [-1, 1])
        {
            build3.add({ geo: G.box, color: color3[2], x: -9.6 + scale4 * 0.5, y: CY + 0.014, z: (6.4 + RING.z + 0.45) / 2, rot: null, scale: [0.06, 0.028, 6.4 - RING.z - 0.45] });
        }

        add(group6, build3.mesh({ cast: false }));
    };

    walkway(3, 5, [0xD1A872, 0xC49A64, 0xA57A48]);

    // the cushions: navy (3–6), then purple (7–)
    const cushions = ({ from, to, color: color3, piping }: { from: number; to: number; color: number; piping: number }) =>
    {
        const group6 = look({ track: street2, from, to, x: ARENA.x0 + 2, y: CY + 1, z: ARENA.z0 + 2 });
        const geo    = rbox({ width: 0.42, height: 0.07, depth: 0.38, radius: 0.025 });
        const byPart = new Map<Place['part'], Build>();

        for (const place of places)
        {
            const build3 = byPart.get(place.part) ?? byPart.set(place.part, new Build()).get(place.part)!;
            // (the VIP boxes' seats are a cushion on each box's mat, under where the fan kneels)
            const y = place.part === 'vip' ? CY + 0.455 : place.pos.y + 0.06;
            const z = place.part === 'vip' ? place.pos.z + 0.1 : place.pos.z;
            build3.add({ geo, color: color3, x: place.pos.x, y, z });
            build3.add({ geo: G.box, color: piping, x: place.pos.x, y: y + 0.036, z, rot: null, scale: [0.3, 0.004, 0.02] });
        }

        for (const [part, build4] of byPart)
        {
            const mesh2 = add(group6, build4.mesh({ cast: false }));
            seatGroups.push({ g: mesh2, part });
        }
    };

    cushions({ from: 3, to: 7, color: 0x2B3A67, piping: 0x3E5088 });

    const banners = (from: number, to: number, mats: MeshLambertMaterial[]) =>
    {
        const group6 = look({ track: street2, from, to, x: NX, y: CY + 3, z: NZ });
        const build3 = new Build();
        mats.forEach((material, index) =>
        {
            const collectMap2 = (): [number, number, number, number, number, (number | undefined)?, (number | undefined)?][] =>
            {
                const selected = BANNERS.filter((_, i) => i % 2 === index);

                return selected.map(({ side, a }) =>
                {
                    const [x, y, z, ry] = onBack({ side, first2: a, y: 3.05, out: 0.05 });

                    return [x, y, z, 0.55, 2.3, ry];
                });
            };

            return sheets(group6, material, collectMap2());
        });

        for (const { side, a } of BANNERS)
        {
            for (const y of [4.22, 1.88])
            {
                const [x, yy, z] = onBack({ side, first2: a, y, out: 0.07 });
                build3.add({ geo: G.cyl, color: 0x2A1810, x, y: yy, z, rot: side === 'n' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], scale: [0.025, 0.66, 0.025] });
            }
        }

        add(group6, build3.mesh({ cast: false }));
    };

    const tex = (field: string, band: string, ink: string) => new MeshLambertMaterial({ map: banner(field, band, ink).tex, side: DoubleSide });
    hangBanners();

    function drawArena()
    {
        {
            const group                                                    = look({ track: street2, from: 1, to: 3, x: NX, y: CY, z: NZ });
            const patches: [('n' | 'w'), number, number, number, number][] = [
                ['n', -9.9, 1.6, 1.5, 1.9], ['n', -8.0, 2.9, 1.2, 1.5], ['n', -6.6, 1.3, 1.6, 1.4], ['n', -2.8, 1.7, 1.4, 2.0], ['n', -1.0, 3.4, 1.1, 1.3],
                ['n', 0.9, 1.5, 1.5, 1.7], ['n', 2.7, 2.6, 1.2, 1.8], ['n', -13.3, 2.2, 0.8, 1.6], ['n', -4.6, 4.9, 1.3, 1.0],
                ['w', -8.5, 1.8, 1.4, 1.9], ['w', -6.4, 3.2, 1.2, 1.4], ['w', -4.0, 1.5, 1.6, 1.6], ['w', -1.4, 2.6, 1.3, 2.1], ['w', 1.3, 1.6, 1.5, 1.5],
                ['w', 3.6, 2.9, 1.2, 1.6],
            ];
            TIN.forEach((tex, index) =>
            {
                const collectMap = (): [number, number, number, number, number, (number | undefined)?, (number | undefined)?][] =>
                {
                    const selected = patches.filter((_, i) => i % 2 === index);

                    return selected.map(([side, first2, y, width, height], i) =>
                    {
                        const [x, yy, z, ry] = onBack({ side, first2, y, out: 0.01 + (i % 2) * 0.004 });

                        return [x, yy, z, width, height, ry, (hash(i + index * 20) - 0.5) * 0.08];
                    });
                };

                return sheets(group, new MeshLambertMaterial({ map: tex(0.7, 0.7) }), collectMap());
            });
            // the board, hand-painted, nailed up over the RING sign, above the lanterns
            const sign = board(256, 80, (context, width, height) =>
            {
                context.fillStyle = '#7A5A3C';
                context.fillRect(0, 0, width, height);

                for (let y = 0; y < height; y += 20)
                {
                    context.fillStyle = 'rgba(30,18,10,.35)';
                    context.fillRect(0, y, width, 2);
                }

                context.fillStyle = '#F2EBDD';
                context.font = `800 52px ${FONT}`;
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.save();
                context.translate(width / 2, height / 2 + 4);
                context.rotate(-0.03);
                context.fillText('ARENA', 0, 0);
                context.restore();
                context.fillStyle = 'rgba(242,235,221,.5)';
                context.fillRect(width * 0.62, height * 0.72, 3, 12);
            });
            sheet({ object: group, material: sign, x: NX, y: CY + 4.75, z: ARENA.z0 - 0.085, width: 2.0, height: 0.62, ry: 0, rz: 0.03 });
            const nails = new Build();

            for (const scale2 of [-1, 1])
            {
                nails.add({ geo: K.dot, color: 0x2E2E33, x: NX + scale2 * 0.9, y: CY + 4.75 + scale2 * 0.03, z: ARENA.z0 - 0.07, rot: null, scale: 0.03 });
            }

            add(group, nails.mesh({ cast: false }));
        }

        addArena2();

        function addArena2()
        {
            {
                const group2           = look({ track: street2, from: 1, to: 99, x: NX, y: CY + 4.4, z: NZ });
                const offsetY          = CY + 4.45;
                const bulbs: Vector3[] = [];

                const run = (side: 'n' | 'w', hooks: number[]) =>
                {
                    const pt             = (first2: number, y: number) => side === 'n' ? compute(first2, y, ARENA.z0 + 0.06) : compute(ARENA.x0 + 0.06, y, first2);
                    const pts: Vector3[] = [];

                    for (let i = 0; i + 1 < hooks.length; i++)
                    {
                        const span = sag({ vector: pt(hooks[i], offsetY), second: pt(hooks[i + 1], offsetY), drop: 0.28, count: 8 });
                        pts.push(...(i ? span.slice(1) : span));

                        for (const factor of [2, 4, 6])
                        {
                            bulbs.push(span[factor].clone().setY(span[factor].y - 0.1));
                        }
                    }

                    wire({ object: group2, pts, radius: 0.01, color: 0x1A1614 });
                };

                run('n', [ARENA.x0 + 0.2, ...LANTERNS.n, ARENA.x1 - 0.2]);
                run('w', [ARENA.z0 + 0.2, ...LANTERNS.w, ARENA.z1 - 0.2]);
                balls({ object: group2, material: glow(0xFFF1C8, 0xFFC872), at: bulbs, radius: 0.055, ry: 0.07 });
                const caps = new Build();

                for (const bulb of bulbs)
                {
                    caps.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.06, sides: 6 }), color: 0x2A2420, x: bulb.x, y: bulb.y + 0.08, z: bulb.z });
                }

                add(group2, caps.mesh({ cast: false }));
            }
        }
    }

    function addRing()
    {
        {
            const group3 = look({ track: street2, from: 2, to: 3, x: RING.x - 4.5, y: CY, z: RING.z + 3.5 });
            const dust   = new MeshLambertMaterial({ map: sawdust().tex, transparent: true, depthWrite: false });
            flat({ object: group3, material: dust, list: [[-9.6, -3.2, 2.0, 1.6], [-9.2, 2.6, 2.4, 1.8], [-6.2, 3.6, 2.2, 1.4], [-2.6, 3.4, 1.8, 1.4], [-0.2, -2.0, 1.8, 1.6], [-6.6, -6.2, 2.0, 1.4]], y: CY + 0.006 });
            const build = new Build();
            const PAL   = [0xA88760, 0x9A7A52, 0xB0906A];

            const pallet = (x: number, z: number, factor: number) =>
            {
                for (const dx of [-0.5, 0, 0.5])
                {
                    build.add({ geo: G.box, color: 0x6A4E32, x: x + dx, y: CY + 0.04, z, rot: null, scale: [0.1, 0.08, 1.1] });
                }

                for (let j = 0; j < PALLET_BUILD_COUNT; j++)
                {
                    build.add({ geo: G.box, color: PAL[(j + factor) % 3], x, y: CY + 0.09, z: z - 0.48 + j * 0.24, rot: null, scale: [1.2, 0.025, 0.16] });
                }
            };

            pallet(-9.6, 4.6, 0);
            pallet(-9.6, 3.2, 1);
            pallet(-9.4, 1.9, 2);

            for (const [x, z, radius] of [[-8.0, 4.2, 0.3], [-7.0, 5.0, -0.2], [-8.6, 5.6, 0.5]])
            {
                build.add({ geo: G.box, color: 0xB8936A, x, y: CY + 0.01, z, rot: [0, radius, 0], scale: [1.0, 0.012, 0.8] });
            }

            // plank scraps leaning on the ring's south and west sides
            for (const [x, rz] of [[-6.6, 0.12], [-5.4, -0.08], [-1.8, 0.15]])
            {
                build.add({ geo: G.box, color: x < -6 ? 0x7A6248 : 0x8E7050, x: RING.x + x + 4.4, y: CY + 0.36, z: RING.z + RING_HALF + 0.14, rot: [-0.28, 0, rz], scale: [0.24, 0.8, 0.035] });
            }

            for (const [z, rx] of [[-3.7, 0.1], [0.7, -0.12]])
            {
                build.add({ geo: G.box, color: 0x84684C, x: RING.x - RING_HALF - 0.14, y: CY + 0.36, z: RING.z + z + 1.4, rot: [rx, 0, 0.28], scale: [0.035, 0.8, 0.24] });
            }

            // the sack
            build.add({ geo: K.ball, color: 0xC9B98E, x: -8.1, y: CY + 0.24, z: -3.5, rot: null, scale: [0.24, 0.26, 0.2] });
            build.add({ geo: K.ball, color: 0xF4F1EA, x: -8.1, y: CY + 0.47, z: -3.5, rot: null, scale: [0.13, 0.05, 0.11] });
            build.add({ geo: tube({ top: 0.05, bottom: 0.07, height: 0.1, sides: 6 }), color: 0x8A7A52, x: -8.1, y: CY + 0.5, z: -3.5 });
            add(group3, build.mesh({ cast: true }));
        }
    }

    function buildArenaSigns()
    {
        addRing2();

        // 3–7: a wooden salt box over the tin bucket on the ring's north-east corner
        {
            const color2 = RING_HALF - 0.55;
            const x      = RING.x + color2;
            const z      = RING.z - color2;
            const group5 = look({ track: street2, from: 3, to: 8, x, y: CY + right, z });
            const build2 = new Build();
            build2.add({ geo: rbox({ width: 0.52, height: 0.42, depth: 0.52, radius: 0.02 }), color: 0xB8925E, x, y: CY + right + 0.21, z });
            build2.add({ geo: rbox({ width: 0.56, height: 0.05, depth: 0.56, radius: 0.01 }), color: 0x6E4C30, x, y: CY + right + 0.41, z });
            build2.add({ geo: G.box, color: 0xF4F1EA, x, y: CY + right + 0.425, z, rot: null, scale: [0.44, 0.01, 0.44] });
            add(group5, build2.mesh({ cast: true }));
        }

        // 3: the tin's down for fresh plank walls, and a walkway of planks to the ring's west steps (3–4: then polished, 5–)
        clad(look({ track: street2, from: 3, to: 6, x: NX, y: CY, z: NZ }), planks);

        function addRing2()
        {
            {
                const group4 = look({ track: street2, from: 2, to: 8, x: RING.x, y: CY, z: RING.z });
                const second = new Build();
                const ends   = new Build();
                const out    = RING_HALF - 0.08;

                for (let side = 0; side < BUILD_STREET_SIDE_LIMIT; side++)
                {
                    const angle  = (side * Math.PI) / 2;
                    const nx     = Math.cos(angle);
                    const nz     = Math.sin(angle);
                    const alongZ = side % 2 === 0;

                    for (const scale3 of [-1.6, 0.5, 2.3])
                    {
                        const x = RING.x + nx * out - nz * scale3;
                        const z = RING.z + nz * out + nx * scale3;

                        for (const y of [0.15, 0.44])
                        {
                            second.add({ geo: new TorusGeometry(0.17, 0.028, 4, 12), color: 0x5A4428, x, y: CY + y, z, rot: alongZ ? [0, 0, 0] : [0, Math.PI / 2, 0] });
                        }

                        for (const factor of [-1, 1])
                        {
                            ends.add({ geo: G.cone, color: 0x6E5530, x: x + nx * 0.2, y: CY + 0.5, z: z + nz * 0.2 + factor * 0.04 * (alongZ ? 1 : 0), rot: [nz * 0.6, 0, -nx * 0.6], scale: [0.025, 0.14, 0.025] });
                        }
                    }
                }

                add(group4, second.mesh({ cast: false }));
                const hi = add(group4, ends.mesh({ cast: false }));
                detail(null, hi);
            }
        }
    }

    function hangBanners()
    {
        banners(4, 6, [tex('#F2EEE4', '#26345E', '#1E1A18'), tex('#26345E', '#F2EEE4', '#F4F1EA')]);
        banners(6, 99, [tex('#4A2266', '#C9A23A', '#F2D06B'), tex('#5B2A86', '#C9A23A', '#F4F1EA')]);

        {
            const tx     = TUNNELS.find(progress => progress.side === 'n')!.at;
            const group6 = look({ track: street2, from: 4, to: 99, x: tx, y: CY + 5.2, z: NZ });
            const scroll = board(128, 192, (context, width, height) =>
            {
                context.fillStyle = '#EFE6CF';
                context.fillRect(0, 0, width, height);
                context.strokeStyle = '#8A6A3A';
                context.lineWidth = 4;
                context.strokeRect(8, 8, width - 16, height - 16);
                context.fillStyle = '#1E1A18';
                context.font = `800 62px ${MINCHO}`;
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.fillText('相', width / 2, height * 0.32);
                context.fillText('撲', width / 2, height * 0.68);
            });
            sheet({ object: group6, material: scroll, x: tx, y: CY + 5.2, z: ARENA.z0 - 0.06, width: 0.8, height: 1.2 });
            const rods = new Build();

            for (const y of [5.82, 4.58])
            {
                rods.add({ geo: G.cyl, color: 0x2A1810, x: tx, y: CY + y, z: ARENA.z0 - 0.05, rot: [0, 0, Math.PI / 2], scale: [0.03, 0.92, 0.03] });
            }

            add(group6, rods.mesh({ cast: false }));
        }

        // 5: a stone floor, the walkway polished dark, and a deck of it round the ring's foot
        addArena();

        walkway(5, 99, [0x4A2A1C, 0x52301F, 0x2E1810]);
        // 6: dark panelling with thin gold trim
        clad(look({ track: street2, from: 6, to: 99, x: NX, y: CY, z: NZ }), panels);
        // 7: purple cushions
        cushions({ from: 7, to: 99, color: 0x5B2A86, piping: 0xC9A23A });

        {
            const group8 = look({ track: street2, from: 8, to: 99, x: RING.x, y: CY, z: RING.z });

            const drawBuild4 = () =>
            {
                const build4 = new Build();
                const TOP    = RING_HALF + 0.12;
                const FOOT   = RING_HALF + 0.32;
                const CLAY   = 0xC98A4E;
                const STRAW  = 0xE2C064;
                // (the mound's a square frustum: a cylinder of four sides, turned to square up)
                build4.add({ geo: new CylinderGeometry(TOP * Math.SQRT2, FOOT * Math.SQRT2, right + 0.004, 4, 1), color: CLAY, x: RING.x, y: CY + (right + 0.004) / 2, z: RING.z, rot: [0, Math.PI / 4, 0] });

                const drawRing = () =>
                {
                    const top = canvasTex(512, 512, (context, width2, height) =>
                    {
                        const px      = width2 / (TOP * 2);
                        const cx      = width2 / 2;
                        const radius2 = RING_R * px;
                        context.fillStyle = '#D29A5C';
                        context.fillRect(0, 0, width2, height);
                        const shine = context.createRadialGradient(cx, cx, radius2 * 0.2, cx, cx, radius2);
                        shine.addColorStop(0, 'rgba(240,190,120,.35)');
                        shine.addColorStop(1, 'rgba(240,190,120,0)');
                        context.fillStyle = shine;
                        context.fillRect(0, 0, width2, height);
                        // the band of raked sand round the ring, combed in rings
                        context.fillStyle = '#E6CFA2';
                        context.beginPath();
                        context.arc(cx, cx, radius2 + 0.6 * px, 0, Math.PI * 2);
                        context.arc(cx, cx, radius2 + 0.12 * px, 0, Math.PI * 2, COUNTERCLOCKWISE);
                        context.fill();
                        context.strokeStyle = 'rgba(150,110,60,.35)';
                        context.lineWidth = 1.5;

                        drawBeginPath();

                        function drawBeginPath()
                        {
                            for (let index = 0.18; index < TOP_STEP_COUNT; index += 0.07)
                            {
                                context.beginPath();
                                context.arc(cx, cx, radius2 + index * px, 0, Math.PI * 2);
                                context.stroke();
                            }
                        }
                    });
                    const face = add(group8, new Mesh(new PlaneGeometry(TOP * 2, TOP * 2), new MeshLambertMaterial({ map: top.tex })));
                    face.rotation.x = -Math.PI / 2;
                    face.position.set(RING.x, CY + right + 0.006, RING.z);
                    face.receiveShadow = true;
                    // the ring of bales over the hawser, and the four bulges just out from it
                    build4.add({ geo: new TorusGeometry(RING_R, 0.15, 6, 64), color: STRAW, x: RING.x, y: CY + right + 0.07, z: RING.z, rot: [Math.PI / 2, 0, 0] });

                    for (let index = 0; index < BUILD_STREET_BUILD4_COUNT; index++)
                    {
                        const angle3 = (index * Math.PI) / 2;
                        build4.add({ geo: new TorusGeometry(RING_R + 0.3, 0.12, 6, 10, 0.24), color: STRAW, x: RING.x, y: CY + right + 0.07, z: RING.z, rot: [Math.PI / 2, 0, angle3 - 0.12] });
                    }

                    // bales along the top's four edges, and a band of rope on each
                    for (let index2 = 0; index2 < BUILD_STREET_BUILD4_COUNT; index2++)
                    {
                        const alongX = index2 % 2 === 0;
                        const scale4 = index2 < 2 ? -1 : 1;
                        const x      = RING.x + (alongX ? 0 : scale4 * (TOP - 0.16));
                        const z      = RING.z + (alongX ? scale4 * (TOP - 0.16) : 0);
                        build4.add({ geo: G.cyl, color: STRAW, x, y: CY + right + 0.09, z, rot: alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], scale: [0.1, TOP * 2 - 0.4, 0.1] });
                    }

                    // the steps, cut into the clay over the pallets, east and west, edged in straw
                    for (const sx of [-1, 1])
                    {
                        for (const { out, top: top2 } of PIT_STEPS)
                        {
                            const x = RING.x + sx * (RING_HALF + out);
                            build4.add({ geo: G.box, color: CLAY, x, y: CY + top2 / 2, z: RING.z, rot: null, scale: [0.5, top2 + 0.01, 1.32] });
                            build4.add({ geo: G.cyl, color: STRAW, x: x + sx * 0.23, y: CY + top2 - 0.02, z: RING.z, rot: [Math.PI / 2, 0, 0], scale: [0.045, 1.3, 0.045] });
                        }
                    }
                };

                drawRing();

                // the salt boxes, red lacquer on black stands, over the tin buckets' corners, and the water bucket
                const color3 = RING_HALF - 0.55;

                for (const [dx, dz] of [[color3, -color3], [-color3, -color3]])
                {
                    const x = RING.x + dx;
                    const z = RING.z + dz;
                    build4.add({ geo: rbox({ width: 0.5, height: 0.12, depth: 0.5, radius: 0.015 }), color: 0x1E1612, x, y: CY + right + 0.06, z });
                    build4.add({ geo: rbox({ width: 0.46, height: 0.3, depth: 0.46, radius: 0.02 }), color: 0xB0302A, x, y: CY + right + 0.27, z });
                    build4.add({ geo: G.box, color: 0xF4F1EA, x, y: CY + right + 0.425, z, rot: null, scale: [0.38, 0.01, 0.38] });
                }

                build4.add({ geo: tube({ top: 0.26, bottom: 0.23, height: 0.36, sides: 14 }), color: 0x9A6A3E, x: RING.x - color3, y: CY + right + 0.18, z: RING.z + color3 });

                for (const y of [0.08, 0.28])
                {
                    build4.add({ geo: new TorusGeometry(0.25, 0.015, 4, 16), color: 0x2E2E33, x: RING.x - color3, y: CY + right + y, z: RING.z + color3, rot: [Math.PI / 2, 0, 0] });
                }

                build4.add({ geo: tube({ top: 0.235, bottom: 0.235, height: 0.01, sides: 14 }), color: 0x3C6E8F, x: RING.x - color3, y: CY + right + 0.34, z: RING.z + color3 });
                add(group8, build4.mesh({ cast: true }));
            };

            drawBuild4();
        }

        function addArena()
        {
            {
                const group7   = look({ track: street2, from: 5, to: 99, x: RING.x, y: CY, z: RING.z });
                const width    = ARENA.x1 - ARENA.x0 + 0.2;
                const distance = ARENA.z1 - ARENA.z0 + 0.2;
                const mesh2    = add(group7, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
                mesh2.rotation.x = -Math.PI / 2;
                mesh2.position.set((ARENA.x0 + ARENA.x1) / 2, CY + 0.003, (ARENA.z0 + ARENA.z1) / 2);
                mesh2.receiveShadow = true;
                const build3 = new Build();
                const seams  = new Build();
                const IN     = RING_HALF - 0.05;
                const OUT    = RING_HALF + 1.0;
                const mid    = (IN + OUT) / 2;

                const addRing3 = () =>
                {
                    for (const [sx, sz, len, alongX] of [[0, -1, OUT * 2, true], [0, 1, OUT * 2, true], [-1, 0, IN * 2, false], [1, 0, IN * 2, false]] as const)
                    {
                        const x = RING.x + sx * mid;
                        const z = RING.z + sz * mid;
                        build3.add({ geo: G.box, color: 0x4A2A1C, x, y: CY + 0.016, z, rot: null, scale: alongX ? [len, 0.026, OUT - IN] : [OUT - IN, 0.026, len] });

                        for (let angle2 = -len / 2 + 0.3; angle2 < len / 2; angle2 += 0.3)
                        {
                            seams.add({ geo: G.box, color: 0x2E1810, x: alongX ? x + angle2 : x, y: CY + 0.03, z: alongX ? z : z + angle2, rot: null, scale: alongX ? [0.012, 0.002, OUT - IN] : [OUT - IN, 0.002, 0.012] });
                        }
                    }
                };

                addRing3();

                add(group7, build3.mesh({ cast: false }));
                detail(null, add(group7, seams.mesh({ cast: false })));
            }
        }
    }
}

export const POST = (() =>
{
    const { x0, x1, z0, z1 } = BAR;

    return [compute(x0 + 0.08, 0, z0 + 0.08), compute(x1 - 0.14, 0, z0 + 0.08), compute(x1 - 0.14, 0, z1 - 0.12), compute(x0 + 0.08, 0, z1 - 0.12)];
})();
export const POLE                      = 2.7;
export const SIDES: [number, number][] = [[3, 0], [0, 1], [1, 2]];
