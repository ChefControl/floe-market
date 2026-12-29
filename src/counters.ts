// Draws the customers at the counters and on the roads. What they do is decided in src/ecs/customers.ts and traffic.ts.
import { Sprite, SpriteMaterial, type Group } from 'three';
import { showBills } from './bills';
import { drawBubble, moodMat, newMoodSprite, patienceStep } from './bubble';
import { animPerson, makeSled, newSeaCustomer, Person } from './characters';
import { COUNTERS, type Counter } from './counterService';
import { type Counter as Trading, type Customer, type Payment } from './ecs/customers';
import { howFarOut, SEAT_Z, SHOVE_AT, type GettingOut } from './ecs/traffic';
import { glint } from './fx';
import { carrySlot, Holder } from './holder';
import { groundY } from './layout';
import { colourBehind } from './parkas';
import { player } from './player';
import { canvasTex, scene, type CanvasTex } from './render';
import { comesFromTheSea } from './seaCustomer';
import { boop, honk, review, till } from './sfx';
import { simulation } from './simulation';
import { popStars, popText } from './ui';
import { Expression, type Feeling } from './moods';
import { FY, money, V } from './util';
import { crowd, type Style } from './wardrobe';

export { type Counter, C1, SLED, TAKEOUT, COUNTERS, showSled, showTakeout } from './counterService';

const SEAT_Y = 0.28;

// When a customer further back starts to show it, as a share of their patience.
const FED_UP_AT = 0.5;
const ANGRY_AT  = 0.25;

// And a driver, after this many seconds held up.
const HELD_UP_AFTER = 1.2;
const FUMING_AFTER  = 2.5;

export interface CustomerView {
    customer: Customer;
    counter:  Counter;
    g:        Group;
    hands:    Holder;
    bubble:   Sprite;
    paper:    CanvasTex;
    // What the bubble shows now, so it's only redrawn when that changes.
    drawn:    number;
    mood:     Sprite;
    // The one in the sled, who may get out.
    driver:   Person | null;
    // The sled's colour, if they have one.
    paint:    number | undefined;
    // What they were doing out there when last drawn.
    step:     GettingOut['step'] | null;
    face:     Expression;
}

const { trade } = simulation;
const views     = new Map<Customer, CustomerView>();
let onFoot      = 0;

export const viewOf = (customer: Customer) => views.get(customer)!;

const spotOf = ({ x, z }: Customer, y = 0) => V(x, y, z);

const counterOf = (trading: Trading) => COUNTERS.find(counter => counter.trading === trading)!;

Object.assign(trade.watch, {
    came: (customer: Customer, trading: Trading) =>
    {
        views.set(customer, newView(customer, counterOf(trading)));
    },
    paid: showPayment,
    left: (customer: Customer, stars: number | null) =>
    {
        if (stars !== null)
        {
            popStars(stars, spotOf(customer));
            review(stars, spotOf(customer));
        }
    },
    gone:    takeAway,
    honked:  (customer: Customer) => honk({ at: spotOf(customer) }),
    blasted: (customer: Customer) => honk({ at: spotOf(customer), cross: true }),
    shoved:  () =>
    {
        boop(player.g.position);
        popText('Boop!', player.g.position);
    },
} satisfies typeof trade.watch);

function newView(customer: Customer, counter: Counter): CustomerView
{
    const { drives, want }    = customer;
    const { g: group, paint } = dressed(customer, lastInLine(counter));
    group.position.set(customer.x, 0, customer.z);
    scene.add(group);
    const paper  = canvasTex(128, 128, (context, width, height) => drawBubble({ context, width, height, count: want, left: 1, icon: counter.icon }));
    const bubble = new Sprite(new SpriteMaterial({ map: paper.tex, depthTest: false }));
    bubble.scale.set(0.8, 0.8, 1);
    bubble.position.set(0, drives ? 2.0 : 1.75, 0);
    bubble.renderOrder = 5;
    bubble.visible = false;
    const mood = newMoodSprite(moodHeight(customer));
    group.add(bubble, mood);
    const hands = new Holder(drives ? i => onBackSeat(customer, i) : i => carrySlot(group, customer.h, i), customer.hands);

    return { customer, counter, g: group, hands, bubble, paper, drawn: -1, mood, driver: drives ? driverOf(group) : null, paint, step: null, face: new Expression() };
}

