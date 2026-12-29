import { Group, type Object3D } from 'three';
import { add, cellar, CY, later } from './cellarFloor';
import { withoutShadow } from './cellarWalls/pieces';
import { BAR } from './ecs/cellarPlan';
import { apart, dice } from './kit';
import { copyOf, partOf } from './models';
import { standing } from './models/places';
import { simulation } from './simulation';
import { barPart } from './soupBar/parts';
import { redName } from './soupBar/names';

const FLOOR_AT   = { x: 2.31, y: CY, z: 5.915 };
const LID_OPENS  = 1.75;
const DOOR_OPENS = Math.PI / 2;

// Bamboo with lanterns strung between, until its first upgrade.
export const barFrame           = apart(() => new Group(), dice(0xBA4F));
export const moving: Object3D[] = [];
const flap                      = { lid: null as Object3D | null, door: null as Object3D | null };

later(() =>
{
    const bar   = add(cellar, new Group());
    const flaps = copyOf('chankoCounter');
    bar.position.set(BAR.x, CY, BAR.z);
    flap.lid = add(bar, partOf(flaps, 'lid'));
    flap.door = add(bar, partOf(flaps, 'door'));
    moving.push(flap.lid, flap.door);
    cellar.add(barPart('counter'), withoutShadow(standing('barFloorBoards', [FLOOR_AT])));

    barFrame.add(barPart('poles'), withoutShadow(barPart('strung')), redName());
    cellar.add(barFrame);
});

export function drawBarFlap()
{
    const { flap: open } = simulation.cellar;
    const entry          = open * open * (3 - 2 * open);

    if (flap.lid)
    {
        flap.lid.rotation.x = -entry * LID_OPENS;
    }

    if (flap.door)
    {
        flap.door.rotation.y = entry * DOOR_OPENS;
    }
}
