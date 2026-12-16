import { Object3D, Vector3 } from 'three';
import { moodMat } from './bubble';
import { animPerson, moveEnt, Person, type Walker } from './characters';
import { boost, mods } from './economy';
import { level } from './layout';
import { boop as hop, facePlayer, player } from './player';
import { demand, starsFor } from './rating';
import { boop, honk } from './sfx';
import { scene } from './render';
import { popText } from './ui';
import { rand, type XZ } from './util';
import { ROAD1_X, ROAD2_X, ROAD_HALF } from './world';
import { AHEAD, BLASTS_TIME_THRESHOLD, BOOP_AT, C1, COUNTERS, DRIVE_CUSTOMER_HELD_THRESHOLD, DRIVE_CUSTOMER_HELD_THRESHOLD_2, DRIVE_CUSTOMER_HELD_THRESHOLD_3, DRIVE_WAS_THRESHOLD, GET_OUT_OUT2_T_THRESHOLD, GET_OUT_OUT2_T_THRESHOLD_2, GET_OUT_THRESHOLD, GOING_THRESHOLD, SEAT_Y, SEAT_Z, SLED, UPD_COUNTER_CUSTOMER2_PAY_T_THRESHOLD, UPD_COUNTER_LEFT_THRESHOLD, UPD_COUNTER_LEFT_THRESHOLD_2, ahead, depart, drivers, hopOut, leaving, onSled, passBy, pay, showOrder, spawnCustomer, standAt, type Counter, type Customer } from './counterService';
import { simulation } from './simulation';

export { type Customer, type Counter, C1, SLED, TAKEOUT, COUNTERS, repriceFish, openSled, openTakeout, shutSledWindow, leaving } from './counterService';

function drive(customer: Customer, tgt: XZ, dt: number)
{
    if (customer.out)
    {
        getOut(customer, customer.out, dt);
        customer.stopped = true;
        customer.moving = false;

        return false;
    }

    const going = customer.isSled && Math.hypot(tgt.x - customer.g.position.x, tgt.z - customer.g.position.z) > GOING_THRESHOLD;
    // (not the player down in the cellar, under the road)
    const byPlayer = going && !level.down && ahead({ customer, tgt, point: player.g.position, reach: AHEAD });
    customer.stopped = byPlayer || (going && drivers().some(customer2 => customer2 !== customer && customer2.stopped && ahead({ customer, tgt, point: customer2.g.position, reach: 2.8 })));

    if (!byPlayer)
    {
        if (customer.held)
        {
            customer.mood.visible = false;
        }

        customer.held = 0;
    }
    else
    {
        const was = customer.held;
        customer.held += dt;

        const applyCustomer = () =>
        {
            if (was < DRIVE_WAS_THRESHOLD && customer.held >= DRIVE_CUSTOMER_HELD_THRESHOLD)
            {
                honk({ at: customer.g.position });
            }

            // past 2.5 seconds, a long angry blast every 2.2
            const blasts = (time: number) => (time < BLASTS_TIME_THRESHOLD ? 0 : 1 + Math.floor((time - 2.5) / 2.2));

            if (blasts(customer.held) > blasts(was))
            {
                honk({ at: customer.g.position, cross: true });
            }

            customer.mood.visible = customer.held > DRIVE_CUSTOMER_HELD_THRESHOLD_2;

            if (customer.mood.visible)
            {
                customer.mood.material = moodMat(customer.held > DRIVE_CUSTOMER_HELD_THRESHOLD_3 ? 'angry' : 'meh');
            }

            if (customer.held >= BOOP_AT && !booping)
            {
                customer.out = outOfSeat(customer);
            }
        };

        applyCustomer();
    }

    if (customer.stopped)
    {
        customer.moving = false;

        return false;
    }

    return moveEnt(customer, tgt, dt);
}

let booping: Customer | null = null;

export interface Out {

    d:    Person;
    w:    Walker;
    step: 'out' | 'walk' | 'shove' | 'back' | 'in';
    t:    number;

    door:  Vector3;
    roadX: number;
}