// They come before they join the queue, so its last customer is the one they'll stand behind.
function lastInLine({ trading: { queue } }: Counter)
{
    const last = queue[queue.length - 1];

    return views.get(last);
}

// On foot or in a sled, never in the colours or the hat of the one in front.
function dressed({ drives }: Customer, front: CustomerView | undefined)
{
    const ahead = front && (front.driver ?? front.g as Person);
    const paint = drives ? colourBehind(front?.paint, Math.random()) : undefined;
    const coat  = colourBehind(ahead?.color, Math.random());
    const style = { ...crowd(ahead?.style), hasMoods: true };

    return { g: paint === undefined ? walker(coat, style) : makeSled(paint, coat, style), paint };
}

function walker(coat: number, style: Style)
{
    onFoot++;

    return comesFromTheSea(onFoot) ? newSeaCustomer(coat, style) : new Person(coat, 'parka', style);
}

const moodHeight = ({ drives }: Customer) => (drives ? 1.75 : 1.55);

const driverOf = (sled: Group) => sled.children.find((object): object is Person => object instanceof Person)!;

// Behind the driver, whichever way the sled is facing.
const onBackSeat = ({ x, z, h: heading }: Customer, i: number) =>
    V(x + (i % 2 - 0.5) * 0.36, 0.66 + Math.floor(i / 2) * 0.105, z - Math.cos(heading) * 0.52);

function showPayment({ customer, counter: trading, values, bills }: Payment)
{
    const { cash, cashPos } = counterOf(trading);
    showBills({ cash, values, bills, from: spotOf(customer, 1) });

    if (values.length)
    {
        popText('+' + money(values.reduce((total, value) => total + value, 0)), cashPos);
        till(cashPos);
        glint(V(cashPos.x, FY + 0.5, cashPos.z));
    }
}

function takeAway(customer: Customer)
{
    const { g: group, hands, paper, bubble } = viewOf(customer);
    scene.remove(group);
    hands.forget();
    paper.tex.dispose();
    bubble.material.dispose();
    views.delete(customer);
}

export function drawCustomers(dt: number)
{
    for (const customer of trade.leaving)
    {
        drawCustomer(viewOf(customer), -1, dt);
    }

    for (const { queue } of Object.values(trade.counters))
    {
        for (const [i, customer] of queue.entries())
        {
            drawCustomer(viewOf(customer), i, dt);
        }
    }
}

// `place` is where they are in the queue, or -1 once they've left it.
function drawCustomer(view: CustomerView, place: number, dt: number)
{
    const { customer, g: group, hands, driver } = view;
    group.position.set(customer.x, 0, customer.z);
    group.rotation.y = customer.h;

    if (driver)
    {
        hands.layout(0);
        drawDriver(view, driver, dt);
    }
    else
    {
        animPerson({ person: group as Person, moving: customer.moving, dt, carrying: hands.totalCount > 0 });
        hands.layout(customer.h);
    }

    showOrder(view, place);
    showMood(view, place);

    if (view.face.update(feelingOf(view, place), dt))
    {
        (driver ?? group as Person).showFace(view.face.look);
    }
}

function feelingOf(view: CustomerView, place: number): Feeling
{
    const { customer } = view;

    if (place < 0)
    {
        return customer.got > 0 ? 'served' : 'letDown';
    }

    if (moodOf(view, place))
    {
        return 'impatient';
    }

    if (!customer.queued)
    {
        return 'calm';
    }

    return patienceLeft(view) < FED_UP_AT ? 'impatient' : 'waiting';
}

