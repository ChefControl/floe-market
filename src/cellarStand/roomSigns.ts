import { type Material, MeshBasicMaterial, type Object3D } from 'three';
import { cellar, CY, parts, type Rect } from '../cellarFloor';
import { withoutShadow } from '../cellarWalls/pieces';
import { DEN_BAR } from '../ecs/cellarPlan';
import { ARENA, CRAFT, DEN, DOORS, GROW, KITCHEN, LANDING, LOANS, PREP } from '../layout';
import { copyOf, partOf } from '../models';
import { placed, still } from '../models/places';
import { type Cells, written } from '../models/words';
import { canvasTex, FONT } from '../render';

interface RoomSign { text: string; x: number; y: number; z: number; width: number; parent: Object3D }

const MODEL_WIDTH = 1.3;
const HALF_HEIGHT = 0.195;
const LOW_WALL    = 1.18;
const FRAME_TOP   = 2.11;

const CLADDING_FRONT = 0.115;
const RAILS_FRONT    = 0.205;
const CAP_BACK       = 0.36;
const FRAME_BACK     = 0.36;
const CLUB_WALL      = 0.16;

const middle     = ({ x0, x1 }: Rect) => (x0 + x1) / 2;
const standingUp = (foot: number, width: number) => foot + HALF_HEIGHT * width / MODEL_WIDTH;
const officeDoor = DOORS.find(({ b }) => b === 'office')!;

function signs(): RoomSign[]
{
    return [
        { text: 'RING', x: middle(ARENA), y: 2.85, z: ARENA.z0 - CLADDING_FRONT, width: 2.2, parent: cellar },
        { text: 'KITCHEN', x: KITCHEN.x1 - 0.95, y: standingUp(LOW_WALL, 1.3), z: KITCHEN.z0 - CAP_BACK, width: 1.3, parent: cellar },
        { text: 'COOKWARE', x: 8.45, y: standingUp(LOW_WALL, 1.6), z: CRAFT.z0 - CAP_BACK, width: 1.6, parent: cellar },
        { text: 'PREP', x: middle(PREP) - 1.5, y: standingUp(LOW_WALL, 1.3), z: PREP.z0 - CAP_BACK, width: 1.3, parent: cellar },
        { text: 'GROW ROOM', x: middle(GROW), y: 2.85, z: GROW.z0 - RAILS_FRONT, width: 2.2, parent: parts.grow },
        { text: 'OFFICE', x: (officeDoor.x0 + officeDoor.x1) / 2, y: standingUp(FRAME_TOP, 1.15), z: LANDING.z0 - FRAME_BACK, width: 1.15, parent: cellar },
        { text: 'THE UNDERTOW', x: (DEN_BAR.x0 + DEN_BAR.x1) / 2, y: 2.3, z: DEN.z0 - CLUB_WALL, width: 1.9, parent: parts.den },
        { text: 'LOANS', x: middle(LOANS) + 1.05, y: 2.45, z: LOANS.z0 - CLUB_WALL, width: 1.2, parent: parts.den },
    ];
}

const PIXELS = { width: 384, height: 86, letters: 64, edge: 16 };
const BLACK  = '#15181D';
const GOLD   = '#F2C14E';

// Each room's name over its way in, all of them on one picture.
export function hangRoomSigns()
{
    const all    = signs();
    const names  = new MeshBasicMaterial({ map: namesOf(all) });
    const models = all.map((sign, i) => signModel(sign, names, { first: i, across: 1, down: all.length }));

    for (const parent of new Set(all.map(sign => sign.parent)))
    {
        const own = models.filter((_, i) => all[i].parent === parent);
        parent.add(withoutShadow(still(own)));
    }
}

function signModel(sign: RoomSign, names: Material, cells: Cells)
{
    const model = placed(copyOf('roomSign'), { x: sign.x, y: CY + sign.y, z: sign.z });
    model.scale.setScalar(sign.width / MODEL_WIDTH);
    written(partOf(model, 'roomName'), names, cells);

    return model;
}

function namesOf(all: RoomSign[])
{
    const { width, height } = PIXELS;

    return canvasTex(width, height * all.length, context =>
    {
        context.fillStyle = BLACK;
        context.fillRect(0, 0, width, height * all.length);
        context.fillStyle = GOLD;
        context.font = `800 ${PIXELS.letters}px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';

        for (const [i, { text }] of all.entries())
        {
            context.fillText(text, width / 2, height * (i + 0.5) + 4, width - PIXELS.edge * 2);
        }
    }).tex;
}
