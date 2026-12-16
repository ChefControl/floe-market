import { BoxGeometry, CylinderGeometry, Group, type Mesh, type Object3D, type Vector3 } from 'three';
import { animPerson, moveEnt, Person, type Walker } from './characters';
import { boost } from './economy';
import { fly, Holder } from './holder';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { servingCounter, stool, teaTable, tray, wagasa } from './propsHall';
import { groundY } from './layout';
import { G, mesh, scene } from './render';
import { owed, PASS, servingPass, sushi, take, type Diner } from './restaurant';
import { clink } from './sfx';
import { addStock, simulation } from './simulation';
import { fwd, V } from './util';
import { type Box } from './ecs/obstacles';

const GY = 0.02;

const ROWS = [
    { side: 1 as const, z: 19.9, xs: [4.5, 5.8, 7.1, 8.4] },
    { side: -1 as const, z: 21.0, xs: [-4.5, -5.8, -7.1, -8.4] },
];

const SEAT_D = 0.58;
const LANE_D = 1.15;

const TURN_X  = 3.6;
const TABLE_H = 0.72;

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
interface Waiter extends Walker {
    g: Person;

    row:   number;
    home:  Vector3;
    tray:  Holder;
    // The round tray: carried flat in front with plates on it, or tucked under an arm when empty.
    board: Object3D;
    state: 'home' | 'out';

    path:   { at: Vector3; d?: Diner }[];
    // Seconds since the first plate went on the tray.
    waited: number;
}
export const waiters: Waiter[] = [];

const SPEED = 4.5;

const TRAY    = 4;
const ON_TRAY = 0.6;
const LINGER  = 0.8;

const TRAY_SPOTS: [number, number][][] = [
    [], [[0, 0]], [[-0.12, 0], [0.12, 0]], [[-0.12, -0.08], [0.12, -0.08], [0, 0.12]],
    [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]],
];
const trayGeo = new CylinderGeometry(0.32, 0.3, 0.03, 20);

function trayPos(waiter: Waiter, i: number, count: number)
{
    const vector   = fwd(waiter.h);
    const [sx, sz] = TRAY_SPOTS[Math.min(TRAY, Math.max(1, count))][Math.min(i, TRAY - 1)] ?? [0, 0];
    const cx       = waiter.g.position.x + vector.x * (0.55 + sz);
    const cz       = waiter.g.position.z + vector.z * (0.55 + sz);

    return V(cx + vector.z * sx, waiter.g.position.y + 0.84, cz - vector.x * sx);
}

function hireWaiter(row: number)
{
    const home   = V(PASS.x + (row ? 0.5 : -0.5), 0, PASS.z + PASS.d / 2 + 0.55);
    const person = new Person(0x24476B, 'waiter');
    person.position.set(home.x, groundY({ point: home }), home.z);
    scene.add(person);
    // Low: a plain disc. High: a lacquered tray with a rim (propsHall.ts). Both in the group the waiter moves about.
    const plain           = mesh({ geo: trayGeo, material: 0x8E2B2B, x: 0, y: 0, z: 0, cast: true });
    const [board, rimmed] = quietly(() => [new Group(), tray().mesh()]);
    board.add(plain, rimmed);
    person.add(board);
    detail(plain, rimmed);
    const waiter: Waiter = {
        g:      person, row, h:      Math.PI, speed:  SPEED, moving: false, home, board,
        tray:   new Holder(i => trayPos(waiter, i, waiter.tray.totalCount), addStock(TRAY)), state:  'home', path:   [], waited: 0,
    };
    waiters.push(waiter);

    return person;
}

const rowOf  = (diner2: Diner) => (rows[0].xs.includes(diner2.seat.pos.x) ? 0 : 1);
const seated = (diner2: Diner) => diner2.state === 'wait' || diner2.state === 'eat';

const ROW_WAY = [[V(4.2, 0, 18.45), V(TURN_X, 0, 18.75)], [V(2.4, 0, PASS.z + 1.0), V(-TURN_X, 0, 18.7)]];

function trip(waiter: Waiter, stops: Diner[]): Waiter['path']
{
    const key                 = (diner2: Diner) => (rowOf(diner2) === waiter.row ? 0 : 1) * 1e4 + diner2.seat.via[1].z * 10 + Math.abs(diner2.seat.via[1].x);
    const out: Waiter['path'] = [];
    let row                   = -1;
    let lane: number | null   = null;

    for (const diner2 of [...stops].sort((first, second) => key(first) - key(second)))
    {
        const [turn, at] = diner2.seat.via;
        const radius     = rowOf(diner2);

        if (radius !== row)
        {
            // from the counter the whole way round; from the other row, out of its lane and straight across the path
            if (lane === null)
            {
                out.push(...ROW_WAY[radius].map(at => ({ at: at.clone() })));
            }
            else
            {
                out.push({ at: V(-turn.x, 0, lane) }, { at: ROW_WAY[radius][ROW_WAY[radius].length - 1].clone() });
            }

            row = radius;
            lane = null;
        }

        if (lane !== at.z)
        {
            if (lane !== null)
            {
                out.push({ at: V(turn.x, 0, lane) });
            }

            out.push({ at: turn.clone() });
            lane = at.z;
        }

        out.push({ at: at.clone(), d: diner2 });
    }

    return out;
}

function home(waiter: Waiter, from: Vector3): Waiter['path']
{
    const radius = from.x > 0 ? 0 : 1;
    const turn   = V(Math.sign(from.x) * TURN_X, 0, from.z);

    return [turn, ...[...ROW_WAY[radius]].reverse(), waiter.home].map(at => ({ at: at.clone() }));
}

