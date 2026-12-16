import { Group, type Mesh, type Object3D, type Vector3 } from 'three';
import { bowlTable, cellar, CY, lineRamp, POT_TOP } from './cellar';
import { BAR, BAR_PLACES, COUNTER, MAMA_COUNTER, POT, RISE } from './ecs/cellarPlan';
import { currentFight, restoOpen } from './fight';
import { fly } from './holder';
import { newBowl } from './items';
import { apart, dice } from './kit';
import { KITCHEN, RESTO } from './layout';
import { G, mesh } from './render';
import { underBelt } from './underBelt';
import { V, type XZ } from './util';

const LINE_PARTS_STEP_COUNT   = 4;
const LINE_PARTS_STEP_COUNT_2 = 3;

const WITH_MUSHROOMS = true;

const STEEL      = 0x5E676E;
const STEEL_DARK = 0x33393D;
const HOLE       = 0x0B0C0D;
const BRASS      = 0xB8923A;
const HOUSING    = 0x7E8890;
const PAINT      = 0x8E2B2B;

const START      = { x: COUNTER.x + 0.2, z: KITCHEN.z0 + 0.4 };
const WEST       = KITCHEN.x0 + 0.3;
const RAMP       = lineRamp.at;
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
        { from: 0, to: 0.85, down: true },
        { from: along(4, RAMP.foot - RAMP.z0), to: along(5), up: true, rise: BAR.top - 0.075 },
    ],
}), dice(0xB0371E));
const toMama = apart(() => underBelt(TO_MAMA, CY, { speed: 3, stretches: [] }), dice(0xB03720));

const HOPPER     = V(START.x, CY + 0.62, START.z + 0.25);
const HOPPER_TOP = 0.24;

