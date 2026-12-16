import { DoubleSide, Group, type Material, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { CY, WALL } from './cellar';
import { BASINS, MAMA_COUNTER as kitShapes, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES } from './ecs/cellarPlan';
import { contactShadows, type Smudge } from './contact';
import { LOO, RESTO, WING } from './layout';
import { canvasTex, FONT, G, mesh } from './render';
import { BUILD_RUIN_ROTATION_COUNT, BUILD_RUIN_STEP_COUNT, BUILD_RUIN_STEP_COUNT_2, CRATES, TILES_STEP_COUNT, WEB_ANGLE_LIMIT, WEB_FIRST_LIMIT, add, ball, box, cyl, lam, matrix, repeat, sign, stool } from './diningRoom';
import type { Ruin } from './resto';

export function buildRuin(base: Object3D): Ruin
{
    const [wreck, clearing, patched, mended, closed] = [0, 0, 0, 0, 0].map(() =>
    {
        const group = add(base, new Group());
        group.visible = false;

        return group;
    });
    const PLANK   = lam(0xB89A72);
    const PLASTER = lam(0x9C968A);
    const PALE    = lam(0xD2B088);
    const SHEET   = lam(0xD4CFC4);
    const HOLE    = lam(0x140D08);
    const CRATE   = lam(0xA27848);

    const floor = ({ object, material: material2, x, z, width, distance, ry = 0 }: { object: Object3D; material: Material; x: number; z: number; width: number; distance: number; ry?: number }) =>
    {
        const mesh2 = add(object, new Mesh(new PlaneGeometry(width, distance), material2));
        mesh2.rotation.set(-Math.PI / 2, 0, ry);
        mesh2.position.set(x, CY + 0.022, z);
        mesh2.receiveShadow = true;

        return mesh2;
    };

    const smudges: Record<'wreck' | 'clearing' | 'patched', Smudge[]> = { wreck: [], clearing: [], patched: [] };
    TABLES.forEach((point, i) =>
    {
    // (its top down on one edge, the other propped on its pedestal, fallen under it)
        const scale2 = i % 2 ? 1 : -1;
        const top    = cyl({ object: wreck, material: matrix.top, x: point.x + 0.1 * scale2, y: 0.2, z: point.z, radius: 0.42, height: 0.04 });
        top.rotation.z = 0.45 * scale2;
        const leg = cyl({ object: wreck, material: matrix.woodDark, x: point.x + 0.42 * scale2, y: 0.06, z: point.z + 0.05, radius: 0.06, height: 0.6 });
        leg.rotation.x = Math.PI / 2;
        smudges.wreck.push({ x: point.x + 0.12 * scale2, z: point.z, rx: 0.55, rz: 0.48 });

        for (const factor of [-1, 1])
        {

            const st  = add(wreck, new Group());
            const yaw = i * 1.7 + factor * 0.9;
            const TIP = 0.2;
            st.position.set(point.x + factor * TABLE_SEAT, CY + 0.15, point.z + (factor === scale2 ? 0.15 : -0.1));
            st.rotation.order = 'YXZ';
            st.rotation.set(Math.PI / 2 - TIP, yaw, 0);
            cyl({ object: st, material: matrix.woodDark, x: 0, y: 0.2 - CY, z: 0, radius: 0.19, height: 0.07 });
            cyl({ object: st, material: matrix.iron, x: 0, y: -CY, z: 0, radius: 0.03, height: 0.4 });
            cyl({ object: st, material: matrix.iron, x: 0, y: -0.2 - CY, z: 0, radius: 0.11, height: 0.02 });
            smudges.wreck.push({ x: st.position.x, z: st.position.z, rx: 0.18, rz: 0.32, ry: yaw });
        }
    });

    drawKitShapes();

    return { wreck, clearing, patched, mended, closed, crates: CRATES };

    function drawKitShapes()
    {
        for (const [i, point] of STOOLS.entries())
        {
            if (i % 2 === 0)
            {
                const st = cyl({ object: wreck, material: matrix.woodDark, x: point.x + 0.1, y: 0.17, z: point.z, radius: 0.17, height: 0.05 });
                st.rotation.x = 1.4;
                smudges.wreck.push({ x: point.x + 0.1, z: point.z, rx: 0.22, rz: 0.12 });
            }
        }

        // broken planks and rubble along the walls, at 0; stacked neat at 1
        const WALLS = [
            { x: RESTO.x0 + 0.3, z: 10.1, ry: Math.PI / 2 }, { x: RESTO.x0 + 0.3, z: 11.1, ry: Math.PI / 2 }, { x: -2.2, z: RESTO.z1 - 0.3, ry: 0 },
            { x: 2.2, z: WING.z1 - 0.3, ry: 0 }, { x: 4.8, z: WING.z1 - 0.3, ry: 0 }, { x: 7.6, z: WING.z1 - 0.3, ry: 0 }, { x: 9.9, z: WING.z1 - 0.3, ry: 0 },
            { x: WING.x1 - 0.3, z: 13.0, ry: Math.PI / 2 }, { x: WING.x1 - 0.3, z: 14.9, ry: Math.PI / 2 },
        ];
        // (twice what a real plank is, so it reads at the game's distance)
        WALLS.forEach((width, i) =>
        {
            const ax = Math.cos(width.ry);
            const az = -Math.sin(width.ry);

            for (let index = 0; index < BUILD_RUIN_ROTATION_COUNT; index++)
            {
                const mesh2 = box({ object: wreck, material: index % 2 ? PLANK : matrix.woodDark, x: width.x + ax * (index - 2) * 0.2, y: 0.05 + (index % 3) * 0.05, z: width.z + az * (index - 2) * 0.2, sx: 0.9 - index * 0.09, sy: 0.07, sz: 0.14 });
                mesh2.rotation.set((index % 2) * 0.15, width.ry + (index - 2) * 0.55 + i, 0);
            }

            for (let index2 = 0; index2 < BUILD_RUIN_STEP_COUNT; index2++)
            {
                box({ object: wreck, material: PLASTER, x: width.x + ax * (index2 - 1) * 0.3 + 0.1, y: 0.07, z: width.z + az * (index2 - 1) * 0.3 + 0.1, sx: 0.22 - index2 * 0.04, sy: 0.14 - index2 * 0.03, sz: 0.18 }).rotation.y = i + index2;
            }

            smudges.wreck.push({ x: width.x, z: width.z, rx: 0.65, rz: 0.4, ry: width.ry });
        });

        drawBroom();

        // dust sheets over her counter while it's shut
        box({ object: closed, material: SHEET, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h + 0.06, z: (kitShapes.z0 + kitShapes.z1) / 2, sx: kitShapes.x1 - kitShapes.x0 + 0.16, sy: 0.1, sz: kitShapes.z1 - kitShapes.z0 + 0.16 });

        for (const [x, width2] of [[kitShapes.x0 + 0.9, 1.6], [kitShapes.x1 - 0.8, 1.4]] as const)
        {
            const mesh3 = box({ object: closed, material: SHEET, x, y: kitShapes.h - 0.28, z: kitShapes.z1 + 0.1, sx: width2, sy: 0.62, sz: 0.03 });
            mesh3.rotation.x = 0.06;
        }

        function drawBroom()
        {
            for (const width of [WALLS[1], WALLS[4], WALLS[8]])
            {
                for (let index = 0; index < BUILD_RUIN_STEP_COUNT_2; index++)
                {
                    box({ object: clearing, material: index % 2 ? PLANK : matrix.woodDark, x: width.x, y: 0.04 + index * 0.07, z: width.z, sx: 0.9, sy: 0.07, sz: 0.14 }).rotation.y = width.ry + Math.PI / 2 + (index % 2) * 0.06;
                }

                smudges.clearing.push({ x: width.x, z: width.z, rx: 0.2, rz: 0.55, ry: width.ry });
            }

            // a broom against the wing's east wall, a bucket by it
            const broom = add(clearing, new Group());
            broom.position.set(WING.x1 - 0.2, CY, 12.8);
            broom.rotation.z = 0.22;
            cyl({ object: broom, material: 0xB89A6A, x: 0, y: 0.6 - CY, z: 0, radius: 0.018, height: 1.2, cast: false });
            box({ object: broom, material: 0xC9A060, x: 0, y: 0.06 - CY, z: 0, sx: 0.08, sy: 0.12, sz: 0.26 });
            cyl({ object: clearing, material: matrix.steelDark, x: WING.x1 - 0.32, y: 0.13, z: 13.25, radius: 0.13, height: 0.26 });
            cyl({ object: clearing, material: 0x2A3A44, x: WING.x1 - 0.32, y: 0.25, z: 13.25, radius: 0.11, height: 0.01, cast: false });
            smudges.clearing.push({ x: WING.x1 - 0.32, z: 13.25, rx: 0.22 });
            // boards up out of the floor at 0 (dark gaps), new pale ones in their place from 1
            const GAPS = [{ x: -1.6, z: 10.95 }, { x: 5.6, z: 14.25 }, { x: 8.1, z: 13.95 }, { x: 3.7, z: 15.45 }];

            drawWing();

            // bare bulbs on wires as it reopens
            const BULB = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A });

            for (const [x, z] of [[-1.0, 10.7], [1.8, 10.8], [3.6, 13.3], [6.3, 14.2], [8.8, 13.3], [5.0, 15.3]] as const)
            {
                cyl({ object: patched, material: 0x1B1A1E, x, y: 2.6, z, radius: 0.008, height: 0.7, cast: false });
                ball({ object: patched, material: BULB, x, y: 2.22, z, sx: 0.06, sy: 0.08, sz: 0.06 });
            }

            function drawWing()
            {
                for (const group of GAPS)
                {
                    floor({ object: wreck, material: HOLE, x: group.x, z: group.z, width: 1.1, distance: 0.16 });
                    floor({ object: mended, material: PALE, x: group.x, z: group.z, width: 1.1, distance: 0.16 });
                    floor({ object: mended, material: PALE, x: group.x + 0.1, z: group.z + 0.17, width: 0.8, distance: 0.15 });
                }

                // and pale boards nailed over the walls' broken stretches
                for (const [x, z, ry] of [[RESTO.x0 + 0.04, 9.6, Math.PI / 2], [6.3, WING.z1 - 0.04, 0], [WING.x1 - 0.04, 14.0, Math.PI / 2]] as const)
                {
                    for (const factor of [0, 1])
                    {
                        const second = box({ object: mended, material: PALE, x, y: 0.55 + factor * 0.28, z, sx: 0.75, sy: 0.1, sz: 0.03, cast: false });
                        second.rotation.set(0, ry, (factor ? -1 : 1) * 0.18);
                    }
                }

                // tape round the broken tables (1 and 2), and the crates in place of some (2)
                TABLES.forEach((point2, i) =>
                {
                    if (i % 3 === 1)
                    {
                        for (const first of [0.7, -0.7])
                        {
                            const tp = box({ object: mended, material: matrix.tape, x: point2.x, y: 0.757, z: point2.z, sx: 0.78, sy: 0.006, sz: 0.06, cast: false });
                            tp.rotation.y = first;
                        }
                    }

                    if (CRATES.includes(i))
                    {
                        box({ object: patched, material: CRATE, x: point2.x, y: 0.3, z: point2.z, sx: 0.62, sy: 0.6, sz: 0.62 });

                        for (const factor2 of [-1, 0, 1])
                        {
                            box({ object: patched, material: matrix.woodDark, x: point2.x, y: 0.15 + (factor2 + 1) * 0.2, z: point2.z + 0.315, sx: 0.64, sy: 0.025, sz: 0.01, cast: false });
                        }

                        for (const sd of [-1, 1])
                        {
                            stool({ object: patched, x: point2.x + sd * TABLE_SEAT, z: point2.z, height: 0.4 });
                        }

                        smudges.patched.push({ x: point2.x, z: point2.z, rx: 0.48 });
                    }
                });

                for (const [factor2, group2] of [['wreck', wreck], ['clearing', clearing], ['patched', patched]] as const)
                {
                    group2.add(contactShadows(smudges[factor2], CY + 0.03));
                }

                // cobwebs in the corners
                const web = new MeshLambertMaterial({
                    side:        DoubleSide, transparent: true, depthWrite:  false, map:         canvasTex(128, 128, (context, width2) =>
                    {
                        // (fanned out from its top middle, where the corner is)
                        context.strokeStyle = 'rgba(240,240,236,.85)';
                        context.lineWidth = 3;
                        const fan = (time: number, other: number): [number, number] => [width2 / 2 + Math.cos(time) * other, Math.sin(time) * other];

                        for (let angle = 0; angle <= WEB_ANGLE_LIMIT; angle++)
                        {
                            const angle2 = angle / 8 * Math.PI;
                            context.beginPath();
                            context.moveTo(width2 / 2, 0);
                            context.lineTo(...fan(angle2, width2));
                            context.stroke();
                        }

                        for (let row = 14; row < width2 * 0.7; row += 14)
                        {
                            context.beginPath();

                            for (let first = 0; first <= WEB_FIRST_LIMIT; first++)
                            {
                                const angle3 = first / 8 * Math.PI;
                                const other  = row + ((first * 7) % 5);

                                if (first)
                                {
                                    context.lineTo(...fan(angle3, other));
                                }
                                else
                                {
                                    context.moveTo(...fan(angle3, other));
                                }
                            }

                            context.stroke();
                        }
                    }).tex,
                });

                for (const [x, z, ry] of [[RESTO.x0, RESTO.z1, Math.PI * 0.75], [WING.x1, WING.z1, -Math.PI * 0.75], [WING.x1, WING.z0, -Math.PI * 0.25], [WING.x0, WING.z1, Math.PI * 0.75]] as const)
                {
                    const mesh2 = add(wreck, new Mesh(new PlaneGeometry(1.3, 0.9), web));
                    mesh2.position.set(x + Math.sin(ry) * 0.45, CY + WALL - 0.4, z + Math.cos(ry) * 0.45);
                    mesh2.rotation.y = ry;
                }

                // the restroom's floor cracked, a few tiles gone
                for (const [x, z, first] of [[-1.9, 13.3, 0.4], [-0.6, 14.6, -0.7], [-1.4, 15.6, 1.1]] as const)
                {
                    box({ object: wreck, material: 0x2A2420, x, y: 0.02, z, sx: 0.7, sy: 0.005, sz: 0.02, cast: false }).rotation.y = first;
                }

                for (const [x, z] of [[-1.15, 13.9], [-0.25, 15.3]] as const)
                {
                    floor({ object: wreck, material: HOLE, x, z, width: 0.24, distance: 0.24 });
                }
            }
        }
    }
}

