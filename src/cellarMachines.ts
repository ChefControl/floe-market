import { BackSide, BoxGeometry, BufferGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BINS, CHUTE, chuteY, LIFTS, STORES } from './ecs/cellarPlan';
import { CRAFT, PREP } from './layout';
import { type CanvasTex, canvasTex, copyGeo, G, mat, mesh, MINCHO } from './render';
import { CELLAR_SCALE_COUNT_4, CELLAR_STEP_COUNT, CELLAR_STEP_COUNT_3, CHALK_THRESHOLD_VALUE, CY, IRON, LIFT_H, LIFT_LOOP, SACKS, STRAW, WOOD, WOOD_DARK, add, box, cellar, later } from './cellarFloor';
import { WALL, lantern } from './cellarWalls';
import { BAMBOO, BAMBOO_DARK, CEDAR, CEDAR_DARK, HINOKI, ICE, ROPE, SALT, inkBoard, spout } from './cellarHearth';

later(() =>
{

    addChute2();

    const group2 = add(cellar, new Group());
    group2.position.set(SACKS.x, CY, SACKS.z);
    drawChalk();

    function addChute2()
    {
        for (const factor of ['rice', 'fish'] as const)
        {
            const group = add(cellar, new Group());
            group.position.set(LIFTS[factor].x, CY, LIFTS[factor].z);
            group.rotation.y = -Math.PI / 2;
            const winner    = 0.95;
            const distance2 = 0.85;
            const loser     = LIFT_LOOP;

            const addLoser = () =>
            {
                for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
                {
                    box({ parent: group, color: WOOD_DARK, x: x * winner / 2, y: LIFT_H / 2, z: z * distance2 / 2, sx: 0.12, sy: LIFT_H, sz: 0.12 });
                }

                for (let y = 0.4; y < LIFT_H; y += 1.4)
                {
                    box({ parent: group, color: WOOD_DARK, x: 0, y, z: -distance2 / 2, sx: winner, sy: 0.1, sz: 0.1 });

                    for (const scale2 of [-1, 1])
                    {
                        box({ parent: group, color: WOOD_DARK, x: scale2 * winner / 2, y, z: 0, sx: 0.1, sy: 0.1, sz: distance2 });
                    }
                }

                // (its back boarded dark, so the trays going round in front of it show)
                box({ parent: group, color: 0x2A1E17, x: 0, y: LIFT_H / 2, z: -distance2 / 2 + 0.02, sx: winner - 0.1, sy: LIFT_H, sz: 0.04, cast: false });
                box({ parent: group, color: WOOD_DARK, x: 0, y: LIFT_H + 0.05, z: 0, sx: winner + 0.2, sy: 0.14, sz: distance2 + 0.2 });
                // (the hatch's sill, which the chute's top end rests on, and boards across the front under it)
                const sill = CHUTE.y0 - 0.1;
                box({ parent: group, color: WOOD_DARK, x: 0, y: sill, z: distance2 / 2, sx: winner + 0.06, sy: 0.08, sz: 0.16 });

                for (let j = 0; j < Math.floor((sill - 0.06) / 0.19); j++)
                {
                    box({ parent: group, color: j % 2 ? CEDAR_DARK : CEDAR, x: 0, y: 0.14 + j * 0.19, z: distance2 / 2 - 0.01, sx: winner - 0.1, sy: 0.17, sz: 0.03 });
                }

                for (const scale3 of [-1, 1])
                {
                    for (const z of [loser.front, loser.back])
                    {
                        add(group, mesh({ geo: G.rope, material: IRON, x: scale3 * 0.36, y: (loser.bottom + loser.top) / 2, z })).scale.set(1.2, loser.top - loser.bottom, 1.2);
                    }

                    for (const y of [loser.bottom, loser.top])
                    {
                        const wheel = add(group, mesh({ geo: new CylinderGeometry(0.27, 0.27, 0.05, 14), material: IRON, x: scale3 * 0.36, y, z: 0 }));
                        wheel.rotation.z = Math.PI / 2;
                    }
                }
            };

            addLoser();

            // a lamp on its front post, lighting the trays coming down
            lantern({ parent: group, x: winner / 2 + 0.05, y: 2.7, z: distance2 / 2 + 0.05, red: false });

            const z   = LIFTS[factor].z;
            const run = CHUTE.from - CHUTE.to;
            const len = Math.hypot(run, CHUTE.y0 - CHUTE.y1);
            const ch  = add(cellar, new Group());
            ch.position.set((CHUTE.from + CHUTE.to) / 2, CY + (CHUTE.y0 + CHUTE.y1) / 2, z);
            ch.rotation.z = Math.atan2(CHUTE.y0 - CHUTE.y1, run);

            // (in its own space: x along it, up the slope; y up off the bed's top; z across)
            const buildChute = () =>
            {
                box({ parent: ch, color: WOOD_DARK, x: 0, y: -0.045, z: 0, sx: len, sy: 0.03, sz: 0.46 });
                [-0.15, 0, 0.15].forEach((dz, i) => box({ parent: ch, color: i % 2 ? CEDAR_DARK : CEDAR, x: 0, y: -0.015, z: dz, sx: len, sy: 0.03, sz: 0.145 }));
                box({ parent: ch, color: WOOD_DARK, x: len / 2 - 0.02, y: 0.03, z: 0, sx: 0.04, sy: 0.12, sz: 0.44 });

                const addChute = () =>
                {
                    for (const scale4 of [-1, 1])
                    {
                        box({ parent: ch, color: WOOD_DARK, x: 0, y: 0.03, z: scale4 * 0.235, sx: len, sy: 0.12, sz: 0.03 });
                        const pole = add(ch, mesh({ geo: G.cyl, material: BAMBOO, x: 0, y: 0.115, z: scale4 * 0.235 }));
                        pole.scale.set(0.028, len + 0.08, 0.028);
                        pole.rotation.z = Math.PI / 2;

                        for (let progress = -len / 2 + 0.22; progress < len / 2; progress += 0.4)
                        {
                            const node = add(ch, mesh({ geo: G.cyl, material: BAMBOO_DARK, x: progress, y: 0.115, z: scale4 * 0.235 }));
                            node.scale.set(0.034, 0.025, 0.034);
                            node.rotation.z = Math.PI / 2;
                        }

                        for (const progress2 of [-len / 2 + 0.12, 0.02, len / 2 - 0.14])
                        {
                            box({ parent: ch, color: ROPE, x: progress2, y: 0.07, z: scale4 * 0.235, sx: 0.04, sy: 0.15, sz: 0.06 });
                        }
                    }

                    for (const x of [CHUTE.to + 0.42, (CHUTE.from + CHUTE.to) / 2 + 0.2])
                    {
                        const height = chuteY(x) - 0.07;

                        for (const scale5 of [-1, 1])
                        {
                            box({ parent: cellar, color: WOOD_DARK, x, y: CY + height / 2, z: z + scale5 * 0.2, sx: 0.07, sy: height, sz: 0.07 });
                            box({ parent: cellar, color: ROPE, x, y: CY + height - 0.04, z: z + scale5 * 0.2, sx: 0.09, sy: 0.07, sz: 0.09 });
                        }

                        box({ parent: cellar, color: WOOD_DARK, x, y: CY + height - 0.03, z, sx: 0.08, sy: 0.06, sz: 0.52 });
                        box({ parent: cellar, color: WOOD, x, y: CY + 0.28, z, sx: 0.04, sy: 0.05, sz: 0.4 });
                    }
                };

                addChute();

                const addRice = () =>
                {
                    const st = add(cellar, new Group());
                    st.position.set(STORES[factor].x, CY, z);

                    if (factor === 'rice')
                    {
                        const R0 = 0.4;

                        const addRandom2 = () =>
                        {
                            const R1      = 0.44;
                            const Y0      = 0.1;
                            const height2 = 0.72;
                            const random2 = (y: number) => R0 + (R1 - R0) * (y - Y0) / height2;

                            for (const scale6 of [-1, 1])
                            {
                                box({ parent: st, color: WOOD_DARK, x: scale6 * 0.24, y: Y0 / 2, z: 0, sx: 0.12, sy: Y0, sz: 0.9 });
                            }

                            add(st, mesh({ geo: new CylinderGeometry(R1, R0, height2, 18, 1, true), material: CEDAR, x: 0, y: Y0 + height2 / 2, z: 0, cast: true }));
                            add(st, mesh({ geo: new CylinderGeometry(R1 - 0.03, R0 - 0.03, height2, 18, 1, true), material: new MeshLambertMaterial({ color: 0x4A3424, side: BackSide }), x: 0, y: Y0 + height2 / 2, z: 0 }));
                            add(st, mesh({ geo: new CylinderGeometry(R0, R0, 0.02, 18), material: CEDAR_DARK, x: 0, y: Y0 + 0.01, z: 0 }));
                            add(st, mesh({ geo: new CylinderGeometry(random2(0.74) - 0.03, random2(0.74) - 0.03, 0.02, 18), material: 0x3A2A1E, x: 0, y: 0.74, z: 0 }));
                            add(st, mesh({ geo: new TorusGeometry(R1 - 0.015, 0.02, 5, 24), material: CEDAR_DARK, x: 0, y: Y0 + height2, z: 0 })).rotation.x = Math.PI / 2;

                            // (the staves' joints, on the tub's edges, leaning out with it)
                            for (let j = 0; j < CELLAR_STEP_COUNT_3; j++)
                            {
                                const point = add(st, new Group());
                                point.rotation.y = j / 18 * Math.PI * 2;
                                box({ parent: point, color: CEDAR_DARK, x: 0, y: Y0 + height2 / 2, z: (R0 + R1) / 2 + 0.004, sx: 0.014, sy: height2 - 0.02, sz: 0.012 }).rotation.x = Math.atan2(R1 - R0, height2);
                            }

                            for (const y of [0.22, 0.7])
                            {
                                for (const dy of [-0.024, 0.024])
                                {
                                    add(st, mesh({ geo: new TorusGeometry(random2(y + dy) + 0.012, 0.02, 5, 24), material: dy < 0 ? BAMBOO : BAMBOO_DARK, x: 0, y: y + dy, z: 0 })).rotation.x = Math.PI / 2;
                                }
                            }

                            inkBoard({ parent: st, ch: '米', y: 0.44, z: random2(0.44) + 0.03 });
                            spout(st, -random2(0.76), 0.76);
                        };

                        addRandom2();
                    }
                    else
                    {
                        // (the tray of ice and salt it stands in, lumps of both round its foot)
                        for (const scale7 of [-1, 1])
                        {
                            box({ parent: st, color: WOOD_DARK, x: scale7 * 0.47, y: 0.08, z: 0, sx: 0.03, sy: 0.16, sz: 0.96 });
                            box({ parent: st, color: WOOD_DARK, x: 0, y: 0.08, z: scale7 * 0.47, sx: 0.96, sy: 0.16, sz: 0.03 });
                        }

                        box({ parent: st, color: ICE, x: 0, y: 0.06, z: 0, sx: 0.92, sy: 0.12, sz: 0.92, cast: false });

                        for (let j = 0; j < CELLAR_SCALE_COUNT_4; j++)
                        {
                            const side      = j % 4;
                            const progress3 = -0.3 + Math.floor(j / 4) * 0.2;
                            const object    = 0.42;

                            const chooseXzz = () =>
                            {
                                if (side === 0)
                                {
                                    return [progress3, object];
                                }

                                if (side === 1)
                                {
                                    return [object, -progress3];
                                }

                                if (side === 2)
                                {
                                    return [-progress3, -object];
                                }

                                return [-object, progress3];
                            };

                            const [x, zz] = chooseXzz();
                            add(st, mesh({ geo: G.sphere, material: j % 3 ? ICE : SALT, x, y: 0.12, z: zz })).scale.set(0.06 - (j % 2) * 0.015, 0.035, 0.05);
                        }

                        const addEnd2 = () =>
                        {
                            const end2 = 0.76;
                            const Y0   = 0.13;
                            box({ parent: st, color: 0x2A1E17, x: 0, y: Y0 + 0.32, z: 0, sx: end2 - 0.06, sy: 0.62, sz: end2 - 0.06, cast: false });

                            for (const [x, zz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
                            {
                                box({ parent: st, color: WOOD_DARK, x: x * (end2 / 2 - 0.02), y: Y0 + 0.335, z: zz * (end2 / 2 - 0.02), sx: 0.06, sy: 0.67, sz: 0.06 });
                            }

                            for (let j = 0; j < CELLAR_STEP_COUNT; j++)
                            {
                                const y      = Y0 + 0.075 + j * 0.16;
                                const color2 = j % 2 ? CEDAR_DARK : CEDAR;

                                for (const scale8 of [-1, 1])
                                {
                                    box({ parent: st, color: color2, x: 0, y, z: scale8 * (end2 / 2 - 0.01), sx: end2 - 0.1, sy: 0.11, sz: 0.025 });
                                    box({ parent: st, color: color2, x: scale8 * (end2 / 2 - 0.01), y, z: 0, sx: 0.025, sy: 0.11, sz: end2 - 0.1 });
                                }
                            }

                            for (const scale9 of [-1, 1])
                            {
                                box({ parent: st, color: WOOD_DARK, x: 0, y: Y0 + 0.64, z: scale9 * (end2 / 2), sx: end2 + 0.02, sy: 0.05, sz: 0.04 });
                                box({ parent: st, color: WOOD_DARK, x: scale9 * (end2 / 2), y: Y0 + 0.64, z: 0, sx: 0.04, sy: 0.05, sz: end2 + 0.02 });
                            }

                            box({ parent: st, color: ICE, x: 0, y: Y0 + 0.6, z: 0, sx: end2 - 0.08, sy: 0.04, sz: end2 - 0.08, cast: false });

                            for (const [x, zz] of [[-0.26, -0.26], [0.26, -0.24], [0.25, 0.26], [-0.24, 0.25], [0, -0.28]])
                            {
                                add(st, mesh({ geo: G.sphere, material: ICE, x, y: Y0 + 0.63, z: zz })).scale.set(0.07, 0.035, 0.06);
                            }

                            inkBoard({ parent: st, ch: '魚', y: 0.42, z: end2 / 2 + 0.03 });
                            spout(st, -end2 / 2, 0.72);
                        };

                        addEnd2();
                    }
                };

                addRice();

                const tray = add(cellar, new Group());
                tray.position.set(BINS[factor].x, CY, z);
                box({ parent: tray, color: HINOKI, x: 0, y: 0.575, z: 0, sx: 0.5, sy: 0.03, sz: 0.72 });

                for (const scale10 of [-1, 1])
                {
                    box({ parent: tray, color: CEDAR_DARK, x: scale10 * 0.235, y: 0.615, z: 0, sx: 0.03, sy: 0.07, sz: 0.72 });
                    box({ parent: tray, color: CEDAR_DARK, x: 0, y: 0.615, z: scale10 * 0.345, sx: 0.5, sy: 0.07, sz: 0.03 });

                    for (const time of [-1, 1])
                    {
                        box({ parent: tray, color: WOOD_DARK, x: scale10 * 0.18, y: 0.28, z: time * 0.28, sx: 0.05, sy: 0.56, sz: 0.05 });
                    }

                    box({ parent: tray, color: WOOD_DARK, x: scale10 * 0.18, y: 0.14, z: 0, sx: 0.04, sy: 0.04, sz: 0.56 });
                }

                if (factor === 'rice')
                {
                    box({ parent: tray, color: STRAW, x: 0, y: 0.593, z: 0, sx: 0.42, sy: 0.006, sz: 0.64, cast: false });
                }
                else
                {
                    for (const scale11 of [-1, 1])
                    {
                        add(tray, mesh({ geo: G.sphere, material: scale11 < 0 ? 0x3F7A3A : 0x4E8C45, x: scale11 * 0.1, y: 0.593, z: 0 })).scale.set(0.12, 0.004, 0.32);
                    }
                }
            };

            buildChute();
        }
    }

    function drawChalk()
    {
        const BALE = new CylinderGeometry(0.2, 0.2, 0.62, 12);
        const BAND = new TorusGeometry(0.205, 0.022, 5, 14);
        const CAP  = new CylinderGeometry(0.17, 0.17, 0.04, 12);

        for (const [z, y] of [[-0.21, 0.2], [0.21, 0.2], [0, 0.54]])
        {
            const second = add(group2, mesh({ geo: BALE, material: STRAW, x: 0, y, z, cast: true }));
            second.rotation.z = Math.PI / 2;

            for (const x of [-0.2, 0, 0.2])
            {
                add(group2, mesh({ geo: BAND, material: 0xA8894E, x, y, z })).rotation.y = Math.PI / 2;
            }

            for (const x of [-0.32, 0.32])
            {
                add(group2, mesh({ geo: CAP, material: 0xB89A5C, x, y, z })).rotation.z = Math.PI / 2;
            }
        }

        const chalk = canvasTex(256, 160, (cx, width2, height3) =>
        {
            cx.fillStyle = '#23302A';
            cx.fillRect(0, 0, width2, height3);
            cx.strokeStyle = 'rgba(236,232,220,.55)';
            cx.lineWidth = 3;

            drawBeginPath();

            cx.beginPath();
            cx.moveTo(62, 10);
            cx.lineTo(62, height3 - 10);
            cx.stroke();
            cx.fillStyle = 'rgba(240,236,226,.85)';
            cx.font = `800 36px ${MINCHO}`;
            cx.textAlign = 'center';
            cx.textBaseline = 'middle';
            ['米', '魚', '茸'].forEach((ch, i) => cx.fillText(ch, 32, (height3 / 3) * (i + 0.5) + 2));
            cx.strokeStyle = 'rgba(240,236,226,.75)';
            cx.lineWidth = 3;
            [7, 5, 3].forEach((count2, i) =>
            {
                const y = (height3 / 3) * (i + 0.5);

                for (let j = 0; j < count2; j++)
                {
                    const x = 80 + Math.floor(j / 5) * 64 + (j % 5) * 11;
                    cx.beginPath();
                    j % 5 === CHALK_THRESHOLD_VALUE ? (cx.moveTo(x - 50, y + 12), cx.lineTo(x + 6, y - 12)) : (cx.moveTo(x, y - 14), cx.lineTo(x, y + 14));
                    cx.stroke();
                }
            });

            function drawBeginPath()
            {
                for (const y of [height3 / 3, (height3 * 2) / 3])
                {
                    cx.beginPath();
                    cx.moveTo(10, y);
                    cx.lineTo(width2 - 10, y);
                    cx.stroke();
                }
            }
        });
        const bw   = 0.9;
        const bh   = 0.56;
        const bx   = PREP.x0 - 0.3;
        const by   = CY + WALL + 0.08 + bh / 2 + 0.04;
        const edge = mat(0x23302A);
        add(cellar, new Mesh(new BoxGeometry(0.04, bh, bw), [new MeshLambertMaterial({ map: chalk.tex }), edge, edge, edge, edge, edge])).position.set(bx, by, 2.6);

        for (const scale12 of [-1, 1])
        {
            box({ parent: cellar, color: WOOD_DARK, x: bx, y: by + scale12 * (bh / 2 + 0.02), z: 2.6, sx: 0.06, sy: 0.04, sz: bw + 0.08, cast: false });
            box({ parent: cellar, color: WOOD_DARK, x: bx, y: by, z: 2.6 + scale12 * (bw / 2 + 0.02), sx: 0.06, sy: bh, sz: 0.04, cast: false });
        }
    }
});
export const TANSU    = { x: CRAFT.x0 + 0.95, z: CRAFT.z0 + 0.25 };
export const CRATES   = { x: 8.3, z: CRAFT.z0 + 0.42 };
export const DONABE   = { x: 9.95, z: CRAFT.z0 + 0.4 };
export const SHELF    = { x: CRAFT.x1 - 0.45, z: 9.75 };
export const SHOWCASE = { x: 8.85, z: 10.05 };
export const STEAMERS = { x: 7.7, z: CRAFT.z1 - 0.4 };
export const POTS     = { x: 9.3, z: CRAFT.z1 - 0.4 };
export const CROCK    = { x: CRAFT.x0 + 0.4, z: CRAFT.z1 - 0.3 };

export function pictures(geo: BufferGeometry, map: CanvasTex['tex'], at: Matrix4[])
{
    return add(cellar, new Mesh(mergeGeometries(at.map(matrix => copyGeo(geo).applyMatrix4(matrix))), new MeshLambertMaterial({ map })));
}

export const placed      = ({ x, y, z, turn = 0 }: { x: number; y: number; z: number; turn?: number }) => new Matrix4().makeRotationY(turn).setPosition(x, y, z);
export const HEMP        = 0x8A6A44;
export const BLACK_IRON  = 0x1E1E22;
export const PORCELAIN   = 0xF2EEE6;
export const INDIGO      = 0x2B3A67;
export const LACQUER_RED = 0xB0302A;
export const ALUMINIUM   = 0xC8CED2;
export const POT_STEEL   = 0xB8C4CC;
export const COPPER      = 0xB86B3A;
export const CLAY_GLAZE  = 0x4A3428;
export const SHOP_GLASS  = new MeshLambertMaterial({ color: 0xCFE8F0, transparent: true, opacity: 0.2, depthWrite: false });