function outOfSeat(customer: Customer): Out
{
    booping = customer;
    const person = customer.g.children.find((object): object is Person => object instanceof Person)!;
    // out on the side the player's on
    const point          = customer.g.position;
    const position2      = player.g.position;
    const side           = (position2.x - point.x) * Math.cos(customer.h) - (position2.z - point.z) * Math.sin(customer.h) < 0 ? -1 : 1;
    const walker: Walker = { g: new Object3D(), h: customer.h, speed: 3, moving: false };
    walker.g.position.copy(onSled(customer, 0, SEAT_Z));
    const roadX = Math.abs(point.x - ROAD1_X) < Math.abs(point.x - ROAD2_X) ? ROAD1_X : ROAD2_X;

    return { d: person, w: walker, step: 'out', t: 0, door: onSled(customer, side * 0.85, SEAT_Z), roadX };
}

function getOut(customer: Customer, out2: Out, dt: number)
{
    const position2 = player.g.position;
    out2.t += dt;

    if (out2.step === 'out')
    {
        hopOut(customer, out2, Math.min(1, out2.t / 0.3));

        const applyOut2 = () =>
        {
            if (out2.t >= GET_OUT_OUT2_T_THRESHOLD)
            {
                out2.step = 'walk';
                out2.t = 0;
            }
        };

        applyOut2();
    }
    else if (out2.step === 'walk')
    {
        if (Math.abs(position2.x - out2.roadX) > ROAD_HALF + 0.2 || player.hopping)
        {
            out2.step = 'back';

            return;
        }

        const applyPosition2 = () =>
        {
            const at       = out2.w.g.position;
            const distance = Math.max(0.01, Math.hypot(position2.x - at.x, position2.z - at.z));
            const near     = moveEnt(out2.w, { x: position2.x + (at.x - position2.x) / distance * 0.55, z: position2.z + (at.z - position2.z) / distance * 0.55 }, dt);
            animPerson({ person: out2.d, moving: out2.w.moving, dt, carrying: false });
            standAt(customer, out2);

            if (near)
            {
                out2.step = 'shove';
                out2.t = 0;
                out2.w.h = Math.atan2(position2.x - at.x, position2.z - at.z);
                standAt(customer, out2);
            }
        };

        applyPosition2();
    }
    else if (out2.step === 'shove')
    {
    // arms back, then out
        const placeOut2 = () =>
        {
            const factor = out2.t / 0.2;
            out2.d.arms.forEach(group =>
            {
                group.rotation.x = factor < 1 ? 0.5 * factor : -1.6;
            });

            if (factor >= 1 && out2.t - dt < GET_OUT_THRESHOLD)
            {
                const side = Math.sign(position2.x - out2.roadX) || Math.sign(position2.x - out2.w.g.position.x) || -1;
                facePlayer(Math.atan2(out2.w.g.position.x - position2.x, out2.w.g.position.z - position2.z));
                hop({ x: out2.roadX + side * (ROAD_HALF + 0.5), z: position2.z });
                boop(position2);
                popText('Boop!', position2);
            }

            if (out2.t >= GET_OUT_OUT2_T_THRESHOLD_2)
            {
                out2.step = 'back';
                out2.t = 0;
            }
        };

        placeOut2();
    }
    else if (out2.step === 'back')
    {
        const applyThere = () =>
        {
            const there = moveEnt(out2.w, out2.door, dt);
            animPerson({ person: out2.d, moving: out2.w.moving, dt, carrying: false });
            standAt(customer, out2);

            if (there)
            {
                out2.step = 'in';
                out2.t = 0;
            }
        };

        applyThere();
    }
    else
    {
        const moveCustomer = () =>
        {
            hopOut(customer, out2, Math.max(0, 1 - out2.t / 0.3));

            if (out2.t >= GET_OUT_OUT2_T_THRESHOLD)
            {
                out2.d.position.set(0, SEAT_Y, SEAT_Z);
                out2.d.rotation.y = 0;
                out2.d.legs.forEach(group =>
                {
                    group.rotation.x = 0;
                });
                out2.d.arms.forEach(group =>
                {
                    group.rotation.x = -1.1;
                });
                customer.mood.position.set(0, 1.75, 0);
                customer.mood.visible = false;
                customer.out = null;
                customer.held = 0;
                booping = null;
            }
        };

        moveCustomer();
    }
}

const facing      = (from: XZ, to: XZ) => Math.atan2(to.x - from.x, to.z - from.z);
export const calm = { on: false };

