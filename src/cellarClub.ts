import { CatmullRomCurve3, ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { ARCH_HALF, ARCHES, BAR_STOOLS, BOOTH_SEAT, BOOTH_TABLE, DANCE, LOUNGE, WALL_BOOTHS, BARRELS, BANDSTAND, BOOTHS, CLUB_DOOR, DEN_BAR, DEN_TABLES, DESKS } from './ecs/cellarPlan';
import { DEN } from './layout';
import { FACE } from './icons/bosses';
import { canvasTex, FONT, G, mesh, rr } from './render';
import type { XZ } from './util';
import { CELLAR_STEP_COUNT, CELLAR_STEP_COUNT_4, CY, IOU_BOARD_STEP_COUNT, VELVET_STEP_COUNT, WOOD_DARK, add, box, glow, later, parts } from './cellarFloor';
import { DEN_TALL, line } from './cellarWalls';
import { DEN_STOOLS, buildDanceFloor } from './clubDanceFloor';
import { buildClubBooths } from './clubBooths';

later(() =>
{

    const TEAL  = glow(0xA8F7F0, 0x2FC9C0);
    const PINK  = glow(0xFFA8D0, 0xFF2E86);
    const AMBER = glow(0xFFE2A8, 0xFFA43A);
    const GREEN = glow(0xA8FFBA, 0x2EE070);

    const BOOTH_LAMP = glow(0xFFD8B0, 0xE08A3A);

    const velvet = canvasTex(128, 192, (context, width2, height) =>
    {
        const spring = height * (1 - 1.5 / 2.55);
        context.beginPath();
        context.moveTo(0, height);
        context.lineTo(0, spring);
        context.quadraticCurveTo(0, spring * 0.25, width2 / 2, 0);
        context.quadraticCurveTo(width2, spring * 0.25, width2, spring);
        context.lineTo(width2, height);
        context.closePath();
        context.clip();
        const canvasGradient = context.createLinearGradient(0, 0, width2, 0);

        for (let i = 0; i <= VELVET_STEP_COUNT; i++)
        {
            canvasGradient.addColorStop(i / 8, i % 2 ? '#5A0F1C' : '#8E1E2E');
        }

        context.fillStyle = canvasGradient;
        context.fillRect(0, 0, width2, height);
        const top = context.createLinearGradient(0, 0, 0, height);
        top.addColorStop(0, 'rgba(10,0,4,.55)');
        top.addColorStop(0.4, 'rgba(10,0,4,0)');
        top.addColorStop(1, 'rgba(10,0,4,.35)');
        context.fillStyle = top;
        context.fillRect(0, 0, width2, height);
    });

    const tonight = canvasTex(184, 264, (context, width2, height) =>
    {
        drawFillStyle();

        context.fillText('VELVET', width2 / 2, 96);
        context.fillStyle = '#F2E2B0';
        context.font = `800 16px ${FONT}`;
        context.fillText('& THE', width2 / 2, 134);
        context.font = `800 28px ${FONT}`;
        context.fillText('LOW TIDE', width2 / 2, 166);
        context.fillStyle = '#C9A23A';
        context.font = `800 14px ${FONT}`;
        context.fillText('NO COVER · NO QUESTIONS', width2 / 2, 226);

        function drawFillStyle()
        {
            context.fillStyle = '#1A1218';
            context.fillRect(0, 0, width2, height);
            context.strokeStyle = '#C9A23A';
            context.lineWidth = 4;
            context.strokeRect(8, 8, width2 - 16, height - 16);
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillStyle = '#F2E2B0';
            context.font = `800 18px ${FONT}`;
            context.fillText('TONIGHT', width2 / 2, 38);
            context.fillStyle = '#FF7AB8';
            context.font = `800 34px ${FONT}`;
        }
    });

    const drumHead = canvasTex(128, 128, (context, width2) =>
    {
        context.fillStyle = '#F2EEE2';
        context.beginPath();
        context.arc(width2 / 2, width2 / 2, width2 / 2, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#8E1E2E';
        context.lineWidth = 5;
        context.beginPath();
        context.arc(width2 / 2, width2 / 2, width2 / 2 - 9, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = '#8E1E2E';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 15px ${FONT}`;
        context.fillText('THE', width2 / 2, width2 / 2 - 22);
        context.font = `800 26px ${FONT}`;
        context.fillText('LOW', width2 / 2, width2 / 2 + 2);
        context.fillText('TIDE', width2 / 2, width2 / 2 + 28);
    });

    const vipSign = canvasTex(160, 64, (context, width2, height) =>
    {
        context.fillStyle = 'rgba(20,10,16,.85)';
        rr({ context, x: 4, y: 4, width: width2 - 8, height: height - 8, radius: 10 });
        context.fill();
        context.font = `800 40px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.shadowColor = '#FF2E86';
        context.shadowBlur = 14;
        context.fillStyle = '#FFB0D6';
        context.fillText('VIP', width2 / 2, height / 2 + 2);
        context.fillText('VIP', width2 / 2, height / 2 + 2);
    });

    const GOLD_FOIL = glow(0xE8C46A, 0x5A4010);

    const theCard = canvasTex(192, 128, (context, width2, height) =>
    {
        context.fillStyle = '#5A3A22';
        context.fillRect(0, 0, width2, height);
        context.fillStyle = '#1F2A24';
        context.fillRect(7, 7, width2 - 14, height - 14);
        context.fillStyle = '#E8E4D8';
        context.font = `800 17px ${FONT}`;
        context.textAlign = 'center';
        context.fillText('THE CARD', width2 / 2, 26);
        context.font = `600 14px ${FONT}`;
        [`${FACE.octopus} 2-1`, `${FACE.crab} 3-1`, `${FACE.catfish} 4-1`, `${FACE.shark} 6-1`, `${FACE.puffer} 10-1`].forEach((text2, i) =>
        {
            context.textAlign = 'left';
            context.fillText(text2, 22 + (i % 2) * 82, 50 + Math.floor(i / 2) * 24);
        });
        context.strokeStyle = 'rgba(232,228,216,.5)';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(20, 33);
        context.lineTo(width2 - 20, 33);
        context.stroke();
    });

    const iouBoard = canvasTex(192, 112, (context, width2, height) =>
    {
        context.fillStyle = '#6A4A2A';
        context.fillRect(0, 0, width2, height);
        context.fillStyle = '#B88A55';
        context.fillRect(6, 6, width2 - 12, height - 12);

        const hash = (i: number) =>
        {
            const x = Math.sin(i * 45.7) * 43758.5453;

            return x - Math.floor(x);
        };

        drawHash();

        function drawHash()
        {
            for (let i = 0; i < IOU_BOARD_STEP_COUNT; i++)
            {
                const x = 14 + hash(i) * (width2 - 54);
                const y = 12 + hash(i + 20) * (height - 44);
                context.save();
                context.translate(x + 18, y + 13);
                context.rotate((hash(i + 40) - 0.5) * 0.5);
                context.fillStyle = i % 3 ? '#F4F1EA' : '#E8DDB8';
                context.fillRect(-18, -13, 36, 26);
                context.fillStyle = '#4A3A30';
                context.font = `700 9px ${FONT}`;
                context.textAlign = 'center';
                context.fillText('IOU', 0, -2);
                context.fillStyle = '#9B2F2A';
                context.font = `700 8px ${FONT}`;
                context.fillText(`🐡${(1 + Math.floor(hash(i + 60) * 9)) * 10}`, 0, 9);
                context.fillStyle = '#C0392B';
                context.beginPath();
                context.arc(0, -10, 2.4, 0, Math.PI * 2);
                context.fill();
                context.restore();
            }
        }
    });

    const ladySign = canvasTex(128, 80, (context, width2, height) =>
    {
        context.fillStyle = '#C9A877';
        context.fillRect(0, 0, width2, height);
        context.fillStyle = '#2A1E18';
        context.font = `800 18px ${FONT}`;
        context.textAlign = 'center';
        context.fillText('FIND', width2 / 2, 28);
        context.fillText('THE LADY', width2 / 2, 52);
        context.fillStyle = '#B23A2E';
        context.font = '16px serif';
        context.fillText('♥', width2 / 2, 72);
    });

    const screenPanels = ['♠', '♥', '♣'].map(suit => canvasTex(64, 192, (context, width2, height) =>
    {
        context.fillStyle = '#5A0F1C';
        context.fillRect(0, 0, width2, height);
        context.strokeStyle = '#C9A23A';
        context.lineWidth = 3;
        context.strokeRect(5, 5, width2 - 10, height - 10);
        context.lineWidth = 1.5;
        context.strokeRect(10, 10, width2 - 20, height - 20);
        context.fillStyle = '#E2BC5C';
        context.font = '40px serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(suit, width2 / 2, height * 0.42);
        context.font = '14px serif';
        context.fillText(suit, width2 / 2, height * 0.16);
        context.fillText(suit, width2 / 2, height * 0.72);
    }).tex);
    furnishClub();

    function furnishClub()
    {
        const point    = parts.den;
        const BRASS    = 0xC9A23A;
        const LEATHER  = 0x6B1E22;
        const IRONS    = 0x262E33;
        const PIPE     = 0x3A454C;
        const MAHOGANY = 0x5A2618;
        const face     = line(DEN, 'n', 0.3) + 0.07;
        // a brass plate by the way in from the restroom: members only
        const stool = makeStool2();

        buildTommyBooth();

        // round iron tables, each on a pedestal with an iron rim round its dark top
        const ironTable = (at: XZ, radius2 = 0.38, height = 0.76) =>
        {
            add(point, mesh({ geo: new CylinderGeometry(0.24, 0.28, 0.04, 14), material: IRONS, x: at.x, y: CY + 0.02, z: at.z, cast: false }));
            add(point, mesh({ geo: G.cyl, material: IRONS, x: at.x, y: CY + height / 2, z: at.z })).scale.set(0.045, height, 0.045);
            add(point, mesh({ geo: new CylinderGeometry(radius2, radius2, 0.04, 20), material: 0x1E2226, x: at.x, y: CY + height, z: at.z }));
            const rim = add(point, mesh({ geo: new TorusGeometry(radius2, 0.018, 5, 24), material: IRONS, x: at.x, y: CY + height + 0.01, z: at.z }));
            rim.rotation.x = Math.PI / 2;
        };

        const distance3 = DEN_TABLES;

        buildDanceFloor({ ironTable, point, BRASS });

        addDanceRim();

        // a poster on an easel inside the doors: who's on tonight
        addClubPoster();

        function makeStool2()
        {
            box({ parent: point, color: BRASS, x: DEN.x1 - 0.12, y: CY + 1.55, z: CLUB_DOOR.z0 - 0.45, sx: 0.02, sy: 0.14, sz: 0.32, cast: false });
            // ---- the club's back wall: the columns and the three arches, each with its curtain ----
            const cols = [ARCHES[0] - ARCH_HALF, ...ARCHES.map(x => x + ARCH_HALF)];

            addArchSide();

            const end2 = DEN_BAR;
            const bw   = end2.x1 - end2.x0;
            const bx   = (end2.x0 + end2.x1) / 2;
            const bz   = end2.front - end2.d / 2;
            box({ parent: point, color: 0x221816, x: bx, y: CY + (end2.h - 0.06) / 2, z: bz, sx: bw, sy: end2.h - 0.06, sz: end2.d });
            box({ parent: point, color: 0x2C2522, x: bx, y: CY + end2.h - 0.03, z: bz + 0.03, sx: bw + 0.1, sy: 0.06, sz: end2.d + 0.12 });
            box({ parent: point, color: BRASS, x: bx, y: CY + end2.h - 0.03, z: end2.front + 0.095, sx: bw + 0.1, sy: 0.03, sz: 0.02, cast: false });
            box({ parent: point, color: BRASS, x: bx, y: CY + 0.15, z: end2.front + 0.16, sx: bw - 0.1, sy: 0.03, sz: 0.03, cast: false });
            const tubes = Math.round(bw / 0.42);

            const stool = makeStool();

            buildClubBooths({ LEATHER, IRONS, MAHOGANY, point, BRASS, vipSign, theCard, GOLD_FOIL, PINK, drumHead, AMBER, iouBoard, face });

            return stool;

            function addArchSide()
            {
                for (const x of cols)
                {
                    box({ parent: point, color: IRONS, x, y: CY + DEN_TALL / 2, z: face + 0.05, sx: 0.18, sy: DEN_TALL, sz: 0.1 });
                    box({ parent: point, color: IRONS, x, y: CY + 0.15, z: face + 0.08, sx: 0.26, sy: 0.3, sz: 0.16 });
                    const ring = add(point, mesh({ geo: new TorusGeometry(0.15, 0.028, 6, 18), material: IRONS, x, y: CY + 2.3, z: face + 0.11 }));
                    ring.castShadow = false;
                    add(point, mesh({ geo: new CylinderGeometry(0.12, 0.12, 0.03, 16), material: TEAL, x, y: CY + 2.3, z: face + 0.11 })).rotation.x = Math.PI / 2;
                    box({ parent: point, color: TEAL, x, y: CY + 1.65, z: face + 0.115, sx: 0.035, sy: 0.9, sz: 0.035, cast: false });
                }

                const archSide = ({ x, scale: scale2, width: width2, y0, y1, radius }: { x: number; scale: number; width: number; y0: number; y1: number; radius: number }) =>
                {
                    const end = Math.PI / 3;
                    const pts = Array.from({ length: 8 }, (_, i) =>
                    {
                        const angle = end * i / 7;

                        return new Vector3(x + scale2 * (width2 - 2 * width2 * (1 - Math.cos(angle))), CY + y0 + (y1 - y0) * Math.sin(angle) / Math.sin(end), face + 0.12);
                    });
                    add(point, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), 16, radius, 6), material: IRONS }));
                };

                const curtain = new MeshLambertMaterial({ map: velvet.tex, alphaTest: 0.5 });

                for (const x of ARCHES)
                {
                    for (const scale2 of [-1, 1])
                    {
                        archSide({ x, scale: scale2, width: ARCH_HALF - 0.09, y0: 1.5, y1: 2.6, radius: 0.04 });
                        archSide({ x, scale: scale2, width: ARCH_HALF - 0.25, y0: 1.5, y1: 2.38, radius: 0.018 });
                    }

                    const rose = add(point, mesh({ geo: new TorusGeometry(0.07, 0.014, 5, 14), material: IRONS, x, y: CY + 2.24, z: face + 0.12 }));
                    rose.castShadow = false;
                    add(point, new Mesh(new PlaneGeometry(2 * (ARCH_HALF - 0.09), 2.55), curtain)).position.set(x, CY + 1.275, face + 0.02);
                }
            }

            function makeStool()
            {
                for (let i = 0; i < tubes; i++)
                {
                    box({ parent: point, color: i % 3 === 1 ? PINK : AMBER, x: end2.x0 + (i + 0.5) * bw / tubes, y: CY + end2.h / 2, z: end2.front + 0.015, sx: 0.035, sy: end2.h - 0.3, sz: 0.035, cast: false });
                }

                // a duckboard behind it for the barman to stand on (regulars.ts), so he's seen over his counter
                box({ parent: point, color: 0x1E1614, x: bx, y: CY + 0.11, z: (face + end2.front - end2.d) / 2 + 0.1, sx: bw - 0.1, sy: 0.22, sz: end2.front - end2.d - face - 0.25 });

                box({ parent: point, color: 0x1E1614, x: bx, y: CY + 0.45, z: face + 0.14, sx: bw, sy: 0.9, sz: 0.28 });
                // (a back-bar mirror behind the bottles, in a gilt frame, and the shelves lit from under, so the bottles glow)
                box({ parent: point, color: new MeshLambertMaterial({ color: 0x5A6A78, emissive: 0x1A2430 }), x: bx, y: CY + 1.55, z: face + 0.012, sx: bw - 0.5, sy: 0.95, sz: 0.01, cast: false });

                addBottles();

                const drop = end2.x1 - 0.2;
                add(point, mesh({ geo: G.cyl, material: PIPE, x: drop, y: CY + (end2.h + 2.68) / 2, z: face + 0.1 })).scale.set(0.05, 2.68 - end2.h, 0.05);
                add(point, mesh({ geo: new CylinderGeometry(0.07, 0.07, 0.03, 14), material: 0xE8E0CC, x: drop, y: CY + 1.9, z: face + 0.16, cast: false })).rotation.x = Math.PI / 2;

                // the bar's stools, and a lamp hung over its west end
                const stool = (x: number, z: number, height = 0.72) =>
                {
                    add(point, mesh({ geo: new CylinderGeometry(0.18, 0.18, 0.03, 14), material: IRONS, x, y: CY + 0.04, z, cast: false }));
                    add(point, mesh({ geo: G.cyl, material: IRONS, x, y: CY + height / 2, z })).scale.set(0.03, height, 0.03);
                    add(point, mesh({ geo: new CylinderGeometry(0.17, 0.15, 0.07, 14), material: LEATHER, x, y: CY + height + 0.035, z }));
                    DEN_STOOLS.push({ x, z });
                };

                for (const point2 of BAR_STOOLS)
                {
                    stool(point2.x, point2.z, 0.78);
                }

                // (lamps hung low along it)
                for (let x = end2.x0 + 0.6; x < end2.x1 - 0.3; x += 1.35)
                {
                    add(point, mesh({ geo: G.rope, material: 0x1B1A1E, x, y: CY + 2.55, z: end2.front - 0.25 })).scale.y = 0.6;
                    add(point, mesh({ geo: new CylinderGeometry(0.06, 0.2, 0.16, 14, 1, true), material: IRONS, x, y: CY + 2.2, z: end2.front - 0.25 }));
                    add(point, mesh({ geo: G.sphere, material: AMBER, x, y: CY + 2.13, z: end2.front - 0.25 })).scale.setScalar(0.06);
                }

                addSphere();

                return stool;

                function addBottles()
                {
                    for (const y of [1.06, 2.04])
                    {
                        box({ parent: point, color: BRASS, x: bx, y: CY + y, z: face + 0.02, sx: bw - 0.4, sy: 0.035, sz: 0.02, cast: false });
                    }

                    for (const x of [end2.x0 + 0.2, end2.x1 - 0.2])
                    {
                        box({ parent: point, color: BRASS, x, y: CY + 1.55, z: face + 0.02, sx: 0.035, sy: 1.0, sz: 0.02, cast: false });
                    }

                    const SHELF_GLOW = glow(0xFFD9A0, 0xE08A2A);
                    const BOTTLES    = [0x7A3B1E, 0x2E6A4A, 0xC9A23A, 0x8E2B26, 0x6FA8B8, 0x3E2418, 0xD9C27A];
                    const per        = Math.round((bw - 0.3) / 0.19);

                    for (const [j, y] of [1.2, 1.62].entries())
                    {
                        box({ parent: point, color: 0x2C2522, x: bx, y: CY + y, z: face + 0.12, sx: bw, sy: 0.04, sz: 0.24 });
                        box({ parent: point, color: SHELF_GLOW, x: bx, y: CY + y - 0.025, z: face + 0.235, sx: bw - 0.1, sy: 0.012, sz: 0.012, cast: false });

                        for (let i = 0; i < per; i++)
                        {
                            const x = end2.x0 + 0.15 + (i + (j % 2) * 0.5) * (bw - 0.3) / per;
                            add(point, mesh({ geo: G.cyl, material: BOTTLES[(i * 3 + j) % BOTTLES.length], x, y: CY + y + 0.13, z: face + 0.12, cast: false })).scale.set(0.035, 0.22, 0.035);
                            add(point, mesh({ geo: G.cyl, material: BOTTLES[(i * 3 + j) % BOTTLES.length], x, y: CY + y + 0.28, z: face + 0.12, cast: false })).scale.set(0.012, 0.08, 0.012);
                        }
                    }

                    for (let i = 0; i < CELLAR_STEP_COUNT; i++)
                    {
                        box({ parent: point, color: GREEN, x: end2.x0 + 0.5 + i * (bw - 1) / 3, y: CY + 1.42, z: face + 0.02, sx: 0.03, sy: 0.5, sz: 0.03, cast: false }).rotation.z = i % 2 ? 0.45 : -0.45;
                    }

                    for (const [y, radius] of [[2.68, 0.05], [2.8, 0.035]] as const)
                    {
                        const pipe = add(point, mesh({ geo: G.cyl, material: PIPE, x: bx, y: CY + y, z: face + 0.1 }));
                        pipe.scale.set(radius, bw + 0.3, radius);
                        pipe.rotation.z = Math.PI / 2;
                    }
                }

                function addSphere()
                {
                    for (const second of WALL_BOOTHS)
                    {
                        const group = add(point, new Group());
                        group.position.set(second.x, CY, second.z);
                        group.rotation.y = second.into;
                        box({ parent: group, color: MAHOGANY, x: 0, y: 0.72, z: BOOTH_TABLE, sx: 0.55, sy: 0.05, sz: 0.95 });
                        box({ parent: group, color: IRONS, x: 0, y: 0.36, z: BOOTH_TABLE + 0.1, sx: 0.08, sy: 0.72, sz: 0.08 });
                        box({ parent: group, color: IRONS, x: 0, y: 0.02, z: BOOTH_TABLE + 0.1, sx: 0.4, sy: 0.04, sz: 0.3, cast: false });

                        for (const sd of [-1, 1])
                        {
                            const x = sd * BOOTH_SEAT;
                            box({ parent: group, color: WOOD_DARK, x, y: 0.2, z: 0.5, sx: 0.48, sy: 0.4, sz: 0.98 });
                            box({ parent: group, color: LEATHER, x, y: 0.45, z: 0.5, sx: 0.46, sy: 0.12, sz: 0.96 });
                            box({ parent: group, color: LEATHER, x: x + sd * 0.25, y: 0.85, z: 0.5, sx: 0.14, sy: 0.9, sz: 1.0 });

                            for (let index2 = 0.15; index2 < CELLAR_STEP_COUNT_4; index2 += 0.27)
                            {
                                add(group, mesh({ geo: G.sphere, material: 0x4A1216, x: x + sd * 0.18, y: 1.1, z: index2 })).scale.setScalar(0.022);
                            }
                        }

                        add(group, mesh({ geo: new CylinderGeometry(0.045, 0.06, 0.02, 10), material: BRASS, x: 0, y: 0.755, z: BOOTH_TABLE + 0.2, cast: false }));
                        add(group, mesh({ geo: G.cyl, material: BRASS, x: 0, y: 0.83, z: BOOTH_TABLE + 0.2, cast: false })).scale.set(0.008, 0.15, 0.008);
                        add(group, mesh({ geo: new CylinderGeometry(0.045, 0.085, 0.1, 12, 1, true), material: BOOTH_LAMP, x: 0, y: 0.93, z: BOOTH_TABLE + 0.2, cast: false }));
                        add(group, mesh({ geo: G.sphere, material: BOOTH_LAMP, x: 0, y: 1.22, z: 0.06, cast: false })).scale.set(0.06, 0.08, 0.04);
                        box({ parent: group, color: BRASS, x: 0, y: 1.22, z: 0.03, sx: 0.12, sy: 0.03, sz: 0.04, cast: false });
                    }
                }
            }
        }

        function buildTommyBooth()
        {
            const tommy2 = DESKS.tommy;
            const TB     = BOOTHS.tommy;
            const right  = tommy2.w / 2;
            const back   = -tommy2.d / 2;
            const him    = -Math.hypot(TB.x - tommy2.x, TB.z - tommy2.z);
            const group3 = add(point, new Group());
            group3.position.set(tommy2.x, 0, tommy2.z);
            group3.rotation.y = TB.face;
            const half = ({ radius: radius2, height, open = false }: { radius: number; height: number; open?: boolean }) => new CylinderGeometry(radius2, radius2, height, 24, 1, open, -Math.PI / 2, Math.PI);
            add(group3, mesh({ geo: new CylinderGeometry(1.08, 1.08, 0.02, 32), material: 0x1E3A2C, x: 0, y: CY + 0.014, z: -0.2, cast: false }));
            add(group3, mesh({ geo: new CylinderGeometry(1.15, 1.15, 0.018, 32), material: 0xB8862E, x: 0, y: CY + 0.012, z: -0.2, cast: false }));
            addTommy2();

            const lx = -0.95;
            const lz = him - 0.1;
            addArm();

            function addTommy2()
            {
                add(group3, mesh({ geo: half({ radius: right, height: 0.05 }), material: MAHOGANY, x: 0, y: CY + tommy2.h - 0.025, z: back }));
                add(group3, mesh({ geo: half({ radius: right - 0.03, height: 0.1, open: true }), material: MAHOGANY, x: 0, y: CY + tommy2.h - 0.1, z: back }));
                box({ parent: group3, color: MAHOGANY, x: 0, y: CY + tommy2.h - 0.07, z: back + 0.012, sx: tommy2.w - 0.02, sy: 0.1, sz: 0.025 });
                add(group3, mesh({ geo: half({ radius: right - 0.06, height: 0.012 }), material: 0x1F6A3A, x: 0, y: CY + tommy2.h + 0.003, z: back, cast: false }));
                const rail = add(group3, mesh({ geo: new TorusGeometry(right - 0.035, 0.035, 6, 24, Math.PI), material: LEATHER, x: 0, y: CY + tommy2.h + 0.012, z: back }));
                rail.rotation.x = Math.PI / 2;

                for (const [dx, dz] of [[-right + 0.14, 0.1], [right - 0.14, 0.1], [0, right - 0.14]])
                {
                    add(group3, mesh({ geo: G.cyl, material: MAHOGANY, x: dx, y: CY + (tommy2.h - 0.1) / 2, z: back + dz })).scale.set(0.03, tommy2.h - 0.1, 0.03);
                }

                box({ parent: group3, color: 0x2A1E18, x: 0.36, y: CY + tommy2.h + 0.018, z: back + 0.13, sx: 0.26, sy: 0.03, sz: 0.1, cast: false });
                [0xB23A2E, 0x2E5AA8, 0xEDE6D2, 0x1B1A1E].forEach((color2, i) =>
                {
                    const factor2 = 3 - (i % 2);
                    add(group3, mesh({ geo: new CylinderGeometry(0.026, 0.026, 0.012 * factor2, 12), material: color2, x: 0.27 + i * 0.06, y: CY + tommy2.h + 0.033 + 0.006 * factor2, z: back + 0.13, cast: false }));
                });
                box({ parent: group3, color: 0x8E2B26, x: -0.38, y: CY + tommy2.h + 0.022, z: back + 0.15, sx: 0.09, sy: 0.03, sz: 0.13, cast: false }).rotation.y = 0.3;
                // (his chair: a round seat on four legs, a hoop for its back)
                add(group3, mesh({ geo: new CylinderGeometry(0.2, 0.19, 0.04, 16), material: MAHOGANY, x: 0, y: CY + 0.47, z: him }));

                for (const angle5 of [0.8, 2.35, 3.95, 5.5])
                {
                    add(group3, mesh({ geo: G.cyl, material: MAHOGANY, x: Math.sin(angle5) * 0.14, y: CY + 0.23, z: him + Math.cos(angle5) * 0.14, cast: false })).scale.set(0.018, 0.46, 0.018);
                }

                for (const scale6 of [-1, 1])
                {
                    add(group3, mesh({ geo: G.cyl, material: MAHOGANY, x: scale6 * 0.16, y: CY + 0.66, z: him - 0.17, cast: false })).scale.set(0.016, 0.38, 0.016);
                }

                add(group3, mesh({ geo: new TorusGeometry(0.16, 0.018, 6, 16, Math.PI), material: MAHOGANY, x: 0, y: CY + 0.85, z: him - 0.17 }));
                // (the screen: three panels hinged together, the outer two folded forward round him)
                const screen = add(group3, new Group());
                screen.position.set(0, CY, him - 0.62);
                screenPanels.forEach((tex, i) =>
                {
                    const scale7 = i - 1;
                    const hinge  = add(screen, new Group());
                    const PW     = 0.55;
                    hinge.position.x = scale7 * PW / 2;
                    hinge.rotation.y = -scale7 * 0.5;
                    const x = scale7 * PW / 2;
                    box({ parent: hinge, color: MAHOGANY, x, y: 0.9, z: 0, sx: PW, sy: 1.7, sz: 0.04 });
                    const face = add(hinge, new Mesh(new PlaneGeometry(PW - 0.06, 1.62), new MeshLambertMaterial({ map: tex })));
                    face.position.set(x, 0.9, 0.022);

                    for (const fx of [-0.2, 0.2])
                    {
                        box({ parent: hinge, color: MAHOGANY, x: x + fx, y: 0.03, z: 0, sx: 0.06, sy: 0.06, sz: 0.1, cast: false });
                    }
                });
            }

            function addArm()
            {
                add(group3, mesh({ geo: new CylinderGeometry(0.15, 0.17, 0.04, 14), material: BRASS, x: lx, y: CY + 0.02, z: lz, cast: false }));
                add(group3, mesh({ geo: G.cyl, material: BRASS, x: lx, y: CY + 0.8, z: lz })).scale.set(0.016, 1.6, 0.016);
                const arm = add(group3, mesh({ geo: G.cyl, material: BRASS, x: lx + 0.14, y: CY + 1.62, z: lz + 0.05, cast: false }));
                arm.scale.set(0.012, 0.32, 0.012);
                arm.rotation.set(0.3, 0, -1.1);
                add(group3, mesh({ geo: new ConeGeometry(0.2, 0.16, 16, 1, true), material: glow(0x2F7A4A, 0x14402A), x: lx + 0.29, y: CY + 1.62, z: lz + 0.1 }));
                add(group3, mesh({ geo: G.sphere, material: AMBER, x: lx + 0.29, y: CY + 1.56, z: lz + 0.1, cast: false })).scale.setScalar(0.05);
                // (the easel, on the far side from the door: two legs splayed in front, one behind, his card on its ledge)
                const easel = add(group3, new Group());
                easel.position.set(-right - 0.4, CY, 0.15);
                easel.rotation.y = 0.5;

                addDen();

                function addDen()
                {
                    for (const scale7 of [-1, 1])
                    {
                        const leg = add(easel, mesh({ geo: G.cyl, material: MAHOGANY, x: scale7 * 0.17, y: 0.42, z: 0.04, cast: false }));
                        leg.scale.set(0.014, 0.86, 0.014);
                        leg.rotation.set(-0.12, 0, -scale7 * 0.12);
                    }

                    const hind = add(easel, mesh({ geo: G.cyl, material: MAHOGANY, x: 0, y: 0.38, z: -0.12, cast: false }));
                    hind.scale.set(0.014, 0.8, 0.014);
                    hind.rotation.x = 0.35;
                    box({ parent: easel, color: MAHOGANY, x: 0, y: 0.47, z: 0.07, sx: 0.46, sy: 0.025, sz: 0.05, cast: false });
                    const card = add(easel, new Mesh(new PlaneGeometry(0.42, 0.26), new MeshLambertMaterial({ map: ladySign.tex })));
                    card.position.set(0, 0.62, 0.05);
                    card.rotation.x = -0.12;

                    const rugX0 = BANDSTAND.x0 - 0.8;
                    const rugX1 = DEN.x1 - 0.5;
                    const rugZ0 = BANDSTAND.z1 + 0.3;
                    const rugZ1 = LOUNGE.z - 0.25;
                    box({ parent: point, color: 0x1E3A2E, x: (DEN.x0 + DEN.x1) / 2, y: CY + 0.012, z: (LOUNGE.z + DEN.z1) / 2, sx: DEN.x1 - DEN.x0 - 0.3, sy: 0.02, sz: DEN.z1 - LOUNGE.z - 0.2, cast: false });
                    box({ parent: point, color: 0xB8862E, x: (DEN.x0 + DEN.x1) / 2, y: CY + 0.01, z: (LOUNGE.z + DEN.z1) / 2, sx: DEN.x1 - DEN.x0 - 0.15, sy: 0.02, sz: DEN.z1 - LOUNGE.z - 0.05, cast: false });
                    box({ parent: point, color: 0x6A1A1E, x: (rugX0 + rugX1) / 2, y: CY + 0.012, z: (rugZ0 + rugZ1) / 2, sx: rugX1 - rugX0, sy: 0.02, sz: rugZ1 - rugZ0, cast: false });
                    box({ parent: point, color: 0xB8862E, x: (rugX0 + rugX1) / 2, y: CY + 0.01, z: (rugZ0 + rugZ1) / 2, sx: rugX1 - rugX0 + 0.15, sy: 0.02, sz: rugZ1 - rugZ0 + 0.15, cast: false });
                }
            }
        }

        function addDanceRim()
        {
            const danceRim = add(point, mesh({ geo: new TorusGeometry(DANCE.r, 0.022, 5, 40, Math.PI), material: BRASS, x: DANCE.x, y: CY + 0.034, z: DANCE.z, cast: false }));
            danceRim.rotation.x = Math.PI / 2;

            const ends      = [LOUNGE.x0, ...LOUNGE.gaps.flat()];
            const RAIL_LAMP = glow(0xFFE2B0, 0xE0A040);

            for (let index7 = 0; index7 + 1 < ends.length; index7 += 2)
            {
                const first2  = ends[index7];
                const second2 = ends[index7 + 1];
                const count3  = Math.max(1, Math.round((second2 - first2) / 0.55));

                for (let i = 0; i <= count3; i++)
                {
                    const x = first2 + (second2 - first2) * i / count3;
                    add(point, mesh({ geo: G.cyl, material: BRASS, x, y: CY + 0.45, z: LOUNGE.z })).scale.set(0.022, 0.9, 0.022);

                    if (i === 0 || i === count3)
                    {
                        add(point, mesh({ geo: G.sphere, material: RAIL_LAMP, x, y: CY + 0.98, z: LOUNGE.z, cast: false })).scale.setScalar(0.06);
                    }
                }

                for (const [y, radius2] of [[0.9, 0.028], [0.5, 0.016]])
                {
                    const bar = add(point, mesh({ geo: G.cyl, material: BRASS, x: (first2 + second2) / 2, y: CY + y, z: LOUNGE.z }));
                    bar.scale.set(radius2, second2 - first2, radius2);
                    bar.rotation.z = Math.PI / 2;
                }

                box({ parent: point, color: 0x2A1A14, x: (first2 + second2) / 2, y: CY + 0.03, z: LOUNGE.z, sx: second2 - first2, sy: 0.06, sz: 0.12, cast: false });
            }
        }

        function addClubPoster()
        {
            const poster = add(point, new Group());
            poster.position.set(DEN.x1 - 0.45, CY, CLUB_DOOR.z0 - 0.55);
            poster.rotation.y = -Math.PI / 2 - 0.35;

            for (const sx of [-1, 1])
            {
                const leg = add(poster, mesh({ geo: G.cyl, material: WOOD_DARK, x: sx * 0.2, y: 0.7, z: -0.05 }));
                leg.scale.set(0.015, 1.45, 0.015);
                leg.rotation.z = -sx * 0.08;
            }

            const prop = add(poster, mesh({ geo: G.cyl, material: WOOD_DARK, x: 0, y: 0.62, z: -0.3 }));
            addBill();

            function addBill()
            {
                prop.scale.set(0.015, 1.3, 0.015);
                prop.rotation.x = -0.25;
                box({ parent: poster, color: BRASS, x: 0, y: 1.0, z: 0.0, sx: 0.5, sy: 0.7, sz: 0.02 });
                const bill = add(poster, new Mesh(new PlaneGeometry(0.46, 0.66), new MeshLambertMaterial({ map: tonight.tex })));
                bill.position.set(0, 1.0, 0.012);
                // the round table just inside the lounge's rail, a stool either side
                ironTable(distance3.rail);
                stool(distance3.rail.x - 0.62, distance3.rail.z);
                stool(distance3.rail.x + 0.62, distance3.rail.z);

                // barrels in the corner, standing in a pair, iron hoops round them
                for (const dz of [-0.36, 0.36])
                {
                    const z = BARRELS.z + dz;
                    add(point, mesh({ geo: new CylinderGeometry(0.27, 0.27, 0.85, 14), material: 0x5A3A26, x: BARRELS.x, y: CY + 0.425, z }));

                    for (const y of [0.12, 0.42, 0.72])
                    {
                        add(point, mesh({ geo: new CylinderGeometry(0.285, 0.285, 0.035, 14), material: IRONS, x: BARRELS.x, y: CY + y, z, cast: false }));
                    }
                }
            }
        }

    }

});
