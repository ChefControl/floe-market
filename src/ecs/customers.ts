// The customers at the three counters: they come, queue, are served, pay and leave.
import type { Entity, World } from '../vendor/koota/index';
import { COUNTER_PLANS, type CounterName, type CounterPlan } from './counterPlan';
import { boostOf, type Mods } from './economy';
import type { Places } from './floorPlan';
import { addStock, Cargo, clearLanded, lastIn, moveGoods, retireStock, stockOf } from './goods';
import { between, wholeBetween, type Luck } from './luck';
import { CAPACITY, type Spot } from './marketPlan';
import { payInto } from './money';
import type { Player } from './player';
import { demandOf, starsFor } from './rating';
import type { Stores, Till, Tills } from './stores';
import { reviewMarket, takeIn, type Takings } from './takings';
import { updDrive, type GettingOut } from './traffic';
import type { Stride } from './walk';

const SERVE_EVERY = 0.16;
const SERVE       = { duration: 0.3, height: 0.6 };
const PAY         = { duration: 0.35, height: 1 };
const PAY_GAP     = 0.04;

// They look at what they've got for a moment before they pay.
const READY_TO_PAY = 0.2;

const WALKS  = 2.4;
const DRIVES = 5;

const GAVE_UP = 1;

export interface Customer extends Stride, Spot {
    drives:  boolean;
    want:    number;
    got:     number;
    hands:   Entity;
    // At their place in the queue right now.
    arrived: boolean;
    // Has reached the queue once. Patience runs from then until they're served.
    queued:  boolean;
    wait:    number;
    paying:  number;
    path:    Spot[];
    // Seconds the player has stood in their way, and whether they're stopped, by the player or by another driver.
    held:    number;
    stopped: boolean;
    out:     GettingOut | null;
}

export interface Counter {
    plan:   CounterPlan;
    stock:  Entity;
    till:   Till;
    price:  number;
    queue:  Customer[];
    // Seconds until the next customer, the next driver going by, and the next piece served.
    spawnT: number;
    passT:  number;
    serveT: number;
}

export interface Payment {
    customer: Customer;
    counter:  Counter;
    values:   readonly number[];
    // The bill for each value, or nothing where the till's top bill took it.
    bills:    readonly (Entity | null)[];
}

// What a view is told as it happens. A customer's looks come from the same luck as the rest, so they're drawn at once.
export interface CustomerWatch {
    came?:    (customer: Customer, counter: Counter) => void;
    paid?:    (payment: Payment) => void;
    left?:    (customer: Customer, stars: number | null) => void;
    gone?:    (customer: Customer) => void;
    honked?:  (customer: Customer) => void;
    blasted?: (customer: Customer) => void;
    shoved?:  (at: Spot) => void;
}

export interface Trade {
    world:    World;
    luck:     Luck;
    counters: Record<CounterName, Counter>;
    leaving:  Customer[];
    // The driver who has got out to shove the player. One at a time.
    shoving:  Customer | null;
    mods:     Mods;
    reviews:  number[];
    takings:  Takings;
    places:   Places;
    player:   Player;
    watch:    CustomerWatch;
}

export type Around = Pick<Trade, 'world' | 'luck' | 'mods' | 'reviews' | 'takings' | 'places' | 'player'>;

export function openTrade(around: Around, { stores, tills }: { stores: Stores; tills: Tills }): Trade
{
    const newCounter = (name: CounterName): Counter => ({
        plan: COUNTER_PLANS[name], stock: stores[name], till: tills[name], price: COUNTER_PLANS[name].price, queue: [], spawnT: 1, passT: 5, serveT: 0,
    });

    return {
        ...around, counters: { counter: newCounter('counter'), sled: newCounter('sled'), takeout: newCounter('takeout') },
        leaving:  [], shoving:  null, watch:    {},
    };
}

// While it's `calm`, during a scene, nobody new comes and nobody loses patience.
export function runTrade(trade: Trade, calm: boolean, dt: number)
{
    for (const counter of Object.values(trade.counters))
    {
        if (counter.till.open)
        {
            letIn(trade, counter, calm ? 0 : dt);
            queueUp({ trade, counter, calm }, dt);
            loseImpatient(trade, counter);
            serveFirst(trade, counter, dt);
            takePayment(trade, counter, dt);
        }
    }

    seeOff(trade, dt);
}

function letIn(trade: Trade, counter: Counter, dt: number)
{
    const { luck, mods, reviews } = trade;
    const { plan }                = counter;
    counter.spawnT -= dt;

    if (counter.spawnT <= 0 && counter.queue.length < plan.maxQueue + Math.floor(mods[plan.crowd] * plan.roomPerAd))
    {
        counter.spawnT = plan.spawnEvery * between(luck, 0.7, 1.3) / demandOf(reviews) / boostOf(mods, plan.crowd);
        counter.queue.push(welcome(trade, counter, { at: plan.from, want: wholeBetween(luck, plan.want[0], plan.want[1]) }));
    }

    if (plan.oncoming)
    {
        updPassBy(trade, counter, plan.oncoming, dt);
    }
}

