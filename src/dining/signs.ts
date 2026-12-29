import { Group, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { STALL_DOOR, STALLS } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { CELLAR_Y, LOO, WING } from '../layout';
import { pieceOf } from '../models';
import { castNone, still } from '../models/places';
import { canvasTex, type Draw, FONT } from '../render';

interface Sign { part: string; size: [number, number]; front: number; draw: Draw }

const PIXELS  = 220;
const QUARTER = Math.PI / 2;
const CROOKED = 0.18;
// Clear of the door frame's post.
const PAST_DOOR_POST = 0.56;

const PLATE: Sign = { part: 'plate', size: [0.28, 0.28], front: 0.022, draw: drawPlate };
const CARD: Sign  = { part: 'card', size: [0.38, 0.24], front: 0.02, draw: drawCard };

// The WC plate on the wing's side by the door, and a cardboard sign stuck on crooked on the second stall's front.
export const restroomSigns = () => quietly(() =>
{
    const plate = signOf(PLATE);
    plate.position.set(WING.x0 - 0.238, CELLAR_Y + 0.78, LOO.z0 + PAST_DOOR_POST);

    const card = signOf(CARD);
    card.position.set(STALLS.x + 0.021, CELLAR_Y + 1.15, (STALL_DOOR.z1 + STALLS.b.z1) / 2);
    card.rotation.z = CROOKED;

    return [plate, card];
});

function signOf({ part, size, front, draw }: Sign)
{
    const [width, height] = size;
    const picture         = canvasTex(Math.round(width * PIXELS), Math.round(height * PIXELS), draw).tex;
    const words           = new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: picture, transparent: true }));
    words.position.z = front;
    words.receiveShadow = true;

    const sign = new Group().add(castNone(still([pieceOf('restroomSigns', part), pieceOf('restroomSigns', `${part}Words`)])), words);
    sign.rotation.y = QUARTER;

    return sign;
}

function drawPlate(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#F2EEE2';
    write(context, height * 0.5);
    context.fillText('WC', width / 2, height / 2 + 2);
}

function drawCard(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#2A1A10';
    write(context, height * 0.32);
    context.fillText('OUT OF', width / 2, height * 0.31);
    context.fillText('ORDER!!', width / 2, height * 0.71);
}

function write(context: CanvasRenderingContext2D, size: number)
{
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `800 ${Math.round(size)}px ${FONT}`;
}
