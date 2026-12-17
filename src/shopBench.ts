import { Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { BENCH } from './ecs/cellarPlan';
import { Build, K, rbox } from './kit';
import { CRAFT } from './layout';
import { canvasTex, FONT, G, mesh } from './render';
import { CELLAR_BUILD2_COUNT, CELLAR_BUILD2_COUNT_2, CELLAR_BUILD2_COUNT_3, CY, IRON, STEEL_DARK, WOOD, WOOD_DARK, add, cellar } from './cellarFloor';
import { BAMBOO, BAMBOO_DARK, HINOKI } from './cellarHearth';
import { COPPER, HEMP, POT_STEEL, SHOP_GLASS } from './cellarMachines';

export function buildShopBench({ offsetX, winner, build, offsetY, distance2, TOP, build2, lantern }: { offsetX: number; winner: number; build: Build; offsetY: number; distance2: number; TOP: number; build2: Build; lantern: ({ parent, x, y, z, red }: { parent: Object3D; x: number; y: number; z: number; red: boolean; }) => void })
{
    const offsetZ = BENCH.z;
    const FRONT   = offsetX + winner / 2;
    build.add({ geo: G.box, color: 0x2A1810, x: offsetX, y: offsetY + 0.04, z: offsetZ, rot: null, scale: [winner - 0.08, 0.08, distance2 - 0.08] });
    build.add({ geo: rbox({ width: winner, height: TOP - 0.13, depth: distance2, radius: 0.02 }), color: 0x4A2416, x: offsetX, y: offsetY + 0.08 + (TOP - 0.13) / 2, z: offsetZ });

    addBox();

    // (the abacus: a dark frame, its beam, and a row of beads on each rod)
    const AX = offsetX + 0.15;
    const AZ = offsetZ + 0.3;

    for (const scale3 of [-1, 1])
    {
        build2.add({ geo: G.box, color: 0x2A1810, x: AX + scale3 * 0.08, y: offsetY + TOP + 0.015, z: AZ, rot: null, scale: [0.02, 0.03, 0.46] });
        build2.add({ geo: G.box, color: 0x2A1810, x: AX, y: offsetY + TOP + 0.015, z: AZ + scale3 * 0.22, rot: null, scale: [0.17, 0.03, 0.02] });
    }

    build2.add({ geo: G.box, color: 0x2A1810, x: AX - 0.035, y: offsetY + TOP + 0.017, z: AZ, rot: null, scale: [0.012, 0.03, 0.44] });

    const RX = makeCover();

    const peg = (y: number, z: number) => build2.add({ geo: G.cyl, color: WOOD_DARK, x: RX + 0.08, y: offsetY + y, z, rot: [0, 0, Math.PI / 2], scale: [0.015, 0.1, 0.015] });
    // (the wok, hung by its handle, the inside of its bowl to the room)
    peg(2.05, offsetZ - 0.8);
    build.add({ geo: K.dome, color: IRON, x: RX + 0.1, y: offsetY + 1.75, z: offsetZ - 0.8, rot: [0, 0, -Math.PI / 2], scale: [0.23, 0.08, 0.23] });
    build2.add({ geo: G.cyl, color: WOOD_DARK, x: RX + 0.12, y: offsetY + 2.02, z: offsetZ - 0.8, rot: null, scale: [0.016, 0.1, 0.016] });
    // (the zaru: a round bamboo sieve, its rim bound)
    drawSheet();

    function addBox()
    {
        for (const dz of [-0.8, 0, 0.8])
        {
            build2.add({ geo: rbox({ width: 0.012, height: TOP - 0.32, depth: 0.66, radius: 0.004 }), color: 0x5E3020, x: FRONT + 0.006, y: offsetY + 0.08 + (TOP - 0.13) / 2, z: offsetZ + dz });
        }

        build.add({ geo: rbox({ width: winner + 0.08, height: 0.05, depth: distance2 + 0.08, radius: 0.015 }), color: HINOKI, x: offsetX, y: offsetY + TOP - 0.025, z: offsetZ });
        // (the case: a dark cloth with four knives laid on it, under glass in a chrome frame)
        const CZ = offsetZ - 0.45;
        const CW = 0.5;
        const CD = 0.95;
        const CH = 0.24;
        build2.add({ geo: G.box, color: 0x1E1E22, x: offsetX, y: offsetY + TOP + 0.01, z: CZ, rot: null, scale: [CW - 0.04, 0.02, CD - 0.04] });

        for (let i = 0; i < CELLAR_BUILD2_COUNT; i++)
        {
            const z   = CZ - 0.33 + i * 0.22;
            const len = 0.22 + (i % 2) * 0.05;
            build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX + 0.06, y: offsetY + TOP + 0.024, z, rot: null, scale: [len, 0.006, 0.045 - (i % 2) * 0.012] });
            build2.add({ geo: G.box, color: i === 2 ? 0x2A1810 : 0x6A4A32, x: offsetX - 0.13 + (0.22 - len) / 2, y: offsetY + TOP + 0.03, z, rot: null, scale: [0.12, 0.02, 0.026] });
        }

        for (const sx of [-1, 1])
        {
            for (const sz of [-1, 1])
            {
                build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX + sx * CW / 2, y: offsetY + TOP + CH / 2, z: CZ + sz * CD / 2, rot: null, scale: [0.02, CH, 0.02] });
            }
        }

        for (const scale2 of [-1, 1])
        {
            build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX, y: offsetY + TOP + CH, z: CZ + scale2 * CD / 2, rot: null, scale: [CW, 0.02, 0.02] });
            build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX + scale2 * CW / 2, y: offsetY + TOP + CH, z: CZ, rot: null, scale: [0.02, 0.02, CD] });
        }

        add(cellar, mesh({ geo: G.box, material: SHOP_GLASS, x: offsetX, y: offsetY + TOP + CH / 2, z: CZ })).scale.set(CW, CH, CD);
    }

    function makeCover()
    {
        for (let i = 0; i < CELLAR_BUILD2_COUNT_2; i++)
        {
            for (const dx of [-0.058, 0, 0.025, 0.05])
            {
                build2.add({ geo: K.dot, color: 0x6A2E1E, x: AX + dx, y: offsetY + TOP + 0.02, z: AZ - 0.18 + i * 0.045, rot: null, scale: [0.011, 0.012, 0.018] });
            }
        }

        // (the hand bell, brass on a wooden handle)
        build2.add({ geo: K.dome, color: 0xC9A23A, x: offsetX + 0.2, y: offsetY + TOP, z: offsetZ + 0.85, rot: null, scale: [0.05, 0.07, 0.05] });
        build2.add({ geo: G.cyl, color: 0x5A3418, x: offsetX + 0.2, y: offsetY + TOP + 0.1, z: offsetZ + 0.85, rot: null, scale: [0.012, 0.08, 0.012] });
        // the ledger (a merchant's daifukuchō), fat and string-bound, lying open-side up by the bell
        build.add({ geo: G.box, color: 0xEFE6CF, x: offsetX - 0.12, y: offsetY + TOP + 0.03, z: offsetZ + 0.78, rot: [0, 0.2, 0], scale: [0.2, 0.06, 0.28] });
        const ledger = canvasTex(64, 96, (context, width2, height) =>
        {
            context.fillStyle = '#E6D6AE';
            context.fillRect(0, 0, width2, height);
            context.fillStyle = '#1E1812';
            context.font = `800 22px ${FONT}`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            ['大', '福', '帳'].forEach((key2, i) => context.fillText(key2, width2 / 2, 20 + i * 27));
        });
        const cover = add(cellar, new Mesh(new PlaneGeometry(0.18, 0.26), new MeshLambertMaterial({ map: ledger.tex })));
        cover.rotation.set(-Math.PI / 2, 0, 0.2);
        cover.position.set(offsetX - 0.12, offsetY + TOP + 0.061, offsetZ + 0.78);

        const RX    = CRAFT.x0 + 0.08;
        const posts = [-1, 1].map(scale4 => offsetZ + scale4 * (distance2 / 2 + 0.12));

        for (const z of posts)
        {
            build.add({ geo: G.box, color: WOOD_DARK, x: CRAFT.x0 + 0.02, y: offsetY + 1.2, z, rot: null, scale: [0.1, 2.4, 0.1] });
        }

        for (const y of [1.45, 2.05])
        {
            build.add({ geo: G.box, color: WOOD, x: RX, y: offsetY + y, z: offsetZ, rot: null, scale: [0.07, 0.1, distance2 + 0.4] });

            for (const z of posts)
            {
                for (const dy of [-0.04, 0, 0.04])
                {
                    build2.add({ geo: G.box, color: HEMP, x: RX - 0.03, y: offsetY + y + dy, z, rot: null, scale: [0.13, 0.025, 0.13] });
                }
            }
        }

        return RX;
    }

    function drawSheet()
    {
        peg(2.05, offsetZ - 0.25);
        build.add({ geo: G.cyl, color: BAMBOO, x: RX + 0.1, y: offsetY + 1.82, z: offsetZ - 0.25, rot: [0, 0, Math.PI / 2], scale: [0.18, 0.02, 0.18] });
        build2.add({ geo: K.ring, color: BAMBOO_DARK, x: RX + 0.11, y: offsetY + 1.82, z: offsetZ - 0.25, rot: [0, Math.PI / 2, 0], scale: [0.18, 0.18, 0.25] });
        // (the frying pan, handle up)
        peg(2.05, offsetZ + 0.85);
        build.add({ geo: G.cyl, color: STEEL_DARK, x: RX + 0.1, y: offsetY + 1.7, z: offsetZ + 0.85, rot: [0, 0, Math.PI / 2], scale: [0.16, 0.03, 0.16] });
        build2.add({ geo: G.box, color: WOOD_DARK, x: RX + 0.1, y: offsetY + 1.98, z: offsetZ + 0.85, rot: null, scale: [0.025, 0.26, 0.03] });

        // (the ladles, hung by their hooked handles, their bowls down)
        for (let i = 0; i < CELLAR_BUILD2_COUNT_3; i++)
        {
            const z = offsetZ - 1.0 + i * 0.19;
            peg(1.45, z);
            build2.add({ geo: G.cyl, color: POT_STEEL, x: RX + 0.11, y: offsetY + 1.27, z, rot: null, scale: [0.01, 0.34, 0.01] });
            build.add({ geo: K.ball, color: POT_STEEL, x: RX + 0.12, y: offsetY + 1.08, z, rot: null, scale: [0.055, 0.04, 0.055] });
        }

        // (the copper tamagoyaki pan, square, handle up)
        peg(1.45, offsetZ + 0.05);
        build.add({ geo: G.box, color: COPPER, x: RX + 0.1, y: offsetY + 1.15, z: offsetZ + 0.05, rot: null, scale: [0.03, 0.17, 0.16] });
        build2.add({ geo: G.box, color: WOOD_DARK, x: RX + 0.1, y: offsetY + 1.36, z: offsetZ + 0.05, rot: null, scale: [0.025, 0.2, 0.03] });
        // (the notice: 火の用心, mind the fire, brushed down a sheet with a red seal, on a board nailed across the rails)
        build.add({ geo: G.box, color: 0x9A7448, x: RX - 0.005, y: offsetY + 1.75, z: offsetZ + 0.3, rot: null, scale: [0.03, 0.6, 0.36] });
        const notice = canvasTex(64, 96, (context, width2, height) =>
        {
            context.fillStyle = '#EFE6CF';
            context.fillRect(0, 0, width2, height);
            context.fillStyle = 'rgba(120,90,50,.18)';
            context.fillRect(0, height - 10, width2, 10);
            context.fillStyle = '#1E1812';
            context.font = `800 19px ${FONT}`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            ['火', 'の', '用', '心'].forEach((key2, i) => context.fillText(key2, width2 / 2 - 4, 14 + i * 20));
            context.fillStyle = '#C0392B';
            context.fillRect(width2 - 16, height - 22, 10, 10);
        });
        const sheet = add(cellar, new Mesh(new PlaneGeometry(0.22, 0.33), new MeshLambertMaterial({ map: notice.tex })));
        sheet.rotation.y = Math.PI / 2;
        sheet.position.set(RX + 0.012, offsetY + 1.75, offsetZ + 0.3);
        // a lamp over the counter
        lantern({ parent: cellar, x: BENCH.x + 0.5, y: CY + 2.6, z: BENCH.z, red: false });
    }
}
