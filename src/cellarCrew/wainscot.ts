import type { Object3D } from 'three';
import { parts } from '../cellarFloor';
import { inARow, type Stretch } from '../cellarWalls/pieces';
import { quietly } from '../kit';
import { CRAFT, DOORS, KITCHEN, PREP } from '../layout';
import { castNone, still } from '../models/places';

interface Room { x0: number; x1: number; z0: number; z1: number }

const PANEL = { name: 'prepWainscot', part: 'body', width: 1.2 };
// The boards' face, back from the room's edge.
const FACE = 0.232;
// The stone wall that shuts off the grow room stands further into the prep hall than the boards behind it.
const SHUT_FACE = 0.1;
const CORNER    = 0.3;
const POST      = 0.3;

const doorTo = (from: string, to: string) => DOORS.find(door => door.a === from && door.b === to)!;

const alongBack = ({ z0 }: Room, from: number, to: number): Stretch => ({ alongX: true, at: z0 - FACE, from, to });
const alongLeft = ({ x0 }: Room, from: number, to: number): Stretch => ({ alongX: false, at: x0 - FACE, from, to });

const backs: Object3D[] = [];

// The prep hall's back wall, by itself: it comes forward while the grow room's shut.
export function backPanels(paint?: string)
{
    const gate = doorTo('prep', 'grow');
    const back = panels([alongBack(PREP, PREP.x0 - CORNER, gate.x0 - POST * 3)], paint);
    backs.push(back);
    keepOnBackWall();

    return back;
}

export function keepOnBackWall()
{
    const forward = parts.hidden.visible ? FACE - SHUT_FACE : 0;

    for (const back of backs)
    {
        back.position.z = forward;
    }
}

export function hallPanels(paint?: string)
{
    return panels(hallRuns(), paint);
}

export function everyRoomsPanels(paint?: string)
{
    return panels([...hallRuns(), ...kitchenRuns(), ...shopRuns()], paint);
}

function panels(runs: Stretch[], paint?: string)
{
    return quietly(() => castNone(still(runs.flatMap(run => inARow({ ...PANEL, paint }, run)))));
}

function hallRuns()
{
    const door = doorTo('kitchen', 'prep');

    return [alongLeft(PREP, PREP.z0 - CORNER, door.z0 - POST), alongLeft(PREP, door.z1 + POST, PREP.z1 + 0.1)];
}

function kitchenRuns()
{
    const landing = doorTo('landing', 'kitchen');
    const arena   = doorTo('kitchen', 'arena');

    return [
        alongBack(KITCHEN, KITCHEN.x0 - CORNER, landing.x0 - POST),
        alongBack(KITCHEN, landing.x1 + POST, KITCHEN.x1 + CORNER),
        alongLeft(KITCHEN, KITCHEN.z0 - CORNER, arena.z0 - POST),
        alongLeft(KITCHEN, arena.z1 + POST, KITCHEN.z1 + CORNER),
    ];
}

function shopRuns()
{
    const door = doorTo('kitchen', 'craft');

    return [
        alongBack(CRAFT, CRAFT.x0 - CORNER, door.x0 - POST),
        alongBack(CRAFT, door.x1 + POST, CRAFT.x1 + CORNER),
        alongLeft(CRAFT, CRAFT.z0 - CORNER, CRAFT.z1 + 0.1),
    ];
}
