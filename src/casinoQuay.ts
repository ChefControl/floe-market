import { QUAY_CRATES as CRATES, TICKET_BOOTH as BOOTH } from './ecs/salonPlan';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from 'three';
import { piece, put } from './harborPiece';
import { DECKS, QUAY, SHIP } from './layout';
import { bake, canvasTex, FONT, G, mat, mesh, type Part } from './render';
import { FY } from './util';
import { planks } from './world';

const BUILD_QUAY_STEP_COUNT = 6;

const RED     = 0xB0283A;
const STONE   = 0x9AA3AA;
const IRON    = 0x2B2F33;
const glowMat = new MeshBasicMaterial({ color: 0xFFD98A });

const BOOTH_SIGN = canvasTex(256, 64, (context, width, height) =>
{
    context.fillStyle = '#FFF8EC';
    context.fillRect(0, 0, width, height);
    context.font = `800 36px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#8E1F2F';
    context.fillText('TICKETS', width / 2, height / 2 + 3);
});

const LAMPS_X = [-10.6, -16.4, -22.2];

export const BOLLARDS_X = Array.from({ length: 6 }, (_, i) => QUAY.x0 + 1.0 + i * 2.8)
    .filter(x => Math.abs(x - (SHIP.x + DECKS.gangway)) > 1.0);

export function buildQuay()
{
    const { x0, x1, z0, z1 } = QUAY;
    const cx                 = (x0 + x1) / 2;
    const cz                 = (z0 + z1) / 2;
    const width              = x1 - x0;
    const distance           = z1 - z0;
    const group              = piece(cx, cz);
    put({ group, object: mesh({ geo: new BoxGeometry(width, 0.75, distance + 0.1), material: STONE, x: 0, y: 0, z: 0, cast: true }), x: cx, y: FY - 0.55, z: cz });
    const side = mat(0x9C6644);
    const top  = new MeshLambertMaterial({ map: planks({ first: '#C3875D', second: '#CF946A', rx: width / 4, ry: distance / 4 }) });
    put({ group, object: new Mesh(new BoxGeometry(width, 0.2, distance), [side, side, top, side, side, side]), x: cx, y: FY - 0.1, z: cz }).receiveShadow = true;
    // the kerb along the water's edge and round the west end, and stone blocks marked in the wall's face
    const kerb: Part[] = [
        { geo: G.box, at: [0, FY + 0.03, z0 + 0.17 - cz], scale: [width, 0.12, 0.34] },
        { geo: G.box, at: [x0 + 0.17 - cx, FY + 0.03, 0], scale: [0.34, 0.12, distance] },
    ];

    for (let x = x0 + 0.6; x < x1; x += 1.2)
    {
        kerb.push({ geo: G.box, at: [x - cx, FY - 0.42, z0 - cz - 0.02], scale: [1.12, 0.32, 0.06] });
    }

    group.add(mesh({ geo: bake(kerb), material: 0xC9D0D5, x: 0, y: 0, z: 0, cast: true }));
    // bollards along the kerb
    const bollards: Part[] = [];

    addPosts();

    return group;

    function addPosts()
    {
        for (const x of BOLLARDS_X)
        {
            bollards.push({ geo: G.cyl, at: [x - cx, FY + 0.25, z0 + 0.17 - cz], scale: [0.13, 0.36, 0.13] });
            bollards.push({ geo: G.cyl, at: [x - cx, FY + 0.45, z0 + 0.17 - cz], scale: [0.18, 0.06, 0.18] });
        }

        group.add(mesh({ geo: bake(bollards), material: IRON, x: 0, y: 0, z: 0, cast: true }));
        // lamp posts along the landward side, their lanterns lit
        const posts: Part[]  = [];
        const lights: Part[] = [];

        for (const x of LAMPS_X)
        {
            const lz = z1 - 0.25 - cz;
            posts.push({ geo: G.cyl, at: [x - cx, FY + 1.3, lz], scale: [0.06, 2.6, 0.06] });
            posts.push({ geo: G.cyl, at: [x - cx, FY + 0.12, lz], scale: [0.14, 0.24, 0.14] });
            posts.push({ geo: G.cone, at: [x - cx, FY + 2.95, lz], scale: [0.26, 0.2, 0.26] });
            lights.push({ geo: G.box, at: [x - cx, FY + 2.7, lz], scale: [0.26, 0.32, 0.26] });
        }

        addBooth();

        function addBooth()
        {
            group.add(mesh({ geo: bake(posts), material: 0x234238, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(lights), material: glowMat }));
            // the ticket booth: a little white kiosk with a red-and-white striped roof, its window towards the water
            const second = put({ group, object: new Group(), x: BOOTH.x, y: FY, z: BOOTH.z });
            second.add(mesh({ geo: new BoxGeometry(BOOTH.w, 1.5, BOOTH.d), material: 0xF4EFE6, x: 0, y: 0.75, z: 0, cast: true }));
            second.add(mesh({ geo: new BoxGeometry(BOOTH.w - 0.3, 0.6, 0.04), material: 0x2A3F4C, x: 0, y: 1.05, z: -BOOTH.d / 2 - 0.01 }));
            second.add(mesh({ geo: new BoxGeometry(BOOTH.w + 0.1, 0.1, 0.4), material: RED, x: 0, y: 0.7, z: -BOOTH.d / 2 - 0.15, cast: true }));
            const red: Part[]   = [];
            const white: Part[] = [];

            for (let i = 0; i < BUILD_QUAY_STEP_COUNT; i++)
            {
                (i % 2 ? white : red).push({ geo: G.box, at: [-BOOTH.w / 2 + 0.11 + i * 0.22, 1.62, 0], scale: [0.22, 0.12, BOOTH.d + 0.3] });
            }

            second.add(mesh({ geo: bake(red), material: RED, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(white), material: 0xFFF8EC, x: 0, y: 0, z: 0, cast: true }));
            second.add(mesh({ geo: new BoxGeometry(BOOTH.w + 0.1, 0.34, 0.06), material: 0x8E1F2F, x: 0, y: 1.86, z: -BOOTH.d / 2 - 0.12 }));
            const sign = new Mesh(new PlaneGeometry(1.1, 0.28), new MeshBasicMaterial({ map: BOOTH_SIGN.tex }));
            sign.position.set(0, 1.86, -BOOTH.d / 2 - 0.16);
            sign.rotation.y = Math.PI;
            second.add(sign);
            // crates and barrels piled at the west end
            const crates: Part[] = [
                { geo: G.box, at: [CRATES.x - 0.45 - cx, FY + 0.3, CRATES.z - cz], scale: [0.6, 0.6, 0.6] },
                { geo: G.box, at: [CRATES.x + 0.2 - cx, FY + 0.25, CRATES.z + 0.1 - cz], scale: [0.5, 0.5, 0.5] },
                { geo: G.box, at: [CRATES.x - 0.4 - cx, FY + 0.8, CRATES.z - cz], scale: [0.45, 0.4, 0.45] },
            ];
            group.add(mesh({ geo: bake(crates), material: 0xB7834F, x: 0, y: 0, z: 0, cast: true }));
            const barrels: Part[] = [[0.7, -0.15], [0.75, 0.3]].map(([dx, dz]) => ({ geo: G.cyl, at: [CRATES.x + dx - cx, FY + 0.32, CRATES.z + dz - cz], scale: [0.22, 0.64, 0.22] }));
            group.add(mesh({ geo: bake(barrels), material: 0x7A4E2D, x: 0, y: 0, z: 0, cast: true }));
        }
    }
}