let tableUp                                                  = true;
let waitBowls: Object3D[]                                    = [];
let wheel: Group | null                                      = null;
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

    const box = ({ object, color, x, y, z, sx, sy, sz, shadow = true }: { object: Object3D; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number; shadow?: boolean }) =>
    {
        const mesh2 = mesh({ geo: G.box, material: color, x, y, z, cast: shadow });
        mesh2.scale.set(sx, sy, sz);
        object.add(mesh2);

        return mesh2;
    };

    // the hopper: an open steel funnel on two legs over the belt, its sides leaning out to a brass rim, dark inside
    const group3 = new Group();
    group3.position.copy(HOPPER);
    inner.add(group3);
    const LEAN   = 0.35;
    const winner = 0.56;

    placeBowlLine();

    buildChannel();

    return group2;

    function placeBowlLine()
    {
        for (const scale2 of [-1, 1])
        {
            const first = box({ object: group3, color: STEEL, x: scale2 * (winner / 2 - 0.04), y: HOPPER_TOP / 2, z: 0, sx: 0.03, sy: HOPPER_TOP + 0.04, sz: winner });
            first.rotation.z = -scale2 * LEAN;
            const second = box({ object: group3, color: STEEL, x: 0, y: HOPPER_TOP / 2, z: scale2 * (winner / 2 - 0.04), sx: winner, sy: HOPPER_TOP + 0.04, sz: 0.03 });
            second.rotation.x = scale2 * LEAN;
            box({ object: group3, color: BRASS, x: scale2 * (winner / 2 + 0.005), y: HOPPER_TOP + 0.01, z: 0, sx: 0.03, sy: 0.02, sz: winner + 0.04, shadow: false });
            box({ object: group3, color: BRASS, x: 0, y: HOPPER_TOP + 0.01, z: scale2 * (winner / 2 + 0.005), sx: winner + 0.04, sy: 0.02, sz: 0.03, shadow: false });
            box({ object: group3, color: STEEL_DARK, x: scale2 * 0.2, y: -0.29, z: 0, sx: 0.04, sy: 0.6, sz: 0.04 });
        }
    }

    function buildChannel()
    {
        box({ object: group3, color: HOLE, x: 0, y: 0.01, z: 0, sx: winner - 0.22, sy: 0.01, sz: winner - 0.22, shadow: false });
        waitBowls = [0, 1, 2].map(i =>
        {
            const mesh2 = newBowl({ mush: false });
            mesh2.scale.setScalar(0.78);
            mesh2.position.set((i - 1) * 0.15, 0.05 + (i % 2) * 0.04, (i % 2) * 0.1 - 0.05);
            mesh2.visible = false;
            group3.add(mesh2);

            return mesh2;
        });

        const group4 = new Group();
        group2.add(group4);
        box({ object: group4, color: STEEL_DARK, x: 0, y: 0.04, z: 0, sx: 0.85, sy: 0.08, sz: 1.05 });
        box({ object: group4, color: HOUSING, x: 0.15, y: 0.37, z: 0, sx: 0.5, sy: 0.58, sz: 0.8 });
        box({ object: group4, color: STEEL_DARK, x: 0.15, y: 0.67, z: 0, sx: 0.54, sy: 0.04, sz: 0.84 });

        for (let i = 0; i < LINE_PARTS_STEP_COUNT; i++)
        {
            box({ object: group4, color: STEEL_DARK, x: -0.105, y: 0.3 + i * 0.07, z: 0.15, sx: 0.01, sy: 0.025, sz: 0.36, shadow: false });
        }

        box({ object: group4, color: BRASS, x: -0.105, y: 0.42, z: -0.22, sx: 0.012, sy: 0.12, sz: 0.2, shadow: false });
        const lamp = mesh({ geo: G.sphere, material: 0x7CFF8A, x: 0.3, y: 0.73, z: 0.28, cast: false });
        addRim();

        box({ object: group4, color: 0x1E2022, x: -0.17, y: 0.2, z: -0.12, sx: 0.05, sy: 0.42, sz: 0.07 });
        box({ object: group4, color: HOLE, x: -0.17, y: 0.085, z: -0.12, sx: 0.09, sy: 0.01, sz: 0.16, shadow: false });
        // the bowls in the air
        flights = [false, true].flatMap(mush => Array.from({ length: 6 }, () =>
        {
            const mesh2 = newBowl({ mush });
            mesh2.scale.setScalar(0.78);
            mesh2.visible = false;
            cellar.add(mesh2);

            return { b: mesh2, mush, busy: false };
        }));
        group2.visible = false;

        function addRim()
        {
            lamp.scale.setScalar(0.05);
            group4.add(lamp);
            // (the flywheel painted red, a brass rim and hub, so it reads turning)
            wheel = new Group();
            wheel.position.set(-0.19, 0.42, -0.1);
            group4.add(wheel);
            const rim = mesh({ geo: G.cyl, material: BRASS, x: 0, y: 0, z: 0, cast: true });
            rim.scale.set(0.36, 0.07, 0.36);
            rim.rotation.z = Math.PI / 2;
            wheel.add(rim);
            const face = mesh({ geo: G.cyl, material: PAINT, x: -0.01, y: 0, z: 0, cast: false });
            face.scale.set(0.31, 0.06, 0.31);
            face.rotation.z = Math.PI / 2;
            wheel.add(face);
            const hub = mesh({ geo: G.cyl, material: BRASS, x: -0.045, y: 0, z: 0, cast: false });
            hub.scale.set(0.08, 0.04, 0.08);
            hub.rotation.z = Math.PI / 2;
            wheel.add(hub);

            for (let i = 0; i < LINE_PARTS_STEP_COUNT_2; i++)
            {
                const sp = box({ object: wheel, color: STEEL_DARK, x: -0.045, y: 0, z: 0, sx: 0.015, sy: 0.56, sz: 0.06, shadow: false });
                sp.rotation.x = (i * Math.PI) / 3;
            }
        }
    }
}, dice(0xB0371F));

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
    // (and the ramp's in the way once it's there: cellar.ts)
    lineRamp.up = currentFight().slide;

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