function forMe(waiter: Waiter)
{
    const other = waiters.find(waiter2 => waiter2 !== waiter);

    return servingPass.items.filter(point =>
    {
        const diner2 = point.userData.diner as Diner;

        return seated(diner2) && (rowOf(diner2) === waiter.row || !other || other.state !== 'home');
    });
}

function updWaiter(waiter: Waiter, dt: number)
{
    waiter.speed = SPEED * Math.min(2, boost('crew')); // the kitchen crew upgrade covers the waiters too

    if (waiter.state === 'home')
    {
        moveEnt(waiter, waiter.home, dt);

        const placeWaiter = () =>
        {
            if (!waiter.moving)
            {
                waiter.h = Math.PI;
            }

            for (const point of waiter.moving ? [] : forMe(waiter))
            {
                if (!waiter.tray.hasRoom())
                {
                    break;
                }

                servingPass.takeThis(point);
                point.scale.setScalar(ON_TRAY);
                waiter.tray.receive({ mesh: point, dur: 0.3, arc: 0.4 });
            }

            servingPass.layout();

            if (waiter.tray.totalCount)
            {
                waiter.waited += dt;
            }

            // off as soon as the tray's full, or once nothing more for them has come out for a moment
            if (waiter.tray.items.length && !waiter.tray.incoming && (!waiter.tray.hasRoom() || waiter.waited > LINGER))
            {
                const stops = [...new Set(waiter.tray.items.map(mesh2 => mesh2.userData.diner as Diner))].filter(seated);
                waiter.state = 'out';
                waiter.path = trip(waiter, stops);
                waiter.waited = 0;
            }
        };

        placeWaiter();
    }
    else
    {
        const stop = waiter.path[0];

        const addWaiter = () =>
        {
            if (moveEnt(waiter, stop.at, dt))
            {
                waiter.path.shift();
                const diner2 = stop.d;

                if (diner2)
                {
                    const mine = seated(diner2) ? waiter.tray.items.filter(mesh2 => mesh2.userData.diner === diner2) : [];
                    mine.forEach((mesh2, i) =>
                    {
                        waiter.tray.takeThis(mesh2);
                        mesh2.scale.setScalar(1);
                        delete mesh2.userData.diner;
                        diner2.coming--;

                        // straight to a diner who's waiting; next to one who's still eating
                        if (diner2.state === 'wait' && !diner2.served.length)
                        {
                            take(diner2, mesh2);
                        }
                        else
                        {
                            diner2.served.push(mesh2);
                            fly({ object: mesh2, toFn: () => diner2.seat.ledge, dur: 0.3 + i * 0.08, arc: 0.5, done: () => clink(diner2.seat.ledge) });
                        }
                    });

                    if (!waiter.path.some(x => x.d))
                    {
                        waiter.path = home(waiter, stop.at);
                    } // last table: head back
                }

                if (!waiter.path.length)
                {
                    waiter.state = 'home';
                }
            }
        };

        addWaiter();
    }

    waiter.g.position.y = groundY({ point: waiter.g.position });
    waiter.g.rotation.y = waiter.h;
    const carrying = waiter.tray.totalCount > 0;
    animPerson({ person: waiter.g, moving: waiter.moving, dt, carrying });

    // the tray in both hands while it has plates on it, otherwise flat against their side
    if (carrying)
    {
        waiter.board.position.set(0, 0.82, 0.55);
        waiter.board.rotation.set(0, 0, 0);
    }
    else
    {
        waiter.board.position.set(-0.4, 0.55, 0);
        waiter.board.rotation.set(0, 0, Math.PI / 2);
        waiter.g.arms[0].rotation.x = 0;
    }

    waiter.tray.layout(waiter.h);
}

function rehome(point: Mesh)
{
    const diner2 = point.userData.diner as Diner | undefined;

    if (diner2 && seated(diner2))
    {
        return;
    }

    const next = sushi.diners.find(x => x.seat.garden && seated(x) && owed(x) > 0);

    if (next)
    {
        next.coming++;
        point.userData.diner = next;
    }
}

export function updGarden(dt: number)
{
    servingPass.items.forEach(rehome);

    for (const waiter of waiters)
    {
        waiter.tray.items.forEach(rehome);
        updWaiter(waiter, dt);
    }
}

export function addTables(i: number): Object3D[]
{
    const radius = rows[i];
    radius.built = true;
    radius.g.visible = true;
    const turn = radius.side * TURN_X;

    for (const x of radius.xs)
    {
        for (const scale2 of [-1, 1] as const)
        {
            const lane = radius.z + scale2 * LANE_D;
            sushi.seats.push({
                pos:    V(x, GY + 0.25, radius.z + scale2 * SEAT_D), h:      scale2 < 0 ? 0 : Math.PI, q:      -1,
                ledge:  V(x, GY + TABLE_H + 0.05, radius.z + scale2 * 0.14),
                via:    [V(turn, 0, lane), V(x, 0, lane)], diner:  null, garden: true,
            });
        }
    }

    if (!i)
    {
        pass.visible = true;
    }

    simulation.obstacles.boxes.garden = gardenBoxes();

    return [radius.g, ...(i ? [] : [pass]), hireWaiter(i)];
}

export const waiterPlates = () => waiters.reduce((total, waiter) => total + waiter.tray.totalCount, 0);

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