const patienceLeft = ({ customer, counter }: CustomerView) => 1 - customer.wait / counter.trading.plan.patience;

function showOrder(view: CustomerView, place: number)
{
    const { customer, counter, bubble, paper } = view;
    const wanting                              = customer.want - customer.got;
    bubble.visible = place === 0 && customer.arrived && wanting > 0;
    const left = patienceLeft(view);
    const key  = wanting * 100 + patienceStep(left);

    if (bubble.visible && key !== view.drawn)
    {
        view.drawn = key;
        drawBubble({ context: paper.ctx, width: 128, height: 128, count: wanting, left, icon: counter.icon });
        paper.tex.needsUpdate = true;
    }
}

function showMood(view: CustomerView, place: number)
{
    const { mood } = view;
    const feeling  = moodOf(view, place);
    mood.visible = feeling !== null;

    if (feeling)
    {
        mood.material = moodMat(feeling);
    }
}

function moodOf(view: CustomerView, place: number)
{
    const { out, held, queued } = view.customer;

    if (out)
    {
        return 'angry';
    }

    if (held)
    {
        return feelingAt({ angry: held > FUMING_AFTER, bothered: held > HELD_UP_AFTER });
    }

    const left = patienceLeft(view);

    return place > 0 && queued ? feelingAt({ angry: left < ANGRY_AT, bothered: left < FED_UP_AT }) : null;
}

function feelingAt({ angry, bothered }: { angry: boolean; bothered: boolean })
{
    if (angry)
    {
        return 'angry';
    }

    return bothered ? 'meh' : null;
}

function drawDriver(view: CustomerView, driver: Person, dt: number)
{
    const { out } = view.customer;

    if (out)
    {
        drawOutside(view, driver, out);
        updLimbs(view, driver, out, dt);
    }
    else if (view.step)
    {
        sitDown(view, driver);
    }

    view.step = out && out.step;
}

// Somewhere beside their sled, measured from it because they're part of its model.
function drawOutside({ customer, g: group, mood }: CustomerView, driver: Person, out: GettingOut)
{
    const far    = howFarOut(out);
    const cosine = Math.cos(customer.h);
    const sine   = Math.sin(customer.h);
    const dx     = out.x - customer.x;
    const dz     = out.z - customer.z;
    const ground = groundY({ point: far < 1 ? out.door : out }) - group.position.y;
    driver.position.set(dx * cosine - dz * sine, SEAT_Y + (ground - SEAT_Y) * far + Math.sin(Math.PI * far) * 0.25, dx * sine + dz * cosine);
    driver.rotation.y = out.h - customer.h;
    driver.scale.setScalar((0.85 + 0.15 * far) * driver.style.height);
    mood.position.set(driver.position.x, driver.position.y + 1.55 * driver.style.height, driver.position.z);
}

function updLimbs({ step: last }: CustomerView, driver: Person, { step, t: seconds, moving }: GettingOut, dt: number)
{
    if (last === 'walk' || last === 'back')
    {
        // once more as they stop, which puts their legs straight
        animPerson({ person: driver, moving, dt, carrying: false });
    }
    else if (step === 'shove')
    {
        // arms back, then out
        const share = seconds / SHOVE_AT;
        driver.arms[0].rotation.x = driver.arms[1].rotation.x = share < 1 ? 0.5 * share : -1.6;
    }
}

function sitDown({ customer, mood }: CustomerView, driver: Person)
{
    driver.position.set(0, SEAT_Y, SEAT_Z);
    driver.rotation.y = 0;
    driver.scale.setScalar(0.85 * driver.style.height);
    driver.legs.forEach(leg =>
    {
        leg.rotation.x = 0;
    });
    driver.arms.forEach(arm =>
    {
        arm.rotation.x = -1.1;
    });
    mood.position.set(0, moodHeight(customer), 0);
}
