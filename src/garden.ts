import { BoxGeometry, CylinderGeometry, Group, type Mesh, type Object3D } from 'three';
import { animPerson, Person } from './characters';
import { Holder } from './holder';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { servingCounter, stool, teaTable, tray, wagasa } from './propsHall';
import { groundY } from './layout';
import { G, mesh, scene } from './render';
import { servingPass } from './restaurant';
import { addSeats } from './ecs/diners';
import { hireWaiter as hire, type Waiter } from './ecs/waiters';
import { CAPACITY } from './ecs/marketPlan';
import { GARDEN_Y, PASS, ROWS, SEAT_D, seatsInRow, TABLE_H } from './ecs/restaurantPlan';
import { simulation } from './simulation';
import { fwd, V, type XZ } from './util';
import { type Box } from './ecs/obstacles';

const { restaurant } = simulation;

const GY = GARDEN_Y;

const SNOWY: [number, number, number, number] = [1, 0, 0, 0];

function hiLo(group: Group, build: () => Object3D)
{
    const [low, high] = quietly(() =>
    {
        const low = new Group();
        low.add(...group.children);
        const high = build();
        group.add(low, high);

        return [low, high];
    });
    detail(low, high);
}

const rows = ROWS.map(radius =>
{
    const group = new Group();
    group.visible = false;
    scene.add(group);

    for (const x of radius.xs)
    {
        group.add(mesh({ geo: new BoxGeometry(0.8, 0.06, 0.62), material: 0x6B4A2E, x, y: GY + TABLE_H, z: radius.z, cast: true }));
        const leg = mesh({ geo: G.cyl, material: 0x4A3220, x, y: GY + TABLE_H / 2, z: radius.z, cast: true });
        leg.scale.set(0.08, TABLE_H, 0.08);
        group.add(leg);

        for (const scale2 of [-1, 1])
        {
            const stool = mesh({ geo: G.cyl, material: 0xC0392B, x, y: GY + 0.24, z: radius.z + scale2 * SEAT_D, cast: true });
            stool.scale.set(0.22, 0.48, 0.22);
            group.add(stool);
        }

        // a red parasol over each table, as at a tea house
        const pole = mesh({ geo: G.cyl, material: 0x6B4A2E, x: x + 0.3, y: GY + 1.05, z: radius.z, cast: true });
        pole.scale.set(0.035, 2.1, 0.035);
        group.add(pole);
        const shade = mesh({ geo: G.cone, material: 0xC0392B, x: x + 0.3, y: GY + 2.15, z: radius.z, cast: true });
        shade.scale.set(0.8, 0.32, 0.8);
        group.add(shade);
    }

    hiLo(group, () =>
    {
        const hi      = new Group();
        const second  = new Build();
        const snow    = new Build();
        const table   = teaTable(TABLE_H);
        const seat    = stool();
        const sh      = new Build();
        const parasol = wagasa({ height: 2.1, top: 2.15, radius: 0.8, rise: 0.32, snow: sh });

        for (const x of radius.xs)
        {
            second.addAll(table, at({ x, y: GY, z: radius.z }));

            for (const scale3 of [-1, 1])
            {
                second.addAll(seat, at({ x, y: GY, z: radius.z + scale3 * SEAT_D }));
            }

            second.addAll(parasol, at({ x: x + 0.3, y: GY, z: radius.z }));
            snow.addAll(sh, at({ x: x + 0.3, y: GY, z: radius.z }));
        }

        hi.add(second.mesh(), seasonLayer(snow.mesh({ cast: false }), SNOWY));

        return hi;
    });

    return { ...radius, g: group, built: false };
});

// ---------- the serving counter ----------
const pass = new Group();
pass.visible = false;
scene.add(pass);

