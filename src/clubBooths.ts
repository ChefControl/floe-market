import { AdditiveBlending, CatmullRomCurve3, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, TorusGeometry, TubeGeometry } from 'three';
import { BAND, BANDSTAND, BOOTHS, DESKS, LEDGER, STAGE } from './ecs/cellarPlan';
import { DEN, DOORS, LOANS, VIP } from './layout';
import { type CanvasTex, canvasTex, FONT, G, mesh } from './render';
import { BANQUETTE_POSITION_COUNT, CELLAR_INDEX_LIMIT_2, CELLAR_INDEX_LIMIT_3, CELLAR_ROTATION_COUNT, CELLAR_SCALE_COUNT_5, CELLAR_SCALE_COUNT_6, CELLAR_STEP_COUNT_5, CELLAR_STEP_COUNT_6, CELLAR_STEP_COUNT_7, CELLAR_THRESHOLD_VALUE, CY, WOOD_DARK, add, box, compute, glow } from './cellarFloor';
import { FRAME_H, line } from './cellarWalls';

export function buildClubBooths({ LEATHER, IRONS, MAHOGANY, point, BRASS, vipSign, theCard, GOLD_FOIL, PINK, drumHead, AMBER, iouBoard, face }: { LEATHER: number; IRONS: number; MAHOGANY: number; point: Group; BRASS: number; vipSign: CanvasTex; theCard: CanvasTex; GOLD_FOIL: MeshLambertMaterial; PINK: MeshLambertMaterial; drumHead: CanvasTex; AMBER: MeshLambertMaterial; iouBoard: CanvasTex; face: number })
{
    addVip2();

    {
        const end3   = BANDSTAND;
        const state  = STAGE;
        const top    = CY + end3.h;
        const width2 = end3.x1 - end3.x0;

        const addSing = () =>
        {
            const distance2 = end3.z1 - end3.z0;
            const mx        = (end3.x0 + end3.x1) / 2;

            const addState = () =>
            {
                const mz = (end3.z0 + end3.z1) / 2;
                box({ parent: point, color: 0x231A18, x: mx, y: CY + end3.h / 2, z: mz, sx: width2, sy: end3.h, sz: distance2 });
                box({ parent: point, color: 0x4A2E22, x: mx, y: top + 0.01, z: mz, sx: width2 - 0.06, sy: 0.02, sz: distance2 - 0.06, cast: false });

                for (let x = end3.x0 + 0.3; x < end3.x1 - 0.1; x += 0.5)
                {
                    box({ parent: point, color: 0x3A241C, x, y: top + 0.021, z: mz, sx: 0.015, sy: 0.003, sz: distance2 - 0.08, cast: false });
                }

                box({ parent: point, color: 0x2E211E, x: mx, y: CY + end3.h / 4, z: end3.z1 + 0.15, sx: width2, sy: end3.h / 2, sz: 0.3 });
                box({ parent: point, color: PINK, x: mx, y: top - 0.02, z: end3.z1 + 0.012, sx: width2, sy: 0.025, sz: 0.02, cast: false });
                box({ parent: point, color: PINK, x: mx, y: CY + end3.h / 2 - 0.02, z: end3.z1 + 0.312, sx: width2, sy: 0.022, sz: 0.02, cast: false });
                add(point, mesh({ geo: new CylinderGeometry(state.r, state.r + 0.03, state.h, 32, 1, false, -Math.PI / 2, Math.PI), material: 0x231A18, x: state.x, y: CY + state.h / 2, z: state.z }));
                add(point, mesh({ geo: new CylinderGeometry(state.r - 0.04, state.r - 0.04, 0.02, 32, 1, false, -Math.PI / 2, Math.PI), material: 0x4A2E22, x: state.x, y: top + 0.01, z: state.z, cast: false }));
                const lip = add(point, mesh({ geo: new TorusGeometry(state.r + 0.012, 0.022, 6, 32, Math.PI), material: PINK, x: state.x, y: top - 0.02, z: state.z, cast: false }));
                lip.rotation.x = Math.PI / 2;
                const bulb = glow(0xFFE8B8, 0xE0A040);

                for (let i = 0; i < CELLAR_SCALE_COUNT_6; i++)
                {
                    const angle2 = -1.2 + 2.4 * i / 6;
                    add(point, mesh({ geo: G.sphere, material: bulb, x: state.x + Math.sin(angle2) * (state.r - 0.1), y: top + 0.02, z: state.z + Math.cos(angle2) * (state.r - 0.1), cast: false })).scale.set(0.045, 0.03, 0.045);
                }

                for (let x = end3.x0 + 0.3; x < end3.x1 - 0.1; x += 0.45)
                {
                    if (Math.abs(x - state.x) < state.r + 0.1)
                    {
                        continue;
                    }

                    add(point, mesh({ geo: G.sphere, material: bulb, x, y: top + 0.02, z: end3.z1 - 0.08, cast: false })).scale.set(0.045, 0.03, 0.045);
                }
            };

            addState();

            const light = { color: 0xFFD2EA, transparent: true, blending: AdditiveBlending, depthWrite: false };
            const sing  = { x: state.x, z: state.z + 0.3 };
            const pool  = add(point, new Mesh(new CircleGeometry(0.55, 32), new MeshBasicMaterial({ ...light, opacity: 0.22 })));
            pool.position.set(sing.x, top + 0.025, sing.z);
            pool.rotation.x = -Math.PI / 2;

            const addMic = () =>
            {
                const beam = add(point, mesh({ geo: new CylinderGeometry(0.1, 0.55, 2.9, 24, 1, true), material: new MeshBasicMaterial({ ...light, opacity: 0.05, side: DoubleSide }), x: sing.x, y: top + 1.45, z: sing.z, cast: false }));
                beam.renderOrder = 2;
                const mic = { x: state.x + 0.32, z: state.z + 0.62 };
                add(point, mesh({ geo: new CylinderGeometry(0.11, 0.11, 0.02, 12), material: IRONS, x: mic.x, y: top + 0.01, z: mic.z, cast: false }));
                add(point, mesh({ geo: G.cyl, material: 0xB9C2C9, x: mic.x, y: top + 0.55, z: mic.z })).scale.set(0.012, 1.1, 0.012);
                add(point, mesh({ geo: G.sphere, material: 0x2A2A2E, x: mic.x, y: top + 1.13, z: mic.z })).scale.set(0.045, 0.06, 0.045);

                const PIANO = 0x141216;
                const P0    = BAND.piano;
                const pg    = add(point, new Group());
                pg.position.set(P0.x, top, P0.z);
                const keysX = 0.3;
                const len   = 1.05;
                const wide  = 0.74;
                const cy    = 0.78;
                box({ parent: pg, color: PIANO, x: keysX + 0.35, y: cy, z: 0, sx: 0.7, sy: 0.24, sz: wide });
                const tail = add(pg, mesh({ geo: new CylinderGeometry(wide / 2, wide / 2, 0.24, 24), material: PIANO, x: keysX + 0.7, y: cy, z: 0 }));
                tail.scale.x = (len - 0.7) / (wide / 2);
                box({ parent: pg, color: 0x0C0A0E, x: keysX + 0.62, y: cy + 0.125, z: 0, sx: len - 0.12, sy: 0.01, sz: wide - 0.06, cast: false });

                const addLid2 = () =>
                {
                    for (const [x, z] of [[keysX + 0.08, -wide / 2 + 0.06], [keysX + 0.08, wide / 2 - 0.06], [keysX + len - 0.15, 0]])
                    {
                        add(pg, mesh({ geo: G.cyl, material: PIANO, x, y: (cy - 0.12) / 2, z })).scale.set(0.035, cy - 0.12, 0.035);
                        add(pg, mesh({ geo: G.sphere, material: BRASS, x, y: 0.02, z, cast: false })).scale.setScalar(0.03);
                    }

                    box({ parent: pg, color: PIANO, x: keysX - 0.06, y: cy - 0.07, z: 0, sx: 0.14, sy: 0.1, sz: wide });
                    box({ parent: pg, color: 0xF4F1EA, x: keysX - 0.08, y: cy - 0.01, z: 0, sx: 0.12, sy: 0.025, sz: wide - 0.08, cast: false });

                    for (let index3 = 0; index3 < CELLAR_INDEX_LIMIT_2; index3++)
                    {
                        if (![2, 6, 9, 13].includes(index3 % 14))
                        {
                            box({ parent: pg, color: 0x111114, x: keysX - 0.05, y: cy + 0.01, z: -wide / 2 + 0.08 + index3 * (wide - 0.16) / 14, sx: 0.07, sy: 0.02, sz: 0.022, cast: false });
                        }
                    }

                    box({ parent: pg, color: PIANO, x: keysX + 0.06, y: cy + 0.2, z: 0, sx: 0.02, sy: 0.18, sz: wide * 0.6 }).rotation.z = 0.2;
                    const lid = add(pg, new Group());
                    lid.position.set(keysX + 0.05, cy + 0.13, -wide / 2);
                    lid.rotation.x = -0.6;
                    box({ parent: lid, color: PIANO, x: len / 2 - 0.02, y: 0.01, z: wide / 2, sx: len - 0.05, sy: 0.02, sz: wide });
                    const prop = add(pg, mesh({ geo: G.cyl, material: 0x2A2420, x: keysX + 0.6, y: cy + 0.32, z: wide / 2 - 0.2 }));
                    prop.scale.set(0.012, 0.42, 0.012);
                    prop.rotation.x = 0.45;
                    // (his bench)
                    box({ parent: pg, color: PIANO, x: 0, y: 0.44, z: 0, sx: 0.32, sy: 0.06, sz: 0.6 });

                    for (const scale3 of [-1, 1])
                    {
                        box({ parent: pg, color: PIANO, x: 0, y: 0.21, z: scale3 * 0.24, sx: 0.26, sy: 0.42, sz: 0.04, cast: false });
                    }
                };

                addLid2();
            };

            addMic();

            // (the drums, the octopus behind them on his stool, facing out a little turned)
            const D0 = BAND.drums;
            const dg = add(point, new Group());
            dg.position.set(D0.x, top, D0.z);
            dg.rotation.y = D0.face;
            const SHELL  = 0x7A1E2E;
            const CHROME = 0xC9CDD2;
            const CYMBAL = 0xD9B45A;

            const addDrum = () =>
            {
                add(dg, mesh({ geo: new CylinderGeometry(0.17, 0.2, 0.04, 14), material: IRONS, x: 0, y: 0.47, z: 0 }));
                add(dg, mesh({ geo: G.cyl, material: IRONS, x: 0, y: 0.23, z: 0 })).scale.set(0.03, 0.46, 0.03);
                const kick = add(dg, mesh({ geo: new CylinderGeometry(0.27, 0.27, 0.32, 24), material: SHELL, x: 0.05, y: 0.28, z: 0.6 }));
                kick.rotation.x = Math.PI / 2;

                for (const z of [0.44, 0.76])
                {
                    const hoop = add(dg, mesh({ geo: new TorusGeometry(0.27, 0.015, 5, 24), material: CHROME, x: 0.05, y: 0.28, z, cast: false }));
                    hoop.rotation.y = 0;
                }

                const head = add(dg, new Mesh(new CircleGeometry(0.26, 24), new MeshLambertMaterial({ map: drumHead.tex })));
                head.position.set(0.05, 0.28, 0.765);

                const drum = ({ x, y, z, radius: radius2, height, tilt = 0 }: { x: number; y: number; z: number; radius: number; height: number; tilt?: number }) =>
                {
                    const group3 = add(dg, new Group());
                    group3.position.set(x, y, z);
                    group3.rotation.x = tilt;
                    add(group3, mesh({ geo: new CylinderGeometry(radius2, radius2, height, 20), material: SHELL, x: 0, y: 0, z: 0 }));
                    add(group3, mesh({ geo: new CylinderGeometry(radius2 - 0.01, radius2 - 0.01, 0.01, 20), material: 0xEDE6D6, x: 0, y: height / 2 + 0.003, z: 0, cast: false }));
                    const rim = add(group3, mesh({ geo: new TorusGeometry(radius2, 0.012, 5, 20), material: CHROME, x: 0, y: height / 2, z: 0, cast: false }));
                    rim.rotation.x = Math.PI / 2;
                };

                drum({ x: -0.24, y: 0.6, z: 0.36, radius: 0.17, height: 0.13, tilt: 0.15 });
                add(dg, mesh({ geo: G.cyl, material: CHROME, x: -0.24, y: 0.27, z: 0.36 })).scale.set(0.012, 0.54, 0.012);
                drum({ x: 0.12, y: 0.72, z: 0.5, radius: 0.12, height: 0.16, tilt: 0.35 });
                drum({ x: 0.4, y: 0.42, z: 0.34, radius: 0.19, height: 0.34 });

                const cymbal = ({ x, z, height, radius: radius2, tilt }: { x: number; z: number; height: number; radius: number; tilt: number }) =>
                {
                    add(dg, mesh({ geo: G.cyl, material: CHROME, x, y: height / 2, z })).scale.set(0.012, height, 0.012);
                    add(dg, mesh({ geo: new CylinderGeometry(0.1, 0.13, 0.02, 12), material: IRONS, x, y: 0.01, z, cast: false }));
                    const mesh2 = add(dg, mesh({ geo: new CylinderGeometry(radius2 * 0.15, radius2, 0.02, 24), material: CYMBAL, x, y: height + 0.01, z }));
                    mesh2.rotation.x = tilt;

                    return mesh2;
                };

                cymbal({ x: -0.5, z: 0.3, height: 0.88, radius: 0.17, tilt: 0 });
                add(dg, mesh({ geo: new CylinderGeometry(0.025, 0.17, 0.015, 24), material: CYMBAL, x: -0.5, y: 0.86, z: 0.3, cast: false }));
                cymbal({ x: 0.55, z: 0.62, height: 1.02, radius: 0.25, tilt: -0.2 });

                const addVlen = () =>
                {
                    const V0 = BAND.vibes;
                    const vg = add(point, new Group());
                    vg.position.set(V0.x, top, V0.z);
                    vg.rotation.y = V0.face;
                    const VLEN = 0.95;
                    const vy   = 0.82;

                    for (const scale4 of [-1, 1])
                    {
                        box({ parent: vg, color: IRONS, x: 0, y: vy / 2, z: scale4 * (VLEN / 2 + 0.03), sx: 0.42, sy: 0.03, sz: 0.04 });
                        box({ parent: vg, color: IRONS, x: -0.15, y: vy / 2, z: scale4 * (VLEN / 2 + 0.03), sx: 0.03, sy: vy, sz: 0.04 });
                        box({ parent: vg, color: IRONS, x: 0.15, y: vy / 2, z: scale4 * (VLEN / 2 + 0.03), sx: 0.03, sy: vy, sz: 0.04 });
                        box({ parent: vg, color: IRONS, x: scale4 * 0.13, y: vy - 0.03, z: 0, sx: 0.025, sy: 0.025, sz: VLEN + 0.06, cast: false });
                    }

                    const BAR_GOLD = glow(0xE8C46A, 0x3A2A08);

                    for (const [row, count2, x, up] of [[0, 11, -0.09, 0], [1, 8, 0.12, 0.025]] as const)
                    {
                        for (let i = 0; i < count2; i++)
                        {
                            const factor = i / (count2 - 1);
                            const z      = -VLEN / 2 + 0.04 + factor * (VLEN - 0.08);
                            const long   = 0.2 - 0.08 * factor;
                            box({ parent: vg, color: BAR_GOLD, x, y: vy + up, z, sx: long, sy: 0.018, sz: 0.05 - row * 0.008 });
                            add(vg, mesh({ geo: G.cyl, material: CHROME, x, y: vy - 0.06 - (0.32 - 0.18 * factor) / 2, z, cast: false })).scale.set(0.017, 0.32 - 0.18 * factor, 0.017);
                        }
                    }
                };

                addVlen();
            };

            addDrum();
        };

        addSing();
    }

    const loser  = LOANS;
    const lwest  = line(loser, 'w', 0.1) + 0.07;
    const harry2 = DESKS.harry;
    const hx     = harry2.x;
    const hz     = harry2.z;
    const pieces = LEDGER;
    box({ parent: point, color: 0x1F3A2E, x: (loser.x0 + loser.x1) / 2, y: CY + 0.012, z: (loser.z0 + loser.z1) / 2, sx: loser.x1 - loser.x0 - 0.35, sy: 0.02, sz: loser.z1 - loser.z0 - 0.35, cast: false });
    box({ parent: point, color: 0x2E5A44, x: (loser.x0 + loser.x1) / 2, y: CY + 0.014, z: (loser.z0 + loser.z1) / 2, sx: loser.x1 - loser.x0 - 0.55, sy: 0.02, sz: loser.z1 - loser.z0 - 0.55, cast: false });
    box({ parent: point, color: MAHOGANY, x: hx, y: CY + harry2.h, z: hz, sx: harry2.w, sy: 0.06, sz: harry2.d });

    drawBoard();

    function addVip2()
    {
        const banquette = (object: Object3D) =>
        {
            for (let i = 0; i < BANQUETTE_POSITION_COUNT; i++)
            {
                const angle   = Math.PI * (0.15 + 0.7 * i / 6);
                const radius2 = 0.95;
                const seat    = add(object, new Group());
                seat.position.set(-Math.cos(angle) * radius2, 0, -Math.sin(angle) * radius2);
                seat.rotation.y = Math.PI / 2 - angle;
                box({ parent: seat, color: WOOD_DARK, x: 0, y: 0.2, z: 0, sx: 0.5, sy: 0.4, sz: 0.46 });
                box({ parent: seat, color: LEATHER, x: 0, y: 0.45, z: 0.02, sx: 0.5, sy: 0.12, sz: 0.44 });
                box({ parent: seat, color: LEATHER, x: 0, y: 0.85, z: -0.22, sx: 0.5, sy: 0.8, sz: 0.14 });
            }
        };

        const pedestal = (object: Object3D, radius2: number, height: number) =>
        {
            add(object, mesh({ geo: new CylinderGeometry(0.24, 0.28, 0.04, 14), material: IRONS, x: 0, y: 0.02, z: 0, cast: false }));
            add(object, mesh({ geo: G.cyl, material: IRONS, x: 0, y: height / 2, z: 0 })).scale.set(0.05, height, 0.05);
            add(object, mesh({ geo: new CylinderGeometry(radius2, radius2, 0.05, 22), material: MAHOGANY, x: 0, y: height, z: 0 }));
        };

        {
            const eddie2 = DESKS.eddie;
            const EB     = BOOTHS.eddie;
            const time   = DOORS.find(distance2 => distance2.b === 'vip')!;
            const wallZ  = line(DEN, 's', 0.3);

            for (const x of [time.x0 - 0.3, time.x1 + 0.3])
            {
                const z = wallZ - 0.45;
                add(point, mesh({ geo: new CylinderGeometry(0.11, 0.13, 0.03, 14), material: BRASS, x, y: CY + 0.015, z, cast: false }));
                add(point, mesh({ geo: G.cyl, material: BRASS, x, y: CY + 0.45, z })).scale.set(0.025, 0.9, 0.025);
                add(point, mesh({ geo: G.sphere, material: BRASS, x, y: CY + 0.92, z, cast: false })).scale.setScalar(0.045);
                const rope = new CatmullRomCurve3([compute(x, CY + 0.86, z), compute(x, CY + 0.66, (z + wallZ) / 2), compute(x, CY + 0.84, wallZ - 0.08)]);
                add(point, mesh({ geo: new TubeGeometry(rope, 10, 0.02, 6, false), material: 0x8E1E2E, x: 0, y: 0, z: 0, cast: false }));
            }

            const neon = add(point, new Mesh(new PlaneGeometry(0.9, 0.36), new MeshBasicMaterial({ map: vipSign.tex, transparent: true })));
            neon.position.set((time.x0 + time.x1) / 2, CY + FRAME_H + 0.32, wallZ + 0.1);
            box({ parent: point, color: 0x6A1A1E, x: (VIP.x0 + VIP.x1) / 2, y: CY + 0.012, z: (VIP.z0 + VIP.z1) / 2, sx: VIP.x1 - VIP.x0 - 0.5, sy: 0.02, sz: VIP.z1 - VIP.z0 - 0.5, cast: false });
            box({ parent: point, color: 0xB8862E, x: (VIP.x0 + VIP.x1) / 2, y: CY + 0.01, z: (VIP.z0 + VIP.z1) / 2, sx: VIP.x1 - VIP.x0 - 0.35, sy: 0.02, sz: VIP.z1 - VIP.z0 - 0.35, cast: false });

            // (his table and banquette, turned to face the door)
            const addChalk = () =>
            {
                const group2 = add(point, new Group());
                group2.position.set(eddie2.x, CY, eddie2.z);
                group2.rotation.y = EB.face;
                banquette(group2);
                pedestal(group2, eddie2.r, eddie2.h);
                const top = eddie2.h + 0.025;
                box({ parent: group2, color: 0x1B1A1E, x: -0.22, y: top + 0.05, z: -0.1, sx: 0.22, sy: 0.1, sz: 0.16 });
                box({ parent: group2, color: 0x1B1A1E, x: -0.22, y: top + 0.13, z: -0.1, sx: 0.28, sy: 0.05, sz: 0.07 }).rotation.y = 0.15;
                box({ parent: group2, color: 0xEFE3C4, x: 0.1, y: top + 0.005, z: 0.12, sx: 0.3, sy: 0.01, sz: 0.2, cast: false }).rotation.y = -0.25;

                for (let i = 0; i < CELLAR_SCALE_COUNT_5; i++)
                {
                    add(group2, mesh({ geo: G.cyl, material: i % 2 ? 0xC0392B : 0xF4F1EA, x: 0.24, y: top + 0.012 + i * 0.022, z: -0.14 })).scale.set(0.055, 0.02, 0.055);
                }

                add(group2, mesh({ geo: new CylinderGeometry(0.03, 0.025, 0.12, 10), material: glow(0xD8EEF2, 0x203038), x: -0.02, y: top + 0.06, z: -0.22 }));
                add(group2, mesh({ geo: G.cyl, material: 0x2E6A2E, x: -0.02, y: top + 0.17, z: -0.22 })).scale.set(0.005, 0.12, 0.005);
                add(group2, mesh({ geo: G.sphere, material: 0xC8323A, x: -0.02, y: top + 0.24, z: -0.22 })).scale.setScalar(0.03);
                const west  = line(VIP, 'w', 0.1) + 0.07;
                const chalk = add(point, new Mesh(new PlaneGeometry(0.9, 0.6), new MeshLambertMaterial({ map: theCard.tex })));
                chalk.position.set(west + 0.06, CY + 1.72, eddie2.z);
                chalk.rotation.y = Math.PI / 2;

                // (the champagne: a silver bucket on a stand, a bottle's neck up out of the ice)
                const addVip = () =>
                {
                    const bx = eddie2.x + 0.25;
                    const bz = eddie2.z + eddie2.r + 0.55;
                    add(point, mesh({ geo: G.cyl, material: 0x8A8F96, x: bx, y: CY + 0.32, z: bz })).scale.set(0.02, 0.64, 0.02);
                    add(point, mesh({ geo: new CylinderGeometry(0.16, 0.18, 0.02, 12), material: 0x8A8F96, x: bx, y: CY + 0.01, z: bz, cast: false }));
                    add(point, mesh({ geo: new CylinderGeometry(0.13, 0.1, 0.2, 14), material: new MeshLambertMaterial({ color: 0xC9CDD2, emissive: 0x2A2C30 }), x: bx, y: CY + 0.74, z: bz }));
                    add(point, mesh({ geo: new CylinderGeometry(0.045, 0.05, 0.16, 10), material: 0x1E4A2A, x: bx + 0.02, y: CY + 0.88, z: bz, cast: false })).rotation.z = -0.2;
                    add(point, mesh({ geo: new CylinderGeometry(0.022, 0.03, 0.06, 8), material: GOLD_FOIL, x: bx + 0.04, y: CY + 0.98, z: bz, cast: false })).rotation.z = -0.2;
                    // (the lamp, and the palm)
                    const lx = VIP.x1 - 0.35;
                    const lz = VIP.z0 + 0.35;
                    add(point, mesh({ geo: new CylinderGeometry(0.14, 0.16, 0.04, 14), material: BRASS, x: lx, y: CY + 0.02, z: lz, cast: false }));
                    add(point, mesh({ geo: G.cyl, material: BRASS, x: lx, y: CY + 0.8, z: lz })).scale.set(0.016, 1.6, 0.016);
                    add(point, mesh({ geo: new CylinderGeometry(0.12, 0.2, 0.22, 16, 1, true), material: glow(0xF2C79A, 0x8A4A1A), x: lx, y: CY + 1.66, z: lz }));
                    const px = VIP.x1 - 0.42;
                    const pz = VIP.z1 - 0.42;
                    add(point, mesh({ geo: new CylinderGeometry(0.2, 0.15, 0.36, 12), material: 0x5A2618, x: px, y: CY + 0.18, z: pz }));

                    for (let i = 0; i < CELLAR_ROTATION_COUNT; i++)
                    {
                        const angle = i / 6 * Math.PI * 2;
                        const frond = box({ parent: point, color: 0x3E7A3E, x: px + Math.sin(angle) * 0.18, y: CY + 0.95, z: pz + Math.cos(angle) * 0.18, sx: 0.12, sy: 0.02, sz: 0.5, cast: false });
                        frond.rotation.set(Math.cos(angle) * 0.5, angle, 0);
                    }

                    add(point, mesh({ geo: G.cyl, material: 0x6E4A2A, x: px, y: CY + 0.6, z: pz })).scale.set(0.035, 0.7, 0.035);
                };

                addVip();
            };

            addChalk();
        }
    }

    function drawBoard()
    {
        addHarry2();

        add(point, mesh({ geo: G.sphere, material: AMBER, x: hx, y: CY + 2.1, z: hz, cast: false })).scale.setScalar(0.06);
        const board = add(point, new Mesh(new PlaneGeometry(1.25, 0.73), new MeshLambertMaterial({ map: iouBoard.tex })));
        board.position.set(lwest + 0.02, CY + 1.85, hz);
        board.rotation.y = Math.PI / 2;
        // the clock over the bookkeeper's corner: a white face in a dark rim, its hands at ten to five
        const clock = add(point, new Group());
        clock.position.set(lwest + 0.03, CY + 2.15, pieces.clerk.z - 0.2);
        clock.rotation.y = Math.PI / 2;
        add(clock, mesh({ geo: new CylinderGeometry(0.17, 0.17, 0.04, 20), material: 0x23282C, x: 0, y: 0, z: 0 })).rotation.x = Math.PI / 2;
        add(clock, mesh({ geo: new CylinderGeometry(0.145, 0.145, 0.045, 20), material: 0xF2EEE2, x: 0, y: 0, z: 0.002, cast: false })).rotation.x = Math.PI / 2;

        addCooler2();

        // over the doors of the office and the card room, on the club's side: frosted glass, the name in gold
        for (const [to, name] of [['loans', 'H. HAMMERHEAD · LOANS'], ['cards', 'THREE-CARD TOMMY']] as const)
        {
            const time2 = DOORS.find(distance3 => distance3.b === to)!;
            const plate = canvasTex(256, 64, (context, width4, height) =>
            {
                context.fillStyle = '#B9C6C2';
                context.fillRect(0, 0, width4, height);
                context.fillStyle = 'rgba(255,255,255,.25)';
                context.fillRect(0, 0, width4, height / 2);
                context.fillStyle = '#C9A23A';
                context.font = `800 22px ${FONT}`;
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.fillText(name, width4 / 2, height / 2 + 1);
            });
            const glass = add(point, new Mesh(new PlaneGeometry(1.3, 0.32), new MeshLambertMaterial({ map: plate.tex })));
            glass.position.set(line(DEN, 'w', 0.3) + 0.12, CY + FRAME_H + 0.32, (time2.z0 + time2.z1) / 2);
            glass.rotation.y = Math.PI / 2;
        }

        function addHarry2()
        {
            for (const scale5 of [-1, 1])
            {
                box({ parent: point, color: 0x6E3220, x: hx, y: CY + harry2.h / 2 - 0.02, z: hz + scale5 * (harry2.d / 2 - 0.22), sx: harry2.w - 0.06, sy: harry2.h - 0.04, sz: 0.42 });

                for (const y of [0.2, 0.42, 0.62])
                {
                    box({ parent: point, color: BRASS, x: hx - harry2.w / 2 + 0.02, y: CY + y, z: hz + scale5 * (harry2.d / 2 - 0.22), sx: 0.02, sy: 0.03, sz: 0.14, cast: false });
                }
            }

            box({ parent: point, color: 0x6E3220, x: hx + harry2.w / 2 - 0.04, y: CY + 0.5, z: hz, sx: 0.05, sy: 0.5, sz: harry2.d - 0.86 });
            box({ parent: point, color: BRASS, x: hx + harry2.w / 2 - 0.01, y: CY + harry2.h - 0.05, z: hz, sx: 0.02, sy: 0.03, sz: harry2.d - 0.1, cast: false });
            const ht = CY + harry2.h + 0.03;
            box({ parent: point, color: 0x3A4650, x: hx - 0.05, y: ht + 0.07, z: hz - 0.3, sx: 0.24, sy: 0.14, sz: 0.34 });
            box({ parent: point, color: BRASS, x: hx + 0.07, y: ht + 0.1, z: hz - 0.3, sx: 0.01, sy: 0.04, sz: 0.06, cast: false });
            box({ parent: point, color: 0x7A1E1E, x: hx, y: ht + 0.015, z: hz + 0.05, sx: 0.22, sy: 0.03, sz: 0.3 }).rotation.y = 0.1;
            box({ parent: point, color: 0xF4F1EA, x: hx + 0.01, y: ht + 0.033, z: hz + 0.05, sx: 0.2, sy: 0.006, sz: 0.28, cast: false }).rotation.y = 0.1;

            for (let i = 0; i < CELLAR_STEP_COUNT_5; i++)
            {
                box({ parent: point, color: i % 2 ? 0xF4F1EA : 0xE8DDB8, x: hx + 0.12 - (i % 3) * 0.06, y: ht + 0.004 + i * 0.006, z: hz + 0.42 + (i % 2) * 0.05, sx: 0.13, sy: 0.005, sz: 0.18, cast: false }).rotation.y = (i * 0.9) % 1 - 0.5;
            }

            box({ parent: point, color: 0x2A2A2E, x: hx - 0.15, y: ht + 0.04, z: hz + 0.45, sx: 0.2, sy: 0.08, sz: 0.22 });

            add(point, mesh({ geo: new CylinderGeometry(0.075, 0.085, 0.025, 16), material: BRASS, x: hx - 0.2, y: ht + 0.012, z: hz - 0.52 }));
            add(point, mesh({ geo: G.cyl, material: BRASS, x: hx - 0.2, y: ht + 0.13, z: hz - 0.52 })).scale.set(0.012, 0.22, 0.012);
            const shade = add(point, mesh({ geo: new CylinderGeometry(0.1, 0.1, 0.3, 10, 1, false, 0, Math.PI), material: glow(0x2F7A4A, 0x1E5A34), x: hx - 0.16, y: ht + 0.24, z: hz - 0.52 }));
            shade.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZYX');
            // the lamp hung over the desk: a cord down from the dark, a green enamel shade, its bulb glowing under it
            add(point, mesh({ geo: G.cyl, material: 0x15181D, x: hx, y: CY + 2.6, z: hz, cast: false })).scale.set(0.01, 0.7, 0.01);
            add(point, mesh({ geo: new ConeGeometry(0.26, 0.2, 16, 1, true), material: glow(0x2F7A4A, 0x14402A), x: hx, y: CY + 2.18, z: hz }));
        }

        function addCooler2()
        {
            addDesk2();

            // the hat stand by the door, a fedora on it
            const stand = add(point, new Group());
            stand.position.set(pieces.hats.x, CY, pieces.hats.z);
            add(stand, mesh({ geo: G.cyl, material: WOOD_DARK, x: 0, y: 0.9, z: 0, cast: true })).scale.set(0.035, 1.8, 0.035);

            for (let i = 0; i < CELLAR_STEP_COUNT_7; i++)
            {
                box({ parent: stand, color: WOOD_DARK, x: 0, y: 0.03, z: 0, sx: 0.44, sy: 0.04, sz: 0.05 }).rotation.y = i * Math.PI / 3;
            }

            add(stand, mesh({ geo: new CylinderGeometry(0.26, 0.26, 0.02, 16), material: 0x2E2B33, x: 0.03, y: 1.84, z: 0, cast: true })).rotation.z = -0.2;
            add(stand, mesh({ geo: new CylinderGeometry(0.14, 0.16, 0.13, 14), material: 0x2E2B33, x: 0.03, y: 1.91, z: 0, cast: true })).rotation.z = -0.2;
            // the water cooler: a pale cabinet, a blue bottle upside down on it, paper cones in a holder
            const cooler2 = pieces.cooler;
            box({ parent: point, color: 0xD8D8D0, x: cooler2.x, y: CY + 0.45, z: cooler2.z, sx: 0.3, sy: 0.9, sz: 0.3 });
            add(point, mesh({ geo: G.cyl, material: new MeshLambertMaterial({ color: 0x7AB8E0, transparent: true, opacity: 0.75 }), x: cooler2.x, y: CY + 1.1, z: cooler2.z })).scale.set(0.13, 0.36, 0.13);
            add(point, mesh({ geo: G.sphere, material: new MeshLambertMaterial({ color: 0x7AB8E0, transparent: true, opacity: 0.75 }), x: cooler2.x, y: CY + 0.95, z: cooler2.z, cast: false })).scale.set(0.13, 0.08, 0.13);
            box({ parent: point, color: 0xF4F1EA, x: cooler2.x - 0.16, y: CY + 0.7, z: cooler2.z, sx: 0.02, sy: 0.2, sz: 0.06, cast: false });
            // the potted kelp, tall ribbons of it up out of a clay pot
            const Kp = pieces.kelp;
            add(point, mesh({ geo: new CylinderGeometry(0.2, 0.15, 0.36, 12), material: 0x9A5A3A, x: Kp.x, y: CY + 0.18, z: Kp.z }));

            for (let i = 0; i < CELLAR_ROTATION_COUNT; i++)
            {
                const angle4 = i / 6 * Math.PI * 2;
                const leaf   = box({ parent: point, color: 0x3A7A3A, x: Kp.x + Math.sin(angle4) * 0.07, y: CY + 0.36 + 0.5, z: Kp.z + Math.cos(angle4) * 0.07, sx: 0.07, sy: 1.0 - (i % 3) * 0.15, sz: 0.015, cast: false });
                leaf.rotation.set(Math.cos(angle4) * 0.18, angle4, Math.sin(angle4) * 0.18);
            }

            function addDesk2()
            {
                for (const [len, angle3] of [[0.1, -1.05], [0.07, 0.5]])
                {
                    const hand = box({ parent: clock, color: 0x15181D, x: Math.sin(angle3) * len / 2, y: Math.cos(angle3) * len / 2, z: 0.028, sx: 0.012, sy: len, sz: 0.006, cast: false });
                    hand.rotation.z = -angle3;
                }

                // the filing cabinets along the back wall, each with its four drawers, and two shelves of ledgers over them
                const files2 = pieces.files;
                const fw     = 0.52;
                const fx1    = files2.x + (files2.n - 1) * (fw + 0.06);

                const SPINES = makeSpines();

                // the bookkeeper's desk: ledgers piled up on it, one open, an adding machine with its paper tape curling to the floor
                const desk2 = pieces.desk;
                const ct    = CY + desk2.h;
                box({ parent: point, color: 0x5A3A26, x: desk2.x, y: ct, z: desk2.z, sx: desk2.w, sy: 0.05, sz: desk2.d });

                for (const sx of [-1, 1])
                {
                    for (const sz of [-1, 1])
                    {
                        box({ parent: point, color: 0x3A2618, x: desk2.x + sx * (desk2.w / 2 - 0.04), y: CY + desk2.h / 2, z: desk2.z + sz * (desk2.d / 2 - 0.04), sx: 0.05, sy: desk2.h, sz: 0.05 });
                    }
                }

                for (let i = 0; i < CELLAR_STEP_COUNT_6; i++)
                {
                    box({ parent: point, color: SPINES[(i + 2) % SPINES.length], x: desk2.x - 0.05 + (i % 2) * 0.03, y: ct + 0.04 + i * 0.045, z: desk2.z - desk2.d / 2 + 0.2, sx: 0.28, sy: 0.04, sz: 0.22 }).rotation.y = (i % 3 - 1) * 0.12;
                }

                box({ parent: point, color: 0xF4F1EA, x: desk2.x - 0.02, y: ct + 0.035, z: desk2.z + 0.05, sx: 0.26, sy: 0.01, sz: 0.34, cast: false });
                box({ parent: point, color: 0x2A2A2E, x: desk2.x + 0.05, y: ct + 0.06, z: desk2.z + 0.3, sx: 0.2, sy: 0.08, sz: 0.2 });
                box({ parent: point, color: 0xF4F1EA, x: desk2.x + desk2.w / 2 + 0.01, y: CY + (desk2.h + 0.04) / 2, z: desk2.z + 0.3, sx: 0.005, sy: desk2.h + 0.04, sz: 0.05, cast: false });
                box({ parent: point, color: 0xF4F1EA, x: desk2.x + desk2.w / 2 + 0.14, y: CY + 0.004, z: desk2.z + 0.3, sx: 0.26, sy: 0.005, sz: 0.05, cast: false }).rotation.y = 0.3;

                function makeSpines()
                {
                    for (let i = 0; i < files2.n; i++)
                    {
                        const x = files2.x + i * (fw + 0.06);
                        box({ parent: point, color: 0x4A4F55, x, y: CY + 0.62, z: files2.z, sx: fw, sy: 1.24, sz: 0.5 });

                        for (let index4 = 0; index4 < CELLAR_INDEX_LIMIT_3; index4++)
                        {
                            box({ parent: point, color: 0x3A3F45, x, y: CY + 0.17 + index4 * 0.29, z: files2.z + 0.251, sx: fw - 0.06, sy: 0.012, sz: 0.004, cast: false });
                            box({ parent: point, color: 0x8A9098, x, y: CY + 0.3 + index4 * 0.29, z: files2.z + 0.26, sx: 0.12, sy: 0.02, sz: 0.02, cast: false });
                        }
                    }

                    const SPINES = [0x7A1E1E, 0x1F3A5A, 0x2E4A2A, 0x5A3A1E, 0x3A2A4A, 0x6A5A2A];

                    applyFiles2();

                    // the safe: squat and dark green, its brass dial and handle towards the room
                    const safe2 = pieces.safe;
                    box({ parent: point, color: 0x2C3A34, x: safe2.x, y: CY + 0.42, z: safe2.z, sx: 0.62, sy: 0.84, sz: 0.6 });
                    box({ parent: point, color: 0x24302B, x: safe2.x, y: CY + 0.42, z: safe2.z + 0.31, sx: 0.5, sy: 0.72, sz: 0.02 });
                    add(point, mesh({ geo: new CylinderGeometry(0.07, 0.07, 0.03, 16), material: BRASS, x: safe2.x + 0.08, y: CY + 0.52, z: safe2.z + 0.33 })).rotation.x = Math.PI / 2;
                    box({ parent: point, color: BRASS, x: safe2.x - 0.14, y: CY + 0.36, z: safe2.z + 0.33, sx: 0.12, sy: 0.03, sz: 0.03, cast: false });

                    return SPINES;

                    function applyFiles2()
                    {
                        for (const [j, y] of [1.5, 1.95].entries())
                        {
                            box({ parent: point, color: WOOD_DARK, x: (files2.x + fx1) / 2, y: CY + y, z: face + 0.13, sx: fx1 - files2.x + fw + 0.2, sy: 0.04, sz: 0.26 });

                            { let x = files2.x - fw / 2 + 0.03;

                                for (let  index5 = j * 3; x < fx1 + fw / 2 - 0.05; index5++)
                                {
                                    const width3 = 0.05 + (index5 * 7 % 3) * 0.01;
                                    const hh     = 0.26 + (index5 * 5 % 4) * 0.015;
                                    box({ parent: point, color: SPINES[index5 % SPINES.length], x: x + width3 / 2, y: CY + y + 0.02 + hh / 2, z: face + 0.13, sx: width3 - 0.005, sy: hh, sz: 0.2, cast: false });
                                    x += width3 + (index5 % 7 === CELLAR_THRESHOLD_VALUE ? 0.08 : 0);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
