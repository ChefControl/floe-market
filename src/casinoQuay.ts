import { QUAY_CRATES as CRATES, TICKET_BOOTH as BOOTH } from './ecs/salonPlan';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry } from 'three';
import { piece, put } from './harborPiece';
import { apart, dice } from './kit';
import { QUAY } from './layout';
import { standing, still } from './modelPlaces';
import { copyOf, partOf } from './models';
import { bake, canvasTex, FONT, G, mesh, type Part } from './render';
import { FY } from './util';

const BUILD_QUAY_STEP_COUNT = 6;

const RED = 0xB0283A;

const QUAY_LUCK = 0x9A17;

const MIDDLE   = { x: (QUAY.x0 + QUAY.x1) / 2, z: (QUAY.z0 + QUAY.z1) / 2 };
const KERB_TOP = 0.24;
const KERB_Z   = QUAY.z0 + 0.17;
const LAMPS_Z  = QUAY.z1 - 0.25;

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

export const BOLLARDS_X = [-23.6, -20.8, -18, -15.2, -12.4, -9.6];

// No two in a row stand the same way round.
const TURN = 2.3;

let culvert: Object3D | null = null;

export function buildQuay()
{
    return apart(() =>
    {
        const group = piece(MIDDLE.x, MIDDLE.z);
        group.add(stones(), inARow('quayBollard', BOLLARDS_X, { y: KERB_TOP, z: KERB_Z }), inARow('quayLampPost', LAMPS_X, { y: FY, z: LAMPS_Z }));
        addBooth(group);
        addCargo(group);

        return group;
    }, dice(QUAY_LUCK));
}

// The dark openings where the farm's channel runs under the quay: only once there's a farm.
export function showCulvert()
{
    if (culvert)
    {
        culvert.visible = true;
    }
}

function stones()
{
    const quay = copyOf('casinoQuay');
    culvert = partOf(quay, 'culvert');
    culvert.removeFromParent();
    culvert.visible = false;

    return still([quay]).add(culvert);
}

function inARow(name: string, places: number[], { y, z }: { y: number; z: number })
{
    return standing(name, places.map((x, i) => ({ x: x - MIDDLE.x, y, z: z - MIDDLE.z, turn: i * TURN })));
}

function addBooth(group: Group)
{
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
}

function addCargo(group: Group)
{
    // crates and barrels piled at the west end
    const crates: Part[] = [
        { geo: G.box, at: [CRATES.x - 0.45 - MIDDLE.x, FY + 0.3, CRATES.z - MIDDLE.z], scale: [0.6, 0.6, 0.6] },
        { geo: G.box, at: [CRATES.x + 0.2 - MIDDLE.x, FY + 0.25, CRATES.z + 0.1 - MIDDLE.z], scale: [0.5, 0.5, 0.5] },
        { geo: G.box, at: [CRATES.x - 0.4 - MIDDLE.x, FY + 0.8, CRATES.z - MIDDLE.z], scale: [0.45, 0.4, 0.45] },
    ];
    group.add(mesh({ geo: bake(crates), material: 0xB7834F, x: 0, y: 0, z: 0, cast: true }));
    const barrels: Part[] = [[0.7, -0.15], [0.75, 0.3]].map(([dx, dz]) => ({ geo: G.cyl, at: [CRATES.x + dx - MIDDLE.x, FY + 0.32, CRATES.z + dz - MIDDLE.z], scale: [0.22, 0.64, 0.22] }));
    group.add(mesh({ geo: bake(barrels), material: 0x7A4E2D, x: 0, y: 0, z: 0, cast: true }));
}