{
    pass.add(mesh({ geo: new BoxGeometry(PASS.w, PASS.h - 0.05, PASS.d), material: 0x6B4A2E, x: PASS.x, y: GY + (PASS.h - 0.05) / 2, z: PASS.z, cast: true }));
    pass.add(mesh({ geo: new BoxGeometry(PASS.w + 0.1, 0.05, PASS.d + 0.08), material: 0x8A5A3B, x: PASS.x, y: GY + PASS.h - 0.025, z: PASS.z, cast: true }));
    // a red cloth along the front, and a bell to ring when an order's up
    pass.add(mesh({ geo: new BoxGeometry(PASS.w - 0.1, 0.3, 0.02), material: 0xC0392B, x: PASS.x, y: GY + PASS.h - 0.22, z: PASS.z + PASS.d / 2 + 0.011 }));
    const bell = mesh({ geo: G.sphere, material: 0xF2C14E, x: PASS.x + PASS.w / 2 - 0.12, y: GY + PASS.h, z: PASS.z - 0.12, cast: true });
    bell.scale.set(0.07, 0.06, 0.07);
    pass.add(bell);
    // High: framed panels on a plinth, a top with a lip, the cloth in three panels on a rod, and a desk bell
    hiLo(pass, () =>
    {
        const mesh2 = servingCounter({ width: PASS.w, depth: PASS.d, height: PASS.h, bell: [PASS.w / 2 - 0.12, -0.12] }).mesh();
        mesh2.position.set(PASS.x, GY, PASS.z);

        return mesh2;
    });
}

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
const trayGeo = new CylinderGeometry(0.32, 0.3, 0.03, 20);

function trayPos({ waiter, g: person, tray: holder }: WaiterView, i: number)
{
    const vector   = fwd(waiter.h);
    const spots    = TRAY_SPOTS[Math.min(CAPACITY.tray, Math.max(1, holder.totalCount))];
    const [sx, sz] = spots[Math.min(i, CAPACITY.tray - 1)] ?? [0, 0];
    const cx       = waiter.x + vector.x * (0.55 + sz);
    const cz       = waiter.z + vector.z * (0.55 + sz);

    return V(cx + vector.z * sx, person.position.y + 0.84, cz - vector.x * sx);
}

function hireWaiter(row: number)
{
    const waiter = hire(restaurant, row);
    const person = new Person(0x24476B, 'waiter');
    stand(person, waiter);
    scene.add(person);
    // Low: a plain disc. High: a lacquered tray with a rim (propsHall.ts). Both in the group the waiter moves about.
    const plain           = mesh({ geo: trayGeo, material: 0x8E2B2B, x: 0, y: 0, z: 0, cast: true });
    const [board, rimmed] = quietly(() => [new Group(), tray().mesh()]);
    board.add(plain, rimmed);
    person.add(board);
    detail(plain, rimmed);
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

    // the tray in both hands while it has plates on it, otherwise flat against their side
    if (carrying)
    {
        board.position.set(0, 0.82, 0.55);
        board.rotation.set(0, 0, 0);
    }
    else
    {
        board.position.set(-0.4, 0.55, 0);
        board.rotation.set(0, 0, Math.PI / 2);
        person.arms[0].rotation.x = 0;
    }

    holder.layout(waiter.h);
}

export function addTables(i: number): Object3D[]
{
    const radius = rows[i];
    radius.built = true;
    radius.g.visible = true;
    addSeats(restaurant, seatsInRow(i));

    if (!i)
    {
        pass.visible = true;
    }

    simulation.obstacles.boxes.garden = gardenBoxes();

    return [radius.g, ...(i ? [] : [pass]), hireWaiter(i)];
}

function gardenBoxes()
{
    const boxes: Box[] = [];

    if (pass.visible)
    {
        boxes.push({ x: PASS.x, z: PASS.z, hx: PASS.w / 2 + 0.3, hz: PASS.d / 2 + 0.3 });
    }

    for (const row of rows)
    {
        if (row.built)
        {
            boxes.push(...row.xs.map(x => ({ x, z: row.z, hx: 0.45, hz: SEAT_D + 0.3 })));
        }
    }

    return boxes;
}
