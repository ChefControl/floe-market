// The garden's waiters: from the serving counter to the tables with a tray, and back.
import type { Entity } from '../vendor/koota/index';
import { boostOf } from './economy';
import { For, isSeated, owed, startPlate, type Diner } from './diners';
import { markFor } from './gardenOrders';
import { addStock, landedIn, moveGoods, placeIn, roomIn, stockOf, total, type Toss } from './goods';
import { CAPACITY, type Spot } from './marketPlan';
import type { Restaurant } from './restaurant';
import { ROW_WAY, TURN_X, waiterHome } from './restaurantPlan';
import { updWalk, type Stride } from './walk';

const SPEED   = 4.5;
const FASTEST = 2;
const LINGER  = 0.8;

const ONTO_TRAY: Toss = { duration: 0.3, height: 0.4 };

interface Stop {
    at:     Spot;
    diner?: Diner;
}

export interface Waiter extends Stride, Spot {
    // The row of tables that's theirs. They help with the other one while its waiter is out.
    row:    number;
    home:   Spot;
    tray:   Entity;
    state:  'home' | 'out';
    path:   Stop[];
    // Seconds since the first plate went on the tray.
    waited: number;
}

export function hireWaiter({ world, waiters }: Restaurant, row: number)
{
    const home           = waiterHome(row);
    const waiter: Waiter = { ...home, row, h: Math.PI, speed: SPEED, moving: false, home, tray: addStock(world, CAPACITY.tray), state: 'home', path: [], waited: 0 };
    waiters.push(waiter);

    return waiter;
}

export function workWaiters(restaurant: Restaurant, dt: number)
{
    findNewOwners(restaurant, restaurant.pass);

    for (const waiter of restaurant.waiters)
    {
        findNewOwners(restaurant, waiter.tray);
        // the kitchen crew upgrade covers the waiters too
        waiter.speed = SPEED * Math.min(FASTEST, boostOf(restaurant.mods, 'crew'));

        if (waiter.state === 'home')
        {
            waitAtCounter(restaurant, waiter, dt);
        }
        else
        {
            goRound(restaurant, waiter, dt);
        }
    }
}

const ownerOf = (plate: Entity) => plate.get(For)!.diner!;

// A plate whose diner has left goes to somebody else who still wants one.
function findNewOwners({ diners }: Restaurant, stock: Entity)
{
    for (const plate of stockOf(stock).landed)
    {
        const next = isSeated(ownerOf(plate)) ? undefined : diners.find(diner => diner.seat.row !== null && isSeated(diner) && owed(diner) > 0);

        if (next)
        {
            plate.remove(For);
            markFor(plate, next);
        }
    }
}

function waitAtCounter(restaurant: Restaurant, waiter: Waiter, dt: number)
{
    const { tray } = waiter;
    updWalk(waiter, waiter, waiter.home, dt);

    if (!waiter.moving)
    {
        waiter.h = Math.PI;
        loadTray(restaurant, waiter);
    }

    if (total(tray))
    {
        waiter.waited += dt;
    }

    // off as soon as the tray's full, or once nothing more for them has come out for a moment
    if (landedIn(tray) && landedIn(tray) === total(tray) && (roomIn(tray) <= 0 || waiter.waited > LINGER))
    {
        waiter.state = 'out';
        waiter.path = planTrip(waiter);
        waiter.waited = 0;
    }
}

function loadTray({ world, pass, waiters }: Restaurant, waiter: Waiter)
{
    const other = waiters.find(each => each !== waiter);

    for (const plate of stockOf(pass).landed.slice())
    {
        const diner  = ownerOf(plate);
        const isMine = isSeated(diner) && (diner.seat.row === waiter.row || !other || other.state !== 'home');

        if (isMine && roomIn(waiter.tray) > 0)
        {
            moveGoods({ world, goods: plate, to: waiter.tray, toss: ONTO_TRAY });
        }
    }
}

function dinersOn(tray: Entity)
{
    const diners = new Set<Diner>();

    for (const plate of stockOf(tray).landed)
    {
        if (isSeated(ownerOf(plate)))
        {
            diners.add(ownerOf(plate));
        }
    }

    return [...diners];
}

const OTHER_ROW = 1e4;

// Their own row first, then lane by lane, from the path outwards.
function orderOn({ row }: Waiter, { seat }: Diner)
{
    const { x, z } = seat.via[1];

    return (seat.row === row ? 0 : OTHER_ROW) + z * 10 + Math.abs(x);
}

function planTrip(waiter: Waiter)
{
    const stops: Stop[]     = [];
    let row: number | null  = null;
    let lane: number | null = null;

    for (const diner of dinersOn(waiter.tray).sort((first, second) => orderOn(waiter, first) - orderOn(waiter, second)))
    {
        const [turn, at] = diner.seat.via;

        if (diner.seat.row !== row)
        {
            row = diner.seat.row!;
            stops.push(...wayToRow(row, turn, lane));
            lane = null;
        }

        if (lane !== at.z)
        {
            stops.push(...(lane === null ? [] : [{ at: { x: turn.x, z: lane } }]), { at: turn });
            lane = at.z;
        }

        stops.push({ at, diner });
    }

    return stops;
}

// From the counter the whole way round. From the other row, out of its lane and straight across the path.
function wayToRow(row: number, turn: Spot, lane: number | null): Stop[]
{
    const way = ROW_WAY[row];

    return lane === null ? way.map(at => ({ at })) : [{ at: { x: -turn.x, z: lane } }, { at: way[way.length - 1] }];
}

function wayHome({ home }: Waiter, from: Spot): Stop[]
{
    const way = ROW_WAY[from.x > 0 ? 0 : 1].slice().reverse();

    return [{ x: Math.sign(from.x) * TURN_X, z: from.z }, ...way, home].map(at => ({ at }));
}

function goRound(restaurant: Restaurant, waiter: Waiter, dt: number)
{
    const [{ at, diner }] = waiter.path;

    if (!updWalk(waiter, waiter, at, dt))
    {
        return;
    }

    waiter.path.shift();

    if (diner)
    {
        servePlates(restaurant, waiter, diner);

        if (!waiter.path.some(stop => stop.diner))
        {
            waiter.path = wayHome(waiter, at);
        }
    }

    if (!waiter.path.length)
    {
        waiter.state = 'home';
    }
}

function servePlates(restaurant: Restaurant, { tray }: Waiter, diner: Diner)
{
    let i = 0;

    for (const plate of isSeated(diner) ? stockOf(tray).landed.slice() : [])
    {
        if (ownerOf(plate) === diner)
        {
            plate.remove(For);
            diner.coming--;
            serve(restaurant, { diner, plate, i: i++ });
        }
    }
}

// Straight to a diner who's waiting. Next to the plate of one who's still eating.
function serve(restaurant: Restaurant, { diner, plate, i }: { diner: Diner; plate: Entity; i: number })
{
    const isFree = diner.state === 'wait' && !landedIn(diner.table);
    placeIn(plate, diner.table);

    if (isFree)
    {
        startPlate(restaurant, diner, plate);
    }
    else
    {
        restaurant.watch.brought?.(diner, plate, i);
    }
}
