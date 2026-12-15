import { AdditiveBlending, DoubleSide, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, Vector3 } from 'three';
import { CY, WALL } from './cellar';
import { CLUB_DOOR, MAMA, MAMA_COUNTER as kitShapes, RISE, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES, TILL } from './cellarPlan';
import { belowGround, crowdModel } from './characters';
import { flatten, mama, settle } from './family';
import { ARENA, CRAFT, DOORS, LOO, RESTO, WING } from './layout';
import { canvasTex, FONT, G, MINCHO, mesh } from './render';
import { bubble } from './speech';
import { crowdStyle } from './wardrobe';
import { BUILD_ROTATION_COUNT, BUILD_STEP_COUNT, BUILD_STEP_COUNT_2, LOOP, LX0, LX1, NOREN_OF_STEP_COUNT, ORDER, SEATS, SHOP_NOREN_OF_STEP_COUNT, add, ball, bowlModel, box, compute, cyl, gingham, lam, lantern, matrix, nabe, panelling, plane, resto, sag, sign, slats, stool, tapeMat, type Built, type Diner, wire } from './diningRoom';
import { buildLoo, buildRuin } from './diningFixtures';

export function build(): Built
{
    const base  = add(resto, new Group());
    const still = add(base, new Group());
    const looks = [0, 1, 2].map(() =>
    {
        const group = add(resto, new Group());
        group.visible = false;

        return group;
    });
    const [, l2, l3] = looks;

    // ---- the front door, from the arena: a noren across it, a red lantern either side ----
    const DOOR = { x0: -1.9, x1: -0.7 };
    const DX   = (DOOR.x0 + DOOR.x1) / 2;

    // (three of it: torn while it's a ruin, patched with a paper OPEN sign as it reopens, then whole)
    const norenOf = ({ torn, open }: { torn: boolean; open: boolean }) => (context: CanvasRenderingContext2D, width: number, height: number) =>
    {
        const count = 3;
        const sw    = width / count;

        drawLineTo();

        function drawLineTo()
        {
            for (let i = 0; i < count; i++)
            {
                context.fillStyle = '#23305A';

                if (!torn)
                {
                    context.fillRect(i * sw + 3, 0, sw - 6, height);
                    continue;
                }

                // a ragged hem, one strip half gone
                const end = i === 1 ? height * 0.45 : height * (0.78 + 0.08 * i);
                context.beginPath();
                context.moveTo(i * sw + 3, 0);
                context.lineTo(i * sw + sw - 3, 0);

                for (let index = 0; index <= NOREN_OF_STEP_COUNT; index++)
                {
                    context.lineTo(i * sw + sw - 3 - index * (sw - 6) / 6, end - ((index * 7 + i * 3) % 5) * height * 0.035);
                }

                context.closePath();
                context.fill();
            }
        }

        context.fillStyle = '#1A2444';
        context.fillRect(0, 0, width, height * 0.14);
        context.fillStyle = torn ? '#9A9488' : '#F2EEE2';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height * 0.4)}px ${MINCHO}`;
        context.fillText('ちゃんこ', width / 2, height * 0.6);

        drawFillStyle2();

        function drawFillStyle2()
        {
            if (open)
            {
                context.save();
                context.translate(width * 0.72, height * 0.72);
                context.rotate(-0.12);
                context.fillStyle = '#F4EEDC';
                context.fillRect(-width * 0.16, -height * 0.13, width * 0.32, height * 0.26);
                context.fillStyle = '#B0202E';
                context.font = `800 ${Math.round(height * 0.16)}px ${FONT}`;
                context.fillText('OPEN', 0, 2);
                context.restore();
            }
        }
    };

    const NW     = DOOR.x1 - DOOR.x0 + 0.1;
    const noren  = sign({ object: base, x: DX, y: 1.68, z: RESTO.z0 - 0.02, width: NW, height: 0.62, ry: 0, draw: norenOf({ torn: false, open: false }) });
    const norens = [norenOf({ torn: true, open: false }), norenOf({ torn: true, open: true }), null].map(callback => callback ? new MeshLambertMaterial({ map: canvasTex(Math.round(NW * 220), Math.round(0.62 * 220), callback).tex, side: DoubleSide, alphaTest: 0.5 }) : noren.material as Material);

    return finishFinishKitShapes();

    function finishFinishKitShapes()
    {
        for (const x of [DOOR.x0 - 0.35, DOOR.x1 + 0.35])
        {
            lantern({ object: base, material: matrix.red, x, y: 1.75, z: RESTO.z0 + 0.12, cord: 0.25 });
        }

        const SD = DOORS.find(distance => distance.a === 'wing' && distance.b === 'craft')!;
        const SW = SD.x1 - SD.x0 + 0.5;
        const SH = 1.4;

        const shopNorenOf = (torn: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) =>
        {
            const count = 3;
            const sw    = width / count;

            drawFillStyle();

            function drawFillStyle()
            {
                for (let i = 0; i < count; i++)
                {
                    context.fillStyle = torn ? '#3B4363' : '#23305A';

                    if (!torn)
                    {
                        context.fillRect(i * sw + 3, 0, sw - 6, height);
                        continue;
                    }

                    // a ragged hem, each strip torn off at its own length, the middle one shortest
                    const end = height * [0.82, 0.5, 0.68][i];
                    context.beginPath();
                    context.moveTo(i * sw + 3, 0);
                    context.lineTo(i * sw + sw - 3, 0);

                    for (let index = 0; index <= SHOP_NOREN_OF_STEP_COUNT; index++)
                    {
                        context.lineTo(i * sw + sw - 3 - index * (sw - 6) / 7, end - ((index * 5 + i * 3) % 4) * height * 0.04);
                    }

                    context.closePath();
                    context.fill();
                }

                context.fillStyle = torn ? '#2A3048' : '#1A2444';
                context.fillRect(0, 0, width, height * 0.08);

                if (torn)
                {
                    // a hole worn through the first strip, and a stain down the last
                    context.clearRect(sw * 0.35, height * 0.5, sw * 0.25, height * 0.08);
                    context.fillStyle = 'rgba(40, 30, 20, 0.45)';
                    context.fillRect(sw * 2.3, height * 0.15, sw * 0.35, height * 0.35);
                }
            }

            context.fillStyle = torn ? '#8E8A80' : '#F4F1EA';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.font = `800 ${Math.round(sw * 0.62)}px ${FONT}`;
            context.fillText('道', sw / 2, height * 0.3);
            context.fillText('具', sw * 2.5, height * 0.3);
            context.lineWidth = sw * 0.07;
            context.strokeStyle = context.fillStyle;
            context.beginPath();
            context.arc(width / 2, height * 0.24, sw * 0.17, 0, Math.PI * 2);
            context.stroke();
        };

        const shopNorens = [true, false].map(enabled => new MeshLambertMaterial({ map: canvasTex(Math.round(SW * 160), Math.round(SH * 160), shopNorenOf(enabled)).tex, side: DoubleSide, alphaTest: 0.5 }));
        const shopNoren  = plane({ object: base, material: shopNorens[0], x: (SD.x0 + SD.x1) / 2, y: 1.93 - SH / 2, z: (SD.z0 + SD.z1) / 2 + 0.15, width: SW, height: SH });
        // ---- the back wall behind Mama: a panel over the arena's low wall, the name board on it ----
        const BACK = { x0: kitShapes.x0 - 0.1, x1: RISE.x - 0.32 };

        return finishKitShapes();

        function finishKitShapes()
        {
            const BZ = ARENA.z1 + 0.1;
            box({ object: still, material: matrix.wood, x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.4, z: BZ, sx: BACK.x1 - BACK.x0, sy: 0.8, sz: 0.1 });
            box({ object: still, material: matrix.woodDark, x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.83, z: BZ, sx: BACK.x1 - BACK.x0 + 0.06, sy: 0.06, sz: 0.16 });

            const nameBoard = (lacquer: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) =>
            {
                context.fillStyle = lacquer ? '#1A0E0A' : '#5A3422';
                context.fillRect(0, 0, width, height);
                context.strokeStyle = lacquer ? '#D2AA4A' : '#C9A23A';
                context.lineWidth = lacquer ? 5 : 9;
                context.strokeRect(8, 8, width - 16, height - 16);
                context.fillStyle = lacquer ? '#E8C46A' : '#F2E2B0';
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.font = `800 ${Math.round(height * 0.4)}px ${FONT}`;
                context.fillText('HONEST CHANKO', width / 2, height * 0.44);
                context.fillStyle = lacquer ? '#C9A23A' : '#E0B860';
                context.font = `700 ${Math.round(height * 0.15)}px ${FONT}`;
                context.fillText("MAMA MORAY'S · SINCE YESTERDAY", width / 2, height * 0.79);
            };

            const BW                           = 1.65;
            const board                        = sign({ object: base, x: (kitShapes.x0 + RISE.x - 0.32) / 2, y: WALL + 0.42, z: BZ + 0.066, width: BW, height: 0.48, ry: 0, draw: nameBoard(false), px: 300 });
            const boards: [Material, Material] = [board.material, new MeshLambertMaterial({ map: canvasTex(Math.round(BW * 300), 144, nameBoard(true)).tex })];
            // the menu: a chalkboard on its stand in the corner by the door
            const menu = sign({ object: base, x:      RESTO.x0 + 0.42, y:      0.62, z:      RESTO.z0 + 0.35, width:  0.6, height: 0.78, ry:     0.55, draw:   (context, width, height) =>
            {
                context.fillStyle = '#1F2A24';
                context.fillRect(0, 0, width, height);
                context.strokeStyle = '#6A4630';
                context.lineWidth = 12;
                context.strokeRect(0, 0, width, height);
                context.fillStyle = '#E8E4D8';
                context.textAlign = 'center';
                context.font = `800 ${Math.round(height * 0.13)}px ${FONT}`;
                context.fillText('MENU', width / 2, height * 0.2);
                context.font = `600 ${Math.round(height * 0.085)}px ${FONT}`;
                ['Chanko', 'Chanko', 'Big chanko', 'Ask Mama'].forEach((text2, i) => context.fillText(text2, width / 2, height * (0.4 + i * 0.15)));
            } });
            menu.rotation.x = -0.12;

            for (const scale2 of [-1, 1])
            {
                const leg = box({ object: still, material: matrix.woodDark, x: RESTO.x0 + 0.42 + scale2 * 0.26 * Math.cos(0.55), y: 0.5, z: RESTO.z0 + 0.3 - scale2 * 0.26 * Math.sin(0.55), sx: 0.04, sy: 1.0, sz: 0.04 });
                leg.rotation.x = 0.12;
            }

            // ---- the counter, the belt round its top, and the slot the belt comes up through ----
            const counter                        = box({ object: base, material: matrix.wood, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h / 2, z: (kitShapes.z0 + kitShapes.z1) / 2, sx: kitShapes.x1 - kitShapes.x0, sy: kitShapes.h, sz: kitShapes.z1 - kitShapes.z0 });
            const counters: [Material, Material] = [matrix.wood, matrix.lacquer];
            placeKitShapes();

            function placeKitShapes()
            {
                box({ object: still, material: matrix.top, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h + 0.02, z: (kitShapes.z0 + kitShapes.z1) / 2, sx: kitShapes.x1 - kitShapes.x0 + 0.12, sy: 0.04, sz: kitShapes.z1 - kitShapes.z0 + 0.12 });
                // (a foot rail along its front, for the stools)
                box({ object: still, material: matrix.brass, x: (kitShapes.x0 + kitShapes.x1) / 2, y: 0.22, z: kitShapes.z1 + 0.09, sx: kitShapes.x1 - kitShapes.x0 - 0.2, sy: 0.03, sz: 0.03, cast: false });
                const belt = new MeshLambertMaterial({ map: slats(12, 1) });

                const run = (vector: Vector3, second: Vector3) =>
                {
                    const mid    = vector.clone().lerp(second, 0.5);
                    const len    = vector.distanceTo(second);
                    const alongX = Math.abs(second.x - vector.x) > Math.abs(second.z - vector.z);
                    const mesh2  = box({ object: still, material: belt, x: mid.x, y: mid.y - CY - 0.02, z: mid.z, sx: alongX ? len + 0.26 : 0.26, sy: 0.03, sz: alongX ? 0.26 : len + 0.26, cast: false });

                    for (const scale3 of [-1, 1])
                    {
                        box({ object: still, material: matrix.steelDark, x: mid.x + (alongX ? 0 : scale3 * 0.15), y: mid.y - CY, z: mid.z + (alongX ? scale3 * 0.15 : 0), sx: alongX ? len + 0.3 : 0.025, sy: 0.05, sz: alongX ? 0.025 : len + 0.3, cast: false });
                    }

                    return mesh2;
                };

                for (let i = 1; i < LOOP.length - 1; i++)
                {
                    run(LOOP[i - 1], LOOP[i]);
                }

                // the slot in the counter's top the bowls come up through, a steel rim round it
                box({ object: still, material: 0x0B0C0D, x: RISE.x, y: kitShapes.h + 0.045, z: RISE.z, sx: 0.24, sy: 0.01, sz: 0.26, cast: false });

                for (const scale3 of [-1, 1])
                {
                    box({ object: still, material: matrix.steel, x: RISE.x + scale3 * 0.14, y: kitShapes.h + 0.05, z: RISE.z, sx: 0.03, sy: 0.02, sz: 0.32, cast: false });
                    box({ object: still, material: matrix.steel, x: RISE.x, y: kitShapes.h + 0.05, z: RISE.z + scale3 * 0.15, sx: 0.31, sy: 0.02, sz: 0.03, cast: false });
                }

                // on the counter's inside: her till, a stack of clean bowls, a pot of her own
                box({ object: still, material: matrix.brass, x: TILL.x, y: kitShapes.h + 0.16, z: TILL.z, sx: 0.34, sy: 0.24, sz: 0.26 });
                box({ object: still, material: matrix.brass, x: TILL.x, y: kitShapes.h + 0.31, z: TILL.z - 0.03, sx: 0.3, sy: 0.06, sz: 0.18 }).rotation.x = -0.4;
                const NOTES = lam(0x7AA65E);

                for (let i = 0; i < BUILD_ROTATION_COUNT; i++)
                {
                    const mesh2 = box({ object: still, material: NOTES, x: TILL.x - 0.08 + i * 0.04, y: kitShapes.h + 0.3 + (i % 2) * 0.02, z: TILL.z + 0.1, sx: 0.06, sy: 0.012, sz: 0.12, cast: false });
                    mesh2.rotation.set(0.5, 0, (i - 2) * 0.2);
                }

                for (let i = 0; i < BUILD_STEP_COUNT; i++)
                {
                    cyl({ object: still, material: matrix.bowl, x: LX0 + 0.45, y: kitShapes.h + 0.07 + i * 0.045, z: TILL.z, radius: 0.08 - i * 0.002, height: 0.05 });
                }
            }

            nabe({ object: base, x: LX1 - 0.55, y: kitShapes.h + 0.04, z: TILL.z, scale: 0.6 });
            // Mama Moray, behind her counter
            const mm = mama();

            return finishTables();

            function finishTables()
            {
                mm.position.set(MAMA.x, CY, MAMA.z);
                settle({ hood: mm });
                base.add(mm);
                // stools along the front
                const stools = add(base, new Group());

                for (const point of STOOLS)
                {
                    stool({ object: stools, x: point.x, z: point.z, height: 0.62 });
                }

                // ---- the tables: each its own, with what's set out on it (a nabe and two bowls) ----
                const tables = TABLES.map(point2 =>
                {
                    const group = add(base, new Group());
                    const set   = add(group, new Group());
                    cyl({ object: group, material: matrix.woodDark, x: point2.x, y: 0.36, z: point2.z, radius: 0.06, height: 0.72 });
                    cyl({ object: group, material: matrix.woodDark, x: point2.x, y: 0.02, z: point2.z, radius: 0.24, height: 0.04 });
                    cyl({ object: group, material: matrix.top, x: point2.x, y: 0.73, z: point2.z, radius: 0.42, height: 0.04 });
                    nabe({ object: set, x: point2.x, y: 0.75, z: point2.z, scale: 0.72 });

                    for (const scale4 of [-1, 1])
                    {
                        stool({ object: group, x: point2.x + scale4 * TABLE_SEAT, z: point2.z, height: 0.45 });
                        const second = bowlModel();
                        second.position.set(point2.x + scale4 * 0.27, CY + 0.75, point2.z + 0.06);
                        set.add(second);
                    }

                    // (a paper lantern over each)
                    lantern({ object: base, material: matrix.paper, x: point2.x, y: 2.25, z: point2.z, cord: 0.5 });

                    return { g: group, set };
                });

                return finishStallB();

                function finishStallB()
                {
                    for (const x of [0.4, 2.4])
                    {
                        lantern({ object: base, material: matrix.paper, x, y: 2.35, z: (kitShapes.z0 + kitShapes.z1) / 2, cord: 0.5 });
                    }

                    // ---- the restroom ----
                    buildLoo(base, still);
                    const stallB = add(base, new Group());
                    stallB.position.set(STALLS.x, CY, STALL_DOOR.z0);

                    {
                        const winner = STALL_DOOR.z1 - STALL_DOOR.z0;
                        const mesh3  = add(stallB, mesh({ geo: G.box, material: matrix.teal, x: 0, y: 0.8, z: winner / 2, cast: true }));
                        mesh3.scale.set(0.04, 1.25, winner - 0.02);
                        // (the group's at the floor already: its pieces' heights are its own)
                        const oo = sign({ object: stallB, x:      0.025, y:      1.12 - CY, z:      winner / 2, width:  0.7, height: 0.26, ry:     Math.PI / 2, draw:   (context, width, height) =>
                        {
                            context.fillStyle = '#F2EEE2';
                            context.fillRect(0, 0, width, height);
                            context.fillStyle = '#B0202E';
                            context.textAlign = 'center';
                            context.textBaseline = 'middle';
                            context.font = `800 ${Math.round(height * 0.5)}px ${FONT}`;
                            context.fillText('OUT OF ORDER', width / 2, height / 2 + 2);
                        } });
                        (oo.material).emissive.setHex(0x404040);
                        box({ object: stallB, material: matrix.steel, x: 0.04, y: 0.95 - CY, z: winner - 0.08, sx: 0.04, sy: 0.12, sz: 0.03, cast: false });
                    }

                    return finishFinishPanel();

                    function finishFinishPanel()
                    {
                        const material2 = tapeMat();
                        const tapeWhole = add(base, new Group());
                        const tapeTorn  = add(base, new Group());

                        {
                            const x   = STALLS.x + 0.06;
                            const z0  = STALLS.b.z0 + 0.05;
                            const z1  = STALLS.b.z1 - 0.05;
                            const len = Math.hypot(z1 - z0, 0.6);

                            for (const scale4 of [-1, 1])
                            {
                                const strip = add(tapeWhole, new Mesh(new PlaneGeometry(len, 0.07), material2));
                                strip.position.set(x + (scale4 + 1) * 0.004, CY + 0.95, (z0 + z1) / 2);
                                strip.rotation.set(0, -Math.PI / 2, scale4 * Math.atan2(0.6, z1 - z0));
                            }

                            // torn away: a length hanging off the front's north end, and a scrap off its south end
                            const hang = add(tapeTorn, new Mesh(new PlaneGeometry(0.9, 0.07), material2));
                            hang.position.set(x, CY + 0.78, z0 + 0.08);
                            hang.rotation.set(0, -Math.PI / 2, 1.35);
                            const scrap = add(tapeTorn, new Mesh(new PlaneGeometry(0.3, 0.07), material2));
                            scrap.position.set(x, CY + 1.12, z1 - 0.08);
                            scrap.rotation.set(0, -Math.PI / 2, -1.1);
                        }

                        // the bare bulb over the out-of-order stall, on its wire
                        return finishPanel();

                        function finishPanel()
                        {
                            const bulbOn  = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A });
                            const bulbOff = lam(0x6A6450);
                            const BX      = (LOO.x0 + STALLS.x) / 2;
                            const BZ2     = (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2;
                            cyl({ object: still, material: 0x1B1A1E, x: BX, y: 2.75, z: BZ2, radius: 0.008, height: 0.7, cast: false });
                            cyl({ object: still, material: 0x2A2A2E, x: BX, y: 2.38, z: BZ2, radius: 0.025, height: 0.05, cast: false });
                            const bulb = ball({ object: base, material: bulbOn, x: BX, y: 2.29, z: BZ2, sx: 0.055, sy: 0.07, sz: 0.055 });
                            // a pink light leaking out under the stall's back, once there's something behind it
                            const leak = add(base, new Mesh(new PlaneGeometry(0.16, CLUB_DOOR.z1 - CLUB_DOOR.z0 - 0.1), new MeshBasicMaterial({ color: 0xFF5FA8, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })));
                            leak.rotation.x = -Math.PI / 2;
                            drawPhoto();

                            function drawPhoto()
                            {
                                leak.position.set(CLUB_DOOR.x + 0.14, CY + 0.014, BZ2);
                                leak.visible = false;

                                // ---- level 3, Mama's touch: photos, red lanterns strung along the walls, checked cloths ----
                                const photo = ({ object, x, y, z, ry, width, height, kind }: { object: Object3D; x: number; y: number; z: number; ry: number; width: number; height: number; kind: number }) => sign({ object, x, y, z, width, height, ry, draw: (context, cw, ch) =>
                                {
                                    context.fillStyle = '#2A1A10';
                                    context.fillRect(0, 0, cw, ch);
                                    context.fillStyle = kind === 2 ? '#C8B48C' : '#B8B0A0';
                                    context.fillRect(cw * 0.1, ch * 0.08, cw * 0.8, ch * 0.84);
                                    context.fillStyle = 'rgba(40,30,20,.75)';

                                    drawBeginPath();

                                    function drawBeginPath()
                                    {
                                        if (kind === 2)
                                        {
                                            // the family's portrait: Mama in the middle, two of hers either side
                                            for (const [px, radius] of [[0.5, 0.17], [0.25, 0.12], [0.75, 0.12]])
                                            {
                                                context.beginPath();
                                                context.ellipse(cw * px, ch * 0.42, cw * radius * 0.6, ch * radius, 0, 0, Math.PI * 2);
                                                context.fill();
                                                context.fillRect(cw * (px - radius * 0.8), ch * 0.55, cw * radius * 1.6, ch * 0.32);
                                            }
                                        }
                                        else
                                        {
                                            // two wrestlers locked at the middle of a ring
                                            context.beginPath();
                                            context.arc(cw * 0.5, ch * 0.78, cw * 0.36, Math.PI, 0);
                                            context.fill();

                                            for (const scale5 of [-1, 1])
                                            {
                                                context.beginPath();
                                                context.ellipse(cw * (0.5 + scale5 * 0.13), ch * 0.5, cw * 0.14, ch * 0.2, scale5 * 0.4, 0, Math.PI * 2);
                                                context.fill();
                                                context.beginPath();
                                                context.arc(cw * (0.5 + scale5 * 0.2), ch * 0.27, cw * 0.06, 0, Math.PI * 2);
                                                context.fill();
                                            }
                                        }
                                    }
                                }, px: 160 });
                                photo({ object: l2, x: kitShapes.x0 - 0.05, y: WALL + 0.4, z: BZ + 0.066, ry: 0, width: 0.26, height: 0.34, kind: 0 });
                                photo({ object: l2, x: RISE.x - 0.47, y: WALL + 0.4, z: BZ + 0.066, ry: 0, width: 0.22, height: 0.3, kind: 1 });
                                photo({ object: l2, x: RESTO.x0 - 0.02, y: 0.72, z: 9.9, ry: Math.PI / 2, width: 0.6, height: 0.42, kind: 2 });

                                for (const [i, x] of [4.6, 7.6, 8.6, 9.8].entries())
                                {
                                    photo({ object: l2, x, y: 0.72, z: WING.z0 - 0.222, ry: 0, width: 0.36, height: 0.3, kind: i % 2 });
                                }

                                const strings: [Vector3, Vector3][] = [[compute(CRAFT.x0 - 0.2, CY + 1.85, WING.z0 - 0.28), compute(WING.x1 - 0.1, CY + 1.85, WING.z0 - 0.28)], [compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z0 + 0.2), compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z1 - 0.1)]];

                                for (const [vector, second] of strings)
                                {
                                    for (const vector2 of [vector, second])
                                    {
                                        cyl({ object: l2, material: matrix.woodDark, x: vector2.x, y: (vector2.y - CY + WALL) / 2, z: vector2.z, radius: 0.025, height: vector2.y - CY - WALL + 0.1, cast: false });
                                    }

                                    const pts = sag({ vector, second, drop: 0.18, count: 12 });
                                    wire({ object: l2, pts, radius: 0.008, color: 0x1B1A1E });

                                    for (let i = 1; i < BUILD_STEP_COUNT_2; i += 1.5)
                                    {
                                        const vector3 = sag({ vector, second, drop: 0.18, count: 24 })[Math.round(i * 2)];
                                        lantern({ object: l2, material: matrix.red, x: vector3.x, y: vector3.y - CY - 0.24, z: vector3.z, cord: 0.05 });
                                    }
                                }

                                for (const point2 of TABLES)
                                {
                                    const mesh4 = cyl({ object: l2, material: new MeshLambertMaterial({ map: gingham(3, 1) }), x: point2.x, y: 0.735, z: point2.z, radius: 0.47, height: 0.06 });
                                    mesh4.castShadow = false;
                                }
                            }

                            // ---- level 6, the Family's front: dark panelling, purple banners, the lacquered board and counter, the curtain ----
                            const panel = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) =>
                            {
                                const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
                                const len    = alongX ? x1 - x0 : z1 - z0;
                                plane({ object: l3, material: new MeshLambertMaterial({ map: panelling(Math.max(1, Math.round(len / 1.2)), 1) }), x: (x0 + x1) / 2, y: (WALL - 0.16) / 2 + 0.16, z: (z0 + z1) / 2, width: len, height: WALL - 0.16, ry: alongX ? 0 : Math.PI / 2 });
                            };

                            panel({ x0: RESTO.x0, x1: DOOR.x0 - 0.1, z0: BZ + 0.075, z1: BZ + 0.075 });
                            panel({ x0: DOOR.x1 + 0.1, x1: RISE.x - 0.32, z0: BZ + 0.075, z1: BZ + 0.075 });
                            panel({ x0: RESTO.x0 - 0.032, x1: RESTO.x0 - 0.032, z0: RESTO.z0, z1: RESTO.z1 });

                            // (either side of the doorway to the cookware shop)
                            return finishBack();

                            function finishBack()
                            {
                                panel({ x0: CRAFT.x0 - 0.2, x1: 5.6, z0: WING.z0 - 0.233, z1: WING.z0 - 0.233 });
                                panel({ x0: 7.0, x1: WING.x1, z0: WING.z0 - 0.233, z1: WING.z0 - 0.233 });
                                plane({ object: l3, material: new MeshLambertMaterial({ map: panelling(3, 1) }), x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.4, z: BZ + 0.058, width: BACK.x1 - BACK.x0, height: 0.8 });
                                const fishBanner = new MeshLambertMaterial({
                                    side: DoubleSide, map:  canvasTex(48, 192, (context, width, height) =>
                                    {
                                        context.fillStyle = '#5B2A86';
                                        context.fillRect(0, 0, width, height);
                                        context.fillStyle = '#D2AA4A';
                                        context.fillRect(0, 0, width, 10);
                                        context.fillRect(0, height - 8, width, 8);
                                        context.fillRect(4, 10, 2, height - 18);
                                        context.fillRect(width - 6, 10, 2, height - 18);
                                        context.beginPath();
                                        context.ellipse(width / 2, height * 0.5, width * 0.24, height * 0.13, 0, 0, Math.PI * 2);
                                        context.fill();
                                        context.beginPath();
                                        context.moveTo(width / 2, height * 0.62);
                                        context.lineTo(width * 0.3, height * 0.72);
                                        context.lineTo(width * 0.7, height * 0.72);
                                        context.fill();
                                    }).tex,
                                });

                                const banner = ({ x, z, ry, off }: { x: number; z: number; ry: number; off: [number, number] }) =>
                                {
                                    cyl({ object: l3, material: matrix.woodDark, x, y: (WALL + 2.35) / 2, z, radius: 0.025, height: 2.35 - WALL, cast: false });
                                    box({ object: l3, material: matrix.gold, x: x + off[0] / 2, y: 2.3, z: z + off[1] / 2, sx: Math.abs(off[0]) + 0.03, sy: 0.03, sz: Math.abs(off[1]) + 0.03, cast: false });
                                    const mesh5 = add(l3, new Mesh(new PlaneGeometry(0.3, 0.95), fishBanner));
                                    mesh5.position.set(x + off[0], CY + 1.8, z + off[1]);
                                    mesh5.rotation.y = ry;
                                };

                                for (const x of [5.0, 7.2, 9.4])
                                {
                                    banner({ x, z: WING.z0 - 0.3, ry: 0, off: [0, 0.16] });
                                }

                                for (const z of [8.7, 11.0])
                                {
                                    banner({ x: RESTO.x0 - 0.1, z, ry: Math.PI / 2, off: [0.16, 0] });
                                }

                                box({ object: l3, material: matrix.gold, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h - 0.06, z: kitShapes.z1 + 0.005, sx: kitShapes.x1 - kitShapes.x0, sy: 0.02, sz: 0.01, cast: false });
                                box({ object: l3, material: matrix.gold, x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.06, z: BZ + 0.06, sx: BACK.x1 - BACK.x0, sy: 0.015, sz: 0.01, cast: false });

                                // ---- the diners: your fans, in from the arena, as many as there's been chanko lately ----
                                const diners = ORDER.slice(0, 14).map((si, i): Diner =>
                                {
                                    const person = belowGround(crowdModel(crowdStyle(300_000 + i), i % 2 ? 'hooligan' : 'yakuza'));
                                    person.restyle(0xFF6B4A, person.style);
                                    const seat = SEATS[si];
                                    person.position.set(seat.x, CY + seat.top - 0.3, seat.z);
                                    person.rotation.y = seat.face;

                                    for (const left of person.legs)
                                    {
                                        left.rotation.x = -1.45;
                                    }

                                    person.visible = false;
                                    base.add(person);

                                    return { p: person, seat, eat: seat.counter ? 0 : 1e9, t: i * 0.7 };
                                });

                                // the bowls riding the belt
                                const bowls = Array.from({ length: 16 }, () =>
                                {
                                    const group = bowlModel();
                                    group.visible = false;
                                    base.add(group);

                                    return { o: group, d: -1 };
                                });
                                flatten(still);
                                const ruin = buildRuin(base);
                                // what she says, over her
                                const says = bubble(base, 2.2);
                                says.sprite.position.set(MAMA.x, CY + 2.35, MAMA.z);
                                const middle = add(base, new Group());
                                middle.position.set(3.2, CY, 12.0);

                                return { middle, says, opened: false, diners, mama: mm, bowls, looks, board, boards, counter, counters, stallB, tapeWhole, tapeTorn, bulb, bulbOn, bulbOff, leak, tables, stools, noren, norens, shopNoren, shopNorens, ruin };
                            }
                        }
                    }
                }
            }
        }
    }
}
