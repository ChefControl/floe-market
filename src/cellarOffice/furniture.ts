import { Mesh, MeshLambertMaterial } from 'three';
import { CABINET, DAIS, GUESTS, PLANT, RACK, TANK, VAULT } from '../ecs/cellarFurniture';
import { OFFICE_MIDDLE } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { CELLAR_Y, OFFICE_ROOM } from '../layout';
import { copyOf } from '../models';
import { castAsOne, castNone, placed, type Spot, still } from '../models/places';
import { G } from '../render';

const DESK_TOP    = DAIS.h + 0.84;
const CABINET_TOP = 1.4;
const CAT_SIZE    = 1.2;
const SAFE_TURN   = -0.45;
const THRONE_BACK = 1.35;
const ON_RUG      = 0.015;

const { x: MIDDLE, z: DESK_Z } = OFFICE_MIDDLE;

export const officeFurniture = () => quietly(() => [castAsOne(still([...boss(), ...along()])), castNone(still([...flat(), cat()])), glass()]);

// Mr. Fugu's own corner.
const boss = () => [
    put('officeDais', { x: MIDDLE, y: 0, z: (DAIS.z0 + DAIS.z1) / 2 }),
    put('bossDesk', { x: MIDDLE, y: DAIS.h, z: DESK_Z }),
    put('redThroneChair', { x: MIDDLE, y: DAIS.h, z: DESK_Z - THRONE_BACK }),
    put('fuguSafe', { ...VAULT, y: 0, turn: SAFE_TURN }),
];

// Along the walls, and his visitors' chairs.
const along = () => [
    put('officeFiling', { ...CABINET, y: 0 }),
    put('coatRack', { ...RACK, y: 0 }),
    put('fishTank', { ...TANK, y: 0 }),
    put('officePlant', { ...PLANT, y: 0 }),
    ...GUESTS.map(({ x, z }) => put('guestChair', { x, y: ON_RUG, z })),
];

const flat = () => [
    put('officeRug', { x: MIDDLE, y: 0, z: (DAIS.z1 + OFFICE_ROOM.z1) / 2 }),
    put('deskThings', { x: MIDDLE, y: DESK_TOP, z: DESK_Z }),
];

function cat()
{
    const sitting = put('luckyCat', { ...CABINET, y: CABINET_TOP });
    sitting.scale.setScalar(CAT_SIZE);

    return sitting;
}

const put = (name: string, { x, y, z, turn }: Spot) => placed(copyOf(name), { x, y: CELLAR_Y + y, z, turn });

// In front of the fish, so drawn after them.
function glass()
{
    const pane = new Mesh(G.box, new MeshLambertMaterial({ color: 0x7FC4E8, emissive: 0x1E4A66, transparent: true, opacity: 0.45, depthWrite: false }));
    pane.position.set(TANK.x, CELLAR_Y + 1.2, TANK.z);
    pane.scale.set(0.52, 0.66, 1.42);
    pane.renderOrder = 1;

    return pane;
}