export function updCounter(counter: Counter, dt: number)
{
    if (!counter.enabled)
    {
        return;
    }

    if (!calm.on)
    {
        counter.spawnT -= dt;
    }

    // marketing brings customers in faster and lets the queue grow longer
    advanceCounter();

    const customer2 = counter.queue[0];

    if (customer2 && customer2.arrived && customer2.got < customer2.want)
    {
        counter.serveT -= dt;

        if (counter.serveT <= 0 && counter.stock.items.length)
        {
            counter.serveT = 0.16;
            customer2.hands.receive({ mesh: counter.stock.take()!, dur: 0.3, arc: 0.6 });
            customer2.got++;
        }
    }

    if (customer2 && customer2.got >= customer2.want && customer2.hands.incoming === 0)
    {
        customer2.payT += dt;

        if (customer2.payT > UPD_COUNTER_CUSTOMER2_PAY_T_THRESHOLD)
        {
            pay(counter, customer2);
            counter.queue.shift();
            depart(counter, customer2, starsFor(1 - customer2.wait / counter.patience));
        }
    }

    function advanceCounter()
    {
        if (counter.spawnT <= 0 && counter.queue.length < counter.maxQ + Math.floor(mods[counter.crowd] * counter.qPer))
        {
            counter.spawnT = counter.spawnEvery * rand(.7, 1.3) / demand() / boost(counter.crowd);
            spawnCustomer(counter);
        }

        if (!calm.on)
        {
            passBy(counter, dt);
        }

        counter.queue.forEach((customer, i) =>
        {
            customer.arrived = drive(customer, counter.slot(i), dt);

            if (customer.arrived)
            {
                customer.h = i === 0 || counter.isSled ? counter.faceH : facing(counter.slot(i), counter.slot(i - 1));
                customer.queued = true;
            }

            if (customer.queued && !calm.on)
            {
                customer.wait += dt;
            }

            const left = 1 - customer.wait / counter.patience;
            customer.bubble.visible = i === 0 && customer.arrived && customer.got < customer.want;

            if (customer.bubble.visible)
            {
                showOrder(counter, customer, left);
            }

            if (customer.held)
            {
                return;
            } // held up on the road: drive() shows how they feel about it

            customer.mood.visible = i > 0 && customer.queued && left < UPD_COUNTER_LEFT_THRESHOLD;

            if (customer.mood.visible)
            {
                customer.mood.material = moodMat(left < UPD_COUNTER_LEFT_THRESHOLD_2 ? 'angry' : 'meh');
            }
        });

        // Out of patience: leave without the rest of the order, paying only for what they got.
        for (let i = counter.queue.length - 1; i >= 0; i--)
        {
            const customer = counter.queue[i];

            if (customer.wait >= counter.patience && customer.got < customer.want && customer.hands.incoming === 0)
            {
                counter.queue.splice(i, 1);
                pay(counter, customer);
                depart(counter, customer, 1);
            }
        }
    }
}

export function closeMarket()
{
    for (const [counter, till] of [[C1, simulation.tills.counter], [SLED, simulation.tills.sled]] as const)
    {
        till.open = false;

        for (const customer of counter.queue.splice(0))
        {
            pay(counter, customer);
            depart(counter, customer);
        }
    }
}

export function marketLeftovers()
{
    return {
        fillets: [...C1.stock.takeAll(), ...SLED.stock.takeAll()],
        bills:   [...C1.cash.takeAll(), ...SLED.cash.takeAll()],
    };
}

export function updLeaving(dt: number)
{
    for (let i = leaving.length - 1; i >= 0; i--)
    {
        const customer = leaving[i];

        if (drive(customer, customer.path[0], dt))
        {
            customer.path.shift();
        }

        if (!customer.path.length)
        {
            scene.remove(customer.g);
            customer.hands.retire();
            customer.bt.tex.dispose();
            customer.bubble.material.dispose();
            leaving.splice(i, 1);
        }
    }
}

export function postCustomers(dt: number)
{
    for (const customer of leaving.concat(...COUNTERS.map(counter => counter.queue)))
    {
        customer.g.rotation.y = customer.h;

        if (customer.g instanceof Person)
        {
            animPerson({ person: customer.g, moving: customer.moving, dt, carrying: customer.hands.totalCount > 0 });
            customer.hands.layout(customer.h);
        }
        else
        {
            customer.hands.layout(0);
        }
    }
}
