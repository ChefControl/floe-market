// The restaurant's diners: they come in, sit, take plates, eat, pay at the register and go home.
import { trait, type Entity } from '../vendor/koota/index';
import { boostOf } from './economy';
import { addStock, Cargo, landedIn, removeGoods, retireStock, stockOf } from './goods';
import { between, wholeBetween } from './luck';
import { CAPACITY, type Spot } from './marketPlan';
import { payInto, valueOf } from './money';
import { demandOf, starsFor } from './rating';
import type { Restaurant } from './restaurant';
import { EAT, ENTRANCE, GARDEN, GATE, HOME, PATIENCE, SPAWN_EVERY, STREET, type SeatPlan } from './restaurantPlan';
import { reviewMarket, takeIn } from './takings';
import { updWalk, type Stride } from './walk';

const WALKS   = 2.4;
const GAVE_UP = 1;

const PAY     = { duration: 0.6, height: 1.6 };
const PAY_GAP = 0.05;

export interface Seat extends SeatPlan {
    diner: Diner | null;
}

export interface Diner extends Stride, Spot {
    seat:   Seat;
    state:  'walk' | 'wait' | 'eat' | 'leave';
    want:   number;
    // Prices of the plates eaten so far, paid on the way out.
    bill:   number[];
    // Seconds they've waited with nothing on its way to them.
    wait:   number;
    // Seconds left of the plate they're eating.
    t:      number;
    path:   Spot[];
    // Their plates: the one they're eating, then any a waiter has put down next to it.
    table:  Entity;
    // How many are made for them and on their way out.
    coming: number;
}

// Whose plate it is, from the chef to the garden table.
export const For = trait(() => ({ diner: null as Diner | null }));

export interface MealPayment {
    diner:  Diner;
    values: readonly number[];
    bills:  readonly (Entity | null)[];
}

// What a view is told as it happens.
export interface DinerWatch {
    came?:    (diner: Diner) => void;
    started?: (diner: Diner, plate: Entity) => void;
    // A plate a waiter has put down next to the one they're eating: the first of this visit, the second...
    brought?: (diner: Diner, plate: Entity, i: number) => void;
    ate?:     (diner: Diner, plate: Entity) => void;
    paid?:    (payment: MealPayment) => void;
    left?:    (diner: Diner, stars: number) => void;
    gone?:    (diner: Diner) => void;
}

export function addSeats({ seats }: Restaurant, plans: SeatPlan[])
{
    for (const plan of plans)
    {
        seats.push({ ...plan, diner: null });
    }
}

export const isSeated = ({ state }: Diner) => state === 'wait' || state === 'eat';

// Plates they still want that nobody has made yet.
export const owed = ({ want, bill, table, coming }: Diner) => want - bill.length - landedIn(table) - coming;

export function welcomeDiners(restaurant: Restaurant, dt: number)
{
    const { luck, reviews, mods } = restaurant;
    restaurant.spawnT -= dt;

    if (restaurant.spawnT <= 0)
    {
        restaurant.spawnT = SPAWN_EVERY * between(luck, 0.7, 1.3) / demandOf(reviews) / boostOf(mods, 'promo');
        welcome(restaurant);
    }
}

function welcome({ world, luck, seats, diners, watch }: Restaurant)
{
    const free = seats.filter(seat => !seat.diner);

    if (!free.length)
    {
        return;
    }

    const seat         = free[wholeBetween(luck, 0, free.length - 1)];
    const diner: Diner = {
        ...STREET, h: Math.PI, speed: WALKS, moving: false, seat, state: 'walk', want: 0, bill: [], wait: 0, t: 0, path: wayIn(seat), table: addStock(world, CAPACITY.table), coming: 0,
    };
    seat.diner = diner;
    diners.push(diner);
    // their looks come from the same luck, before how much they want
    watch.came?.(diner);
    diner.want = wholeBetween(luck, 1, 3);
}

const wayIn  = ({ pos, via, row }: Seat): Spot[] => [GARDEN, ...(row === null ? [GATE, ENTRANCE] : []), ...via, { x: pos.x, z: pos.z }];
const wayOut = ({ via, row }: Seat): Spot[] => [...via.slice().reverse(), ...(row === null ? [ENTRANCE, GATE] : []), ...HOME];

export function serveDiners(restaurant: Restaurant, dt: number)
{
    for (const diner of restaurant.diners.slice())
    {
        serve(restaurant, diner, dt);
    }
}

function serve(restaurant: Restaurant, diner: Diner, dt: number)
{
    if (!isSeated(diner))
    {
        walk(restaurant, diner, dt);

        return;
    }

    const [served] = stockOf(diner.table).landed;

    if (diner.state === 'wait' && served !== undefined)
    {
        startPlate(restaurant, diner, served);
    }

    if (diner.state === 'wait')
    {
        waitForPlate(restaurant, diner, dt);
    }
    else
    {
        eat(restaurant, diner, dt);
    }
}

function walk(restaurant: Restaurant, diner: Diner, dt: number)
{
    if (updWalk(diner, diner, diner.path[0], dt))
    {
        diner.path.shift();
    }

    if (diner.path.length)
    {
        return;
    }

    if (diner.state === 'walk')
    {
        sit(diner);
    }
    else
    {
        goHome(restaurant, diner);
    }
}

function sit(diner: Diner)
{
    const { pos, h: heading } = diner.seat;
    diner.state = 'wait';
    diner.moving = false;
    diner.x = pos.x;
    diner.z = pos.z;
    diner.h = heading;
}

function goHome({ diners, watch }: Restaurant, diner: Diner)
{
    diners.splice(diners.indexOf(diner), 1);
    watch.gone?.(diner);
    retireStock(diner.table);
}

// Once their plates are made, the wait's over as far as they're concerned: the waiter is only bringing them.
function waitForPlate(restaurant: Restaurant, diner: Diner, dt: number)
{
    if (!diner.coming)
    {
        diner.wait += dt;
    }

    if (diner.wait >= PATIENCE)
    {
        leave(restaurant, diner, GAVE_UP);
    }
}

export function startPlate({ watch }: Restaurant, diner: Diner, plate: Entity)
{
    diner.state = 'eat';
    diner.t = EAT;
    watch.started?.(diner, plate);
}

function eat(restaurant: Restaurant, diner: Diner, dt: number)
{
    diner.t -= dt;

    if (diner.t > 0)
    {
        return;
    }

    const [plate] = stockOf(diner.table).landed;
    diner.bill.push(valueOf(plate.get(Cargo)!));
    restaurant.watch.ate?.(diner, plate);
    removeGoods(plate);

    if (diner.bill.length < diner.want)
    {
        diner.state = 'wait';
    }
    else
    {
        leave(restaurant, diner, starsFor(1 - diner.wait / PATIENCE));
    }
}

function leave(restaurant: Restaurant, diner: Diner, stars: number)
{
    const { reviews, places, watch } = restaurant;
    diner.state = 'leave';
    diner.seat.diner = null;
    payBill(restaurant, diner);
    reviewMarket(reviews, stars, places.stage.n);
    diner.bill = [];
    diner.path = wayOut(diner.seat);
    watch.left?.(diner, stars);
}

// A bill for each plate (in stage 3, only what Mr. Fugu's rent leaves of them).
function payBill({ world, takings, places, register, watch }: Restaurant, diner: Diner)
{
    const values = takeIn(takings, diner.bill, places.stage.n);

    if (values.length)
    {
        const bills = payInto({ world, cash: register.cash, values, toss: PAY, gap: PAY_GAP });
        watch.paid?.({ diner, values, bills });
    }
}
