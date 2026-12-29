import { LINE_RAMP } from './ecs/cellarFurniture';
import { Group, type Mesh, type Object3D, type Vector3 } from 'three';
import { bowlTable, cellar, CY, POT_TOP } from './cellar';
import { BAR, BAR_PLACES, COUNTER, MAMA_COUNTER, POT, RISE } from './ecs/cellarPlan';
import { currentFight, restoOpen } from './fight';
import { fly } from './holder';
import { newBowl } from './items';
import { apart, dice } from './kit';
import { KITCHEN, RESTO } from './layout';
import { copyOf, partOf, pieceOf } from './models';
import { castNone, placed } from './models/places';
import { underBelt } from './underBelt';
import { V, type XZ } from './util';

const WITH_MUSHROOMS = true;

const START      = { x: COUNTER.x + 0.2, z: KITCHEN.z0 + 0.4 };
const WEST       = KITCHEN.x0 + 0.3;
const RAMP       = LINE_RAMP;
const LINE: XZ[] = [
    START, { x: START.x, z: COUNTER.z }, { x: WEST, z: COUNTER.z }, { x: WEST, z: RAMP.z0 }, { x: RAMP.x, z: RAMP.z0 },
    { x: RAMP.x, z: RAMP.z1 },
];
const HALL          = (RESTO.z0 + MAMA_COUNTER.z0) / 2;
const TO_MAMA: XZ[] = [{ x: RAMP.x, z: RAMP.z0 }, { x: RAMP.x, z: HALL }, { x: RISE.x, z: HALL }, { x: RISE.x, z: RISE.z }];

const along = (i: number, off = 0) => LINE.slice(1, i + 1).reduce((total, point, j) => total + Math.hypot(point.x - LINE[j].x, point.z - LINE[j].z), 0) + off;

const FORK = along(4);
const line = apart(() => underBelt(LINE, CY, {
    speed:     3,
    stretches: [
        { from: 0, to: 0.85, down: true, frame: pieceOf('bowlConveyor', 'flat') },
        { from: along(4, RAMP.foot - RAMP.z0), to: along(5), up: true, rise: BAR.top - 0.075, frame: pieceOf('bowlConveyor', 'ramp') },
    ],
}), dice(0xB0371E));
const toMama = apart(() => underBelt(TO_MAMA, CY, { speed: 3, stretches: [] }), dice(0xB03720));

const HOPPER = V(START.x, CY + 0.62, START.z + 0.25);

let tableUp                                                  = true;
let waitBowls: Object3D[]                                    = [];
let wheel: Object3D | null                                   = null;
let flights: { b: Object3D; mush: boolean; busy: boolean }[] = [];

export const lineParts = apart(() =>
{
    const group2 = new Group();
    const inner  = new Group();
    cellar.add(group2);
    group2.add(inner);
    group2.position.set(COUNTER.x, CY, COUNTER.z);
    inner.position.set(-COUNTER.x, -CY, -COUNTER.z);
    inner.add(line.group);

    inner.add(placed(copyOf('bowlHopper'), { x: HOPPER.x, y: CY, z: HOPPER.z }));
    inner.add(waitingBowls());
    group2.add(motor());
    flights = bowlsInTheAir();
    group2.visible = false;

    return group2;
}, dice(0xB0371F));

// The next few by the pot, lying in the funnel.
function waitingBowls()
{
    const funnel = new Group();
    funnel.position.copy(HOPPER);
    waitBowls = [0, 1, 2].map(i =>
    {
        const bowl = hiddenBowl(false);
        bowl.position.set((i - 1) * 0.15, 0.05 + (i % 2) * 0.04, (i % 2) * 0.1 - 0.05);
        funnel.add(bowl);

        return bowl;
    });

    return funnel;
}

function motor()
{
    const model = copyOf('bowlLineMotor');
    wheel = partOf(model, 'flywheel');
    wheel.userData.noBatch = true;
    castNone(wheel);

    return model;
}

function bowlsInTheAir()
{
    return [false, true].flatMap(mush => Array.from({ length: 6 }, () =>
    {
        const bowl = hiddenBowl(mush);
        cellar.add(bowl);

        return { b: bowl, mush, busy: false };
    }));
}

function hiddenBowl(mush: boolean)
{
    const bowl = newBowl({ mush });
    bowl.scale.setScalar(0.78);
    bowl.visible = false;

    return bowl;
}

function hop({ mush, from, to, dur, done, arc = 0.3 }: { mush: boolean; from: Vector3; to: () => Vector3; dur: number; done?: () => void; arc?: number })
{
    const item = flights.find(flight => !flight.busy && flight.mush === mush);

    if (!item)
    {
        done?.();

        return;
    }

    item.busy = true;
    item.b.position.copy(from);
    item.b.visible = true;
    fly({ object: item.b, toFn:   to, dur, arc, done:   () =>
    {
        item.busy = false;
        item.b.visible = false;
        done?.();
    } });
}

export const hopperAt = () => V(HOPPER.x, HOPPER.y + 0.08, HOPPER.z);

const collectFilter = () =>
{
    const result = [];

    for (const candidate of BAR_PLACES.map((point, j) => ({ q: point, j })))
    {
        const { q } = candidate;

        if (q.z < BAR.z0 + BAR.d)
        {
            result.push(candidate);
        }
    }

    return result;
};

const NEAR = collectFilter()
    .sort((first, second) => Math.abs(first.q.x - RAMP.x) - Math.abs(second.q.x - RAMP.x)).slice(0, 4);
let nearI = 0;

export function lineToStall(mush: boolean)
{
    line.send(mush, undefined, enabled =>
    {
        const point = NEAR[nearI++ % NEAR.length].q;
        hop({ mush: enabled, from: V(RAMP.x, CY + BAR.top + 0.045, RAMP.z1), to: () => V(point.x, CY + BAR.top + 0.045, point.z), dur: 0.25, done: undefined, arc: 0.04 });
    });
}

export function lineToMama(done: () => void)
{
    hop({ mush: false, from: V(POT.x + 0.4, CY + POT_TOP, POT.z), to: hopperAt, dur: 0.5, done: () => line.send(!WITH_MUSHROOMS, FORK, () => toMama.send(!WITH_MUSHROOMS, undefined, done)) });
}

export const lineShows = (mama = false) => (mama ? line.riding() - line.riding(line.length) + toMama.riding() : line.riding() + toMama.riding());

export const belts = [line, toMama];

export const lineLaid = () => lineParts.visible;
export const mamaLeg  = () => lineParts.visible && restoOpen();

export function updLine(dt: number)
{
    lineParts.visible = currentFight().slide;

    // (the counter's meshes hidden one by one, not its group: hidden, each drops out of the scenery's merged draws)
    if (bowlTable.g && tableUp !== !currentFight().slide)
    {
        tableUp = !currentFight().slide;
        bowlTable.g.traverse(object =>
        {
            if ((object as Mesh).isMesh)
            {
                object.visible = tableUp;
            }
        });
    }

    if (!currentFight().slide)
    {
        return;
    }

    if (wheel)
    {
        wheel.rotation.x -= dt * 5;
    }

    const count = Math.min(currentFight().counter.length, waitBowls.length);
    waitBowls.forEach((object, i) =>
    {
        object.visible = i < count;
    });
    line.update(dt);
    toMama.update(dt);
}
