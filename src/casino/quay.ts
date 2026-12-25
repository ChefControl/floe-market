import { QUAY_CRATES as CRATES, TICKET_BOOTH as BOOTH } from '../ecs/salonPlan';
import { Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry } from 'three';
import { floorOf } from '../dock/boards';
import { piece } from './harborPiece';
import { apart, dice } from '../kit';
import { DECKS, QUAY, SHIP } from '../layout';
import { inFrontOf, placed, standing, still } from '../models/places';
import { copyOf, partOf } from '../models';
import { lightQuay } from '../shine/quay';
import { canvasTex, FONT } from '../render';
import { FY, V } from '../util';

const QUAY_LUCK = 0x9A17;

const MIDDLE   = { x: (QUAY.x0 + QUAY.x1) / 2, z: (QUAY.z0 + QUAY.z1) / 2 };
const KERB_TOP = 0.24;
const KERB_Z   = QUAY.z0 + 0.17;
const LAMPS_Z  = QUAY.z1 - 0.25;

const TICKETS = canvasTex(512, 128, (context, width, height) =>
{
    context.font = `800 108px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#1F3D66';
    context.fillText('TICKETS', width / 2, height / 2 + 8);
});

const BOOTH_FIELD = { width: 1.1, height: 0.28 };
// The middle of the three crates, a step west of the pile's own.
const CRATES_AT = { x: CRATES.x - 0.15, z: CRATES.z + 0.025 };
const BARRELS   = [{ x: CRATES.x + 0.7, z: CRATES.z - 0.15 }, { x: CRATES.x + 0.75, z: CRATES.z + 0.3 }];

const LAMPS_X = [-10.6, -16.4, -22.2];

const BOLLARDS      = { count: 6, first: 1, apart: 2.8 };
const GANGWAY_CLEAR = 0.9;

// Along the kerb, leaving the gangway's foot clear.
export const BOLLARDS_X = Array.from({ length: BOLLARDS.count }, (_, i) => QUAY.x0 + BOLLARDS.first + i * BOLLARDS.apart)
    .filter(x => Math.abs(x - (SHIP.x + DECKS.gangway)) > GANGWAY_CLEAR);

// No two in a row stand the same way round.
const TURN = 2.3;
const UP   = V(0, 1, 0);

// The floor behind the kerb, and the sill at the gangway's foot.
const BOARDS = [{ x: 0.17, z: 0.17, width: 16.26, distance: 2.46 }, { x: 4.9, z: -1.23, width: 1.1, distance: 0.34 }];

let culvert: Object3D | null = null;

export function buildQuay()
{
    const quay = apart(() =>
    {
        const group = piece(MIDDLE.x, MIDDLE.z);
        group.add(stones(), inARow('quayBollard', BOLLARDS_X, { y: KERB_TOP, z: KERB_Z }), inARow('quayLampPost', LAMPS_X, { y: FY, z: LAMPS_Z }));
        group.add(booth(), onTheQuay('quayCrate', [CRATES_AT]), onTheQuay('quayBarrel', BARRELS));

        return group;
    }, dice(QUAY_LUCK));

    lightQuay(quay, apart(lampsLit, dice(QUAY_LUCK)));

    return quay;
}

// Where the light of each lamp comes from: its model's own mark.
function lampsLit()
{
    const { x, y, z } = partOf(copyOf('quayLampPost'), 'light').position;

    return LAMPS_X.map((place, i) => V(x, y, z).applyAxisAngle(UP, i * TURN).add(V(place, FY, LAMPS_Z)));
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

    return still([quay]).add(culvert, ...BOARDS.map(boardsAt));
}

// Its boards are the dock's, laid by the same hand.
function boardsAt({ x, z, width, distance }: { x: number; z: number; width: number; distance: number })
{
    const boards = floorOf({ width, distance, top: FY });
    boards.position.x = x;
    boards.position.z = z;

    return boards;
}

function inARow(name: string, places: number[], { y, z }: { y: number; z: number })
{
    return standing(name, places.map((x, i) => ({ x: x - MIDDLE.x, y, z: z - MIDDLE.z, turn: i * TURN })));
}

function onTheQuay(name: string, places: { x: number; z: number }[])
{
    return standing(name, places.map(({ x, z }, i) => ({ x: x - MIDDLE.x, y: FY, z: z - MIDDLE.z, turn: i * TURN })));
}

// Its window looks at the water, so the player reads the back of its sign.
function booth()
{
    const kiosk = copyOf('ticketBooth');
    const ink   = new MeshBasicMaterial({ map: TICKETS.tex, transparent: true, depthWrite: false });
    const words = [inFrontOf(partOf(kiosk, 'sign'), wordTurned(ink, 0)), inFrontOf(partOf(kiosk, 'signBack'), wordTurned(ink, Math.PI))];

    return placed(still([kiosk]).add(...words), { x: BOOTH.x - MIDDLE.x, y: FY, z: BOOTH.z - MIDDLE.z, turn: Math.PI });
}

function wordTurned(ink: MeshBasicMaterial, turn: number)
{
    const word = new Mesh(new PlaneGeometry(BOOTH_FIELD.width, BOOTH_FIELD.height), ink);
    word.name = 'tickets';
    word.rotation.y = turn;

    return word;
}