// Now and then, a driver on the far lane going the other way. They don't stop.
function updPassBy(trade: Trade, counter: Counter, [from, to]: [Spot, Spot], dt: number)
{
    counter.passT -= dt;

    if (counter.passT <= 0)
    {
        counter.passT = between(trade.luck, 6, 16);
        const driver = welcome(trade, counter, { at: from, want: 0 });
        driver.h = facing(from, to);
        driver.path = [to];
        trade.leaving.push(driver);
    }
}

function welcome(trade: Trade, counter: Counter, { at, want }: { at: Spot; want: number })
{
    const { drivers, faces } = counter.plan;
    const customer: Customer = {
        x:       at.x, z:       at.z, h:       drivers ? faces : -Math.PI / 2, speed:   drivers ? DRIVES : WALKS, moving:  false, drives:  drivers,
        want, got:     0, hands:   addStock(trade.world, CAPACITY.customer), arrived: false, queued:  false, wait:    0, paying:  0, path:    [],
        held:    0, stopped: false, out:     null,
    };
    trade.watch.came?.(customer, counter);

    return customer;
}

const facing = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, to.z - from.z);

function queueUp({ trade, counter: { plan, queue }, calm }: { trade: Trade; counter: Counter; calm: boolean }, dt: number)
{
    for (const [i, customer] of queue.entries())
    {
        customer.arrived = updDrive(trade, customer, plan.place(i), dt);

        if (customer.arrived)
        {
            customer.h = i === 0 || plan.drivers ? plan.faces : facing(plan.place(i), plan.place(i - 1));
            customer.queued = true;
        }

        if (customer.queued && !calm)
        {
            customer.wait += dt;
        }
    }
}

const isCatching = ({ hands }: Customer) => stockOf(hands).inbound.length > 0;

// Out of patience, they pay for what they've got and leave without the rest.
function loseImpatient(trade: Trade, counter: Counter)
{
    const { queue, plan } = counter;

    for (let i = queue.length - 1; i >= 0; i--)
    {
        const customer = queue[i];

        if (customer.wait >= plan.patience && customer.got < customer.want && !isCatching(customer))
        {
            queue.splice(i, 1);
            pay(trade, counter, customer);
            leave(trade, { counter, customer, stars: GAVE_UP });
        }
    }
}

function serveFirst({ world }: Trade, counter: Counter, dt: number)
{
    const [customer] = counter.queue;

    if (!customer?.arrived || customer.got >= customer.want)
    {
        return;
    }

    counter.serveT -= dt;
    const goods = lastIn(counter.stock);

    if (counter.serveT <= 0 && goods !== null)
    {
        counter.serveT = SERVE_EVERY;
        moveGoods({ world, goods, to: customer.hands, toss: SERVE });
        customer.got++;
    }
}

function takePayment(trade: Trade, counter: Counter, dt: number)
{
    const [customer] = counter.queue;

    if (!customer || customer.got < customer.want || isCatching(customer))
    {
        return;
    }

    customer.paying += dt;

    if (customer.paying > READY_TO_PAY)
    {
        pay(trade, counter, customer);
        counter.queue.shift();
        leave(trade, { counter, customer, stars: starsFor(1 - customer.wait / counter.plan.patience) });
    }
}

function pay({ world, takings, places, watch }: Trade, counter: Counter, customer: Customer)
{
    const { landed, inbound } = stockOf(customer.hands);
    const prices              = landed.concat(inbound).map(goods => goods.get(Cargo)!.value ?? counter.price);
    const values              = takeIn(takings, prices, places.stage.n);
    const bills               = payInto({ world, cash: counter.till.cash, values, toss: PAY, gap: PAY_GAP });
    watch.paid?.({ customer, counter, values, bills });
}

// `stars` is their review, or nothing when it isn't their choice to go.
function leave(trade: Trade, { counter, customer, stars }: { counter: Counter; customer: Customer; stars: number | null })
{
    if (stars !== null)
    {
        reviewMarket(trade.reviews, stars, trade.places.stage.n);
    }

    customer.path = counter.plan.exit.slice();
    trade.leaving.push(customer);
    trade.watch.left?.(customer, stars);
}

function seeOff(trade: Trade, dt: number)
{
    const { leaving, watch } = trade;

    for (let i = leaving.length - 1; i >= 0; i--)
    {
        const customer = leaving[i];

        if (updDrive(trade, customer, customer.path[0], dt))
        {
            customer.path.shift();
        }

        if (!customer.path.length)
        {
            leaving.splice(i, 1);
            clearLanded(customer.hands);
            watch.gone?.(customer);
            retireStock(customer.hands);
        }
    }
}

// The market closes for good: everybody waiting pays for what they've got and goes.
export function closeCounters(trade: Trade)
{
    for (const counter of [trade.counters.counter, trade.counters.sled])
    {
        counter.till.open = false;

        for (const customer of counter.queue.splice(0))
        {
            pay(trade, counter, customer);
            leave(trade, { counter, customer, stars: null });
        }
    }
}
