import { DoubleSide, MeshLambertMaterial, Vector3 } from 'three';
import { CY, type Place, places, RING, RING_HALF } from './cellar';
import { BAR, TUNNELS } from './ecs/cellarPlan';
import { Build, K, rbox, tube } from './kit';
import { bulbsAt } from './bulbString';
import type { Spot } from './models/places';
import { buildFineFloor, buildRawWalkway, buildRing } from './cellarRing';
import { cladding } from './cellarWalls/timber';
import { ARENA } from './layout';
import { FONT, G, MINCHO } from './render';
import { BANNERS, LANTERNS, PALLET_BUILD_COUNT, TIN, add, banner, board, compute, flat, glow, hash, look, onBack, sag, sawdust, seatGroups, sheet, sheets, tracks, wire } from './cellarMaterials';

export function buildStreet()
{
    const street2 = tracks.street;
    const NX      = (ARENA.x0 + ARENA.x1) / 2;
    const NZ      = ARENA.z0 - 0.1;

    // 1–2: scrap tin patched over the piles, the ARENA board, and bare bulbs on a wire (the bulbs stay)
    drawArena();

    addRing();

    buildRing();
    buildArenaSigns();

    buildRawWalkway();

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
                const group2        = look({ track: street2, from: 1, to: 99, x: NX, y: CY + 4.4, z: NZ });
                const offsetY       = CY + 4.45;
                const bulbs: Spot[] = [];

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
                            const { x, y, z } = span[factor];
                            bulbs.push({ x, y, z, turn: side === 'n' ? 0 : Math.PI / 2 });
                        }
                    }

                    wire({ object: group2, pts, radius: 0.01, color: 0x1A1614 });
                };

                run('n', [ARENA.x0 + 0.2, ...LANTERNS.n, ARENA.x1 - 0.2]);
                run('w', [ARENA.z0 + 0.2, ...LANTERNS.w, ARENA.z1 - 0.2]);
                add(group2, bulbsAt(bulbs, glow(0xFFF1C8, 0xFFC872)));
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
        // 3: the tin's down for fresh plank walls
        look({ track: street2, from: 3, to: 6, x: NX, y: CY, z: NZ }).add(cladding('planks'));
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
        buildFineFloor();
        // 6: dark panelling with thin gold trim
        look({ track: street2, from: 6, to: 99, x: NX, y: CY, z: NZ }).add(cladding('panels'));
        // 7: purple cushions
        cushions({ from: 7, to: 99, color: 0x5B2A86, piping: 0xC9A23A });
    }
}

export const POST = (() =>
{
    const { x0, x1, z0, z1 } = BAR;

    return [compute(x0 + 0.08, 0, z0 + 0.08), compute(x1 - 0.14, 0, z0 + 0.08), compute(x1 - 0.14, 0, z1 - 0.12), compute(x0 + 0.08, 0, z1 - 0.12)];
})();
export const POLE                      = 2.7;
export const SIDES: [number, number][] = [[3, 0], [0, 1], [1, 2]];
