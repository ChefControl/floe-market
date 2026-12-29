import type { Object3D } from 'three';
import { cellar, parts } from '../cellarFloor';
import { inARow, type Line, type Stretch } from '../cellarWalls/pieces';
import { BACK_STAND, WEST_STAND } from '../ecs/cellarFurniture';
import { still } from '../models/places';

const PIECE_WIDTH = 1.85;
const FIRST_STEP  = 0.45;
const STEP_DEEP   = 0.85;

type Stand = typeof BACK_STAND;
type Step = typeof STEPS[number];

// From the wall down towards the ring.
const STEPS = ['stepHigh', 'stepMiddle', 'stepLow'] as const;

// The benches the fans sit on, each in the group it's bought with.
export function raiseStands()
{
    cellar.add(still([...backStep('stepHigh'), ...backStep('stepMiddle')]));
    parts.bleachers.add(still([...westStep('stepHigh'), ...westStep('stepMiddle')]));
    parts.tier.add(still([...backStep('stepLow'), ...westStep('stepLow')]));
}

const backStep = (step: Step) => piecesOf(step, BACK_STAND, { alongX: true, at: BACK_STAND.wall + outOf(step) });
const westStep = (step: Step) => piecesOf(step, WEST_STAND, { alongX: false, at: WEST_STAND.wall + outOf(step) });
const outOf    = (step: Step) => FIRST_STEP + STEPS.indexOf(step) * STEP_DEEP;

function piecesOf(step: Step, { a0, a1 }: Stand, line: Line): Object3D[]
{
    const stretch: Stretch = { ...line, from: a0, to: a1 };

    return inARow({ name: 'crateStand', part: step, width: PIECE_WIDTH }, stretch);
}