export function buildLoo(base: Object3D, still: Object3D)
{
    const tiles = repeat(128, (context, width, height) =>
    {
        context.fillStyle = '#E8E6DE';
        context.fillRect(0, 0, width, height);
        context.fillStyle = 'rgba(70,80,70,.35)';

        for (let index = 0; index <= TILES_STEP_COUNT; index++)
        {
            context.fillRect(index * width / 4 - 1, 0, 2, height);
            context.fillRect(0, index * height / 4 - 1, width, 2);
        }

        context.strokeStyle = 'rgba(40,40,30,.5)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(width * 0.6, height * 0.25);
        context.lineTo(width * 0.68, height * 0.42);
        context.lineTo(width * 0.62, height * 0.5);
        context.stroke();
        context.fillStyle = '#2E8A7E';
        context.fillRect(0, height - 10, width, 10);
    });
    const FACE   = LOO.z0 - 0.17;
    const height = 1.75;
    const face   = add(still, new Mesh(new PlaneGeometry(LOO.x1 - LOO.x0, height), new MeshLambertMaterial({ map: tiles((LOO.x1 - LOO.x0) / 1.0, height / 1.0) })));
    face.position.set((LOO.x0 + LOO.x1) / 2, CY + height / 2, FACE);
    face.receiveShadow = true;
    box({ object: still, material: 0xE8E6DE, x: (LOO.x0 + LOO.x1) / 2, y: height / 2, z: FACE - 0.045, sx: LOO.x1 - LOO.x0, sy: height, sz: 0.08 });
    box({ object: still, material: 0x2E8A7E, x: (LOO.x0 + LOO.x1) / 2, y: height + 0.02, z: FACE - 0.03, sx: LOO.x1 - LOO.x0 + 0.04, sy: 0.04, sz: 0.14 });
    // the mirror, over the basins
    const mx = (BASINS[0].x + BASINS[1].x) / 2;
    box({ object: still, material: 0x8A8F94, x: mx, y: 1.38, z: FACE + 0.015, sx: 1.42, sy: 0.58, sz: 0.02, cast: false });
    add(base, mesh({ geo: new PlaneGeometry(1.34, 0.5), material: new MeshLambertMaterial({ color: 0xA8C8D0, emissive: 0x1A2A30 }), x: mx, y: CY + 1.38, z: FACE + 0.03 }));

    for (const point of BASINS)
    {
        box({ object: still, material: matrix.porcelain, x: point.x, y: 0.82, z: point.z, sx: 0.5, sy: 0.12, sz: 0.36 });
        cyl({ object: still, material: matrix.porcelain, x: point.x, y: 0.4, z: point.z - 0.04, radius: 0.07, height: 0.8 });
        box({ object: still, material: matrix.steel, x: point.x, y: 0.94, z: point.z - 0.12, sx: 0.03, sy: 0.12, sz: 0.03, cast: false });
    }

    // the WC sign, on the wing's side by the door
    drawStalls();

    // the toilets: the first's against the wall, the second's against its south side, taped across
    const toilet = ({ x, z, ry, taped }: { x: number; z: number; ry: number; taped: boolean }) =>
    {
        const group = add(base, new Group());
        group.position.set(x, CY, z);
        group.rotation.y = ry;
        const bowl = add(group, mesh({ geo: G.cyl, material: matrix.porcelain, x: 0, y: 0.21, z: 0.05, cast: true }));
        bowl.scale.set(0.18, 0.42, 0.22);
        add(group, mesh({ geo: G.cyl, material: 0xE8E4DA, x: 0, y: 0.43, z: 0.05 })).scale.set(0.19, 0.03, 0.23);
        const tank = add(group, mesh({ geo: G.box, material: matrix.porcelain, x: 0, y: 0.62, z: -0.17, cast: true }));
        tank.scale.set(0.4, 0.4, 0.16);

        if (taped)
        {
            for (const scale2 of [-1, 1])
            {
                const mesh2 = add(group, mesh({ geo: G.box, material: matrix.tape, x: 0, y: 0.455, z: 0.05 }));
                mesh2.scale.set(0.5, 0.012, 0.06);
                mesh2.rotation.y = scale2 * 0.7;
            }
        }
    };

    toilet({ x: LOO.x0 + 0.32, z: (STALLS.a.z0 + STALLS.a.z1) / 2, ry: Math.PI / 2, taped: false });
    toilet({ x: LOO.x0 + 0.62, z: STALLS.b.z1 - 0.25, ry: Math.PI, taped: true });

    function drawStalls()
    {
        sign({ object: base, x:      WING.x0 - 0.222, y:      0.78, z:      LOO.z0 + 0.8, width:  0.36, height: 0.36, ry:     Math.PI / 2, draw:   (context, width, height2) =>
        {
            context.fillStyle = '#2E7A78';
            context.fillRect(0, 0, width, height2);
            context.fillStyle = '#F2EEE2';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.font = `800 ${Math.round(height2 * 0.42)}px ${FONT}`;
            context.fillText('WC', width / 2, height2 / 2 + 3);
        } });
        // the stalls: their partitions, out from the west wall to their fronts, a gap under each
        const SX   = STALLS.x;
        const PH   = 1.3;
        const PY   = 0.15 + PH / 2;
        const mid  = (LOO.x0 + SX) / 2;
        const deep = SX - LOO.x0;

        for (const z of [STALLS.a.z1 + 0.015, STALLS.b.z1])
        {
            box({ object: still, material: matrix.teal, x: mid, y: PY, z, sx: deep, sy: PH, sz: 0.04 });
        }

        // the first's front, its door shut; a pair of shoes under it
        box({ object: still, material: matrix.teal, x: SX, y: PY, z: (STALLS.a.z0 + STALLS.a.z1) / 2, sx: 0.04, sy: PH, sz: STALLS.a.z1 - STALLS.a.z0 });
        box({ object: still, material: matrix.steel, x: SX + 0.03, y: 0.95, z: (STALLS.a.z0 + STALLS.a.z1) / 2 + 0.3, sx: 0.03, sy: 0.1, sz: 0.03, cast: false });

        for (const dz of [-0.09, 0.09])
        {
            box({ object: still, material: 0x1A1A1E, x: SX - 0.22, y: 0.04, z: (STALLS.a.z0 + STALLS.a.z1) / 2 + dz, sx: 0.24, sy: 0.07, sz: 0.11 });
        }

        // the second's front, either side of its door
        for (const [z0, z1] of [[STALLS.b.z0, STALL_DOOR.z0], [STALL_DOOR.z1, STALLS.b.z1]])
        {
            box({ object: still, material: matrix.teal, x: SX, y: PY, z: (z0 + z1) / 2, sx: 0.04, sy: PH, sz: z1 - z0 });
        }

        // (a cardboard sign stuck on crooked, on the second's front)
        const card = sign({ object: base, x:      SX + 0.03, y:      1.15, z:      (STALL_DOOR.z1 + STALLS.b.z1) / 2, width:  0.42, height: 0.3, ry:     Math.PI / 2, draw:   (context, width, height2) =>
        {
            context.fillStyle = '#C8A472';
            context.fillRect(0, 0, width, height2);
            context.fillStyle = '#2A1A10';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.font = `800 ${Math.round(height2 * 0.26)}px ${FONT}`;
            context.fillText('OUT OF', width / 2, height2 * 0.34);
            context.fillText('ORDER!!', width / 2, height2 * 0.68);
        } });
        card.rotation.z = 0.18;
        (card.material).emissive.setHex(0x302418);
    }
}
