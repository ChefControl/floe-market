import { Group, type Mesh, type Object3D } from 'three';
import { animPerson, Person } from './characters';
import { Holder } from './holder';
import { twoLooks } from './hall/twoLooks';
import { dice, quietly } from './kit';
import { groundY } from './layout';
import { copyOf } from './models';
import { placed, standing } from './models/places';
import { scene } from './render';
import { servingPass } from './restaurant';
import { type Waiter } from './ecs/waiters';
import { CAPACITY } from './ecs/marketPlan';
import { GARDEN_Y, PASS, ROWS, SEAT_D } from './ecs/restaurantPlan';
import { simulation } from './simulation';
import { fwd, V, type XZ } from './util';

const { restaurant } = simulation;

const LUCK = 0x7EA5;

// Beside its table's middle, where its pole clears the foot.
const PARASOL_ASIDE = 0.3;
// No two neighbours stand the same way round.
const TURN = 2.3;

const rows = ROWS.map(row =>
{
    const group = new Group();
    group.visible = false;
    scene.add(group);
    group.add(quietly(() => twoLooks(row.xs.flatMap((x, i) => tableAt({ x, z: row.z }, i))), dice(LUCK)));

    return { ...row, g: group, built: false };
});

function tableAt({ x, z }: XZ, i: number)
{
    return [
        placed(copyOf('gardenTable'), { x, y: GARDEN_Y, z }),
        placed(copyOf('gardenStool'), { x, y: GARDEN_Y, z: z - SEAT_D }),
        placed(copyOf('gardenStool'), { x, y: GARDEN_Y, z: z + SEAT_D, turn: TURN }),
        placed(copyOf('redParasol'), { x: x + PARASOL_ASIDE, y: GARDEN_Y, z, turn: i * TURN }),
    ];
}

// ---------- the serving counter ----------
const pass = new Group();
pass.visible = false;
scene.add(pass);
pass.add(quietly(() => standing('servingCounter', [{ x: PASS.x, y: GARDEN_Y, z: PASS.z }]), dice(LUCK)));

// ---------- waiters ----------
interface WaiterView {
    waiter: Waiter;
    g:      Person;
    tray:   Holder;
    // The round tray: carried flat in front with plates on it, or tucked under an arm when empty.
    board:  Object3D;
}
export const waiters: WaiterView[] = [];

const ON_TRAY = 0.6;

const TRAY_SPOTS: [number, number][][] = [
    [], [[0, 0]], [[-0.12, 0], [0.12, 0]], [[-0.12, -0.08], [0.12, -0.08], [0, 0.12]],
    [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]],
];

// Between the hands while it has plates on it, otherwise flat against their side, clear of the sleeve.
const HELD       = { y: 0.68, ahead: 0.53 };
const TUCKED     = { x: -0.45, y: 0.55 };
const PLATE_LIFT = 0.02;

function trayPos({ waiter, g: person, tray: holder }: WaiterView, i: number)
{
    const vector   = fwd(waiter.h);
    const spots    = TRAY_SPOTS[Math.min(CAPACITY.tray, Math.max(1, holder.totalCount))];
    const [sx, sz] = spots[Math.min(i, CAPACITY.tray - 1)] ?? [0, 0];
    const cx       = waiter.x + vector.x * (HELD.ahead + sz);
    const cz       = waiter.z + vector.z * (HELD.ahead + sz);

    return V(cx + vector.z * sx, person.position.y + HELD.y + PLATE_LIFT, cz - vector.x * sx);
}

// The one who has just been hired.
function showWaiter()
{
    const waiter = restaurant.waiters[waiters.length];
    const person = new Person(0x24476B, 'waiter');
    stand(person, waiter);
    scene.add(person);
    const board = quietly(() => copyOf('waiterTray'), dice(LUCK));
    person.add(board);
    const view: WaiterView = { waiter, g: person, board, tray: new Holder(i => trayPos(view, i), waiter.tray) };
    waiters.push(view);

    return person;
}

function stand(person: Person, { x, z }: XZ)
{
    person.position.x = x;
    person.position.z = z;
    person.position.y = groundY({ point: person.position });
}

export function drawGarden(dt: number)
{
    if (waiters.length)
    {
        servingPass.layout();
    }

    for (const view of waiters)
    {
        drawWaiter(view, dt);
    }
}

const shrink = (plate: Mesh) => plate.scale.setScalar(ON_TRAY);

function drawWaiter({ waiter, g: person, tray: holder, board }: WaiterView, dt: number)
{
    const carrying = holder.totalCount > 0;
    stand(person, waiter);
    person.rotation.y = waiter.h;
    animPerson({ person, moving: waiter.moving, dt, carrying });

    holder.items.forEach(shrink);
    holder.inbound.forEach(shrink);

    if (carrying)
    {
        board.position.set(0, HELD.y, HELD.ahead);
        board.rotation.set(0, 0, 0);
    }
    else
    {
        board.position.set(TUCKED.x, TUCKED.y, 0);
        board.rotation.set(0, 0, Math.PI / 2);
        person.arms[0].rotation.x = 0;
    }

    holder.layout(waiter.h);
}

export function showTables(i: number): Object3D[]
{
    const { g: row } = rows[i];
    row.visible = true;
    pass.visible = true;

    return [row, ...(i ? [] : [pass]), showWaiter()];
}
