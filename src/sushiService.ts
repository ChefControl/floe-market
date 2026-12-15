import { BoxGeometry, Mesh, Sprite, SpriteMaterial, type Vector3 } from 'three';
import { drawBubble, patienceStep } from './bubble';
import { animPerson, moveEnt, Person, SUITS } from './characters';
import { TAKEOUT } from './counters';
import { boost } from './economy';
import { fly } from './holder';
import { addBillValue, billValue, newBill, newBox, newPlate } from './items';
import { detail, quietly } from './kit';
import { inHall } from './layout';
import { pleatToque } from './propsKitchen';
import { starsFor } from './rating';
import { frontReview, toTill } from './front';
import { clink, review, till } from './sfx';
import { canvasTex, mesh, painted, scene } from './render';
import { popStars, popText } from './ui';
import { FY, money, pick, randi, V } from './util';
import { crowd, DRESSES } from './wardrobe';
import { BAR, BAR_H, CHEF_SPOTS, EAT, ENTRANCE, FISH_DROP, GARDEN, GATE, HOME, KITCHEN, PATIENCE, PLATES_PER_BAG, REGISTER, RICE_DROP, ROUND, SLICE, STREET, fishTray, platePrice, register, ricePot, servingPass, slotAt, slotNear, slotPos, sushi, type Chef, type Cook, type Diner } from './sushiBar';

export function addChef()
{
    const { x, side } = CHEF_SPOTS[sushi.chefs.length];
    const person      = new Person(0xF4F6F8, 'chef');
    person.position.set(x, FY, BAR.z);
    person.rotation.y = side < 0 ? Math.PI : 0;

    for (const arm of person.arms)
    {
        arm.rotation.x = -0.9;
    }

    const board = mesh({ geo: new BoxGeometry(0.5, 0.04, 0.22), material: 0xE9D9C0, x: 0, y: BAR_H + 0.02, z: 0.86, cast: true });
    person.add(board);
    quietly(() =>
    {
        const high = mesh({ geo: ROUND.board, material: painted, x: 0, y: BAR_H + 0.02, z: 0.86, cast: true });
        person.add(high);
        detail(board, high);
    });
    pleatToque(person);
    scene.add(person);
    sushi.chefs.push({
        g:      person, q:      slotNear({ x, z: BAR.z + side * BAR.R }), board:  V(x, FY + BAR_H + 0.07, BAR.z + side * 0.86),
        state:  'idle', t:      0, parts:  [], landed: 0, plate:  null,
    });

    return person;
}

export function addCooks()
{
    return [FISH_DROP, RICE_DROP].map(at =>
    {
        const person = new Person(0xF4F6F8, 'chef');
        person.position.set(at.x, FY, KITCHEN.z + KITCHEN.d / 2 + 0.65);
        person.rotation.y = Math.PI;
        pleatToque(person);
        scene.add(person);
        sushi.cooks.push({ g: person, t: 0 });

        return person;
    });
}

export function updCook(cook: Cook, dt: number)
{
    cook.t = Math.max(0, cook.t - dt);
    // a throwing swing while tossing, otherwise hands over the counter
    cook.g.arms[1].rotation.x = cook.t > 0 ? -0.9 - Math.sin((1 - cook.t / 0.35) * Math.PI) * 1.6 : -0.9;
    cook.g.arms[0].rotation.x = -0.9;
}

function boxesWanted()
{
    if (!TAKEOUT.enabled || !TAKEOUT.stock.hasRoom())
    {
        return 0;
    }

    return TAKEOUT.queue.reduce((total, customer) => total + customer.want - customer.got, 0) + 4 - TAKEOUT.stock.totalCount;
}

const seated      = (diner2: Diner) => diner2.state === 'wait' || diner2.state === 'eat';
export const owed = (diner2: Diner) => diner2.want - diner2.bill.length - (diner2.plate ? 1 : 0) - diner2.served.length - diner2.coming;

function gardenOrder({ share }: { share: boolean })
{
    if (!servingPass.hasRoom())
    {
        return null;
    }

    const want = sushi.diners.filter(diner2 => diner2.seat.garden && seated(diner2) && owed(diner2) > 0);

    if (!want.length)
    {
        return null;
    }

    const barShort = sushi.diners.filter(diner2 => !diner2.seat.garden && diner2.state === 'wait').length > sushi.slots.filter(Boolean).length;

    if (share && barShort && !(sushi.passFlip = !sushi.passFlip))
    {
        return null;
    }

    return want.sort((first, second) => +(first.coming > 0) - +(second.coming > 0) || second.wait - first.wait)[0];
}

function toPass(chef: Chef, point: Mesh, diner2: Diner)
{
    diner2.coming++;
    point.userData.diner = diner2;
    servingPass.receive({ mesh: point, dur: 1.0, arc: 2.6, cb: mesh2 => clink(mesh2.position) });
    chef.plate = null;
    chef.state = 'idle';
}

// Gets a fish slice and a bag of rice tossed over when both are there, and slices them into a plate (or a box).
export function updChef(chef: Chef, dt: number)
{
    if (chef.state === 'idle' && fishTray.items.length && (sushi.portions || ricePot.items.length))
    {
    // a bag of rice makes two plates: the cooks only toss a new one when the open bag is used up
        chef.parts = [fishTray.take()!];

        if (!sushi.portions)
        {
            chef.parts.push(ricePot.take()!);
            sushi.portions = PLATES_PER_BAG;
        }

        sushi.portions--;
        chef.landed = 0;
        chef.state = 'fetch';
        sushi.cooks.forEach(cook =>
        {
            cook.t = 0.35;
        });
        // the kitchen crew upgrade makes the toss and the slicing quicker
        const quick = boost('crew');
        chef.parts.forEach((mesh2, i) => fly({ object: mesh2, toFn:   () => chef.board, dur:    (0.75 + i * 0.08) / quick, arc:    2.2, done:   () =>
        {
            if (++chef.landed === chef.parts.length)
            {
                chef.state = 'slice';
                chef.t = SLICE / quick;
            }
        } }));
    }
    else if (chef.state === 'slice')
    {
        chef.t -= dt;

        const addChef2 = () =>
        {
            if (chef.t <= 0)
            {
                chef.parts.forEach(mesh2 => scene.remove(mesh2));
                chef.parts = [];

                if (boxesWanted() > 0 && (sushi.flip = !sushi.flip))
                {
                    const second = newBox({ value: TAKEOUT.price, premium: sushi.premium });
                    second.position.copy(chef.board);
                    TAKEOUT.stock.receive({ mesh: second, dur: 1.0, arc: 2.6 });
                    chef.state = 'idle';
                }
                else
                {
                    const point  = newPlate({ value: platePrice(), premium: sushi.premium });
                    const diner2 = gardenOrder({ share: true });
                    point.position.copy(chef.board);

                    if (diner2)
                    {
                        toPass(chef, point, diner2);
                    }
                    else
                    {
                        scene.add(point);
                        chef.plate = point;
                        chef.state = 'ready';
                    }
                }
            }
        };

        addChef2();
    }
    else if (chef.state === 'ready')
    {
    // Onto the belt as soon as the slot passing in front is free, or out to the garden if it's wanted there first.
        const advanceDiner3 = () =>
        {
            const j      = slotAt(chef.q);
            const diner3 = gardenOrder({ share: false });

            if (diner3)
            {
                toPass(chef, chef.plate!, diner3);
            }
            else if (!sushi.slots[j])
            {
                const mesh2 = chef.plate!;
                chef.plate = null;
                chef.state = 'idle';
                sushi.slots[j] = mesh2;
                mesh2.userData.flying = true;
                fly({ object: mesh2, toFn:   () => slotPos(j), dur:    0.3, arc:    0.5, done:   () =>
                {
                    mesh2.userData.flying = false;
                    clink(mesh2.position);
                } });
            }
        };

        advanceDiner3();
    }

    chef.g.arms[1].rotation.x = chef.state === 'slice' ? -0.9 - Math.abs(Math.sin(chef.t * 18)) * 0.7 : -0.9;
}

// ---------- diners ----------
export function spawnDiner()
{
    const free = sushi.seats.filter(seat2 => !seat2.diner);

    if (!free.length)
    {
        return;
    }

    const seat   = pick(free);
    const who    = crowd();
    const person = new Person(pick(who.woman ? DRESSES : SUITS), 'fancy', who);
    person.position.copy(STREET);
    scene.add(person);
    const want = randi(1, 3);
    const bt   = canvasTex(128, 128, (context, width, height) => drawBubble({ context, width, height, count: want, left: 1, icon: 'sushi' }));
    const sp   = new Sprite(new SpriteMaterial({ map: bt.tex, depthTest: false }));
    sp.scale.set(0.8, 0.8, 1);
    sp.position.set(0, 1.95, 0);
    sp.renderOrder = 5;
    sp.visible = false;
    person.add(sp);
    const diner2: Diner = {
        g:      person, h:      Math.PI, speed:  2.4, moving: false, seat, state:  'walk', want, bill:   [], wait:   0, t:      0,
        path:   [GARDEN.clone(), ...(seat.garden ? [] : [GATE.clone(), ENTRANCE.clone()]), ...seat.via.map(vector => vector.clone()), V(seat.pos.x, 0, seat.pos.z)],
        plate:  null, stack:  [], served: [], coming: 0, bubble: sp, bt, drawn:  -1,
    };
    seat.diner = diner2;
    sushi.diners.push(diner2);
}

const ledgeAt = (diner2: Diner, i: number) => V(diner2.seat.ledge.x, diner2.seat.ledge.y + i * 0.04, diner2.seat.ledge.z);

function sit(diner2: Diner)
{
    diner2.state = 'wait';
    diner2.moving = false;
    diner2.g.position.copy(diner2.seat.pos);
    diner2.h = diner2.seat.h;
}

export function take(diner2: Diner, point: Mesh)
{
    diner2.plate = point;
    diner2.state = 'eat';
    diner2.t = EAT;
    const i = diner2.stack.length;
    fly({ object: point, toFn: () => ledgeAt(diner2, i), dur: 0.35, arc: 0.5 });
}

function finishPlate(diner2: Diner)
{
    const point = diner2.plate!;
    diner2.plate = null;
    point.clear();
    diner2.bill.push(billValue(point));
    diner2.stack.push(point);

    if (diner2.bill.length < diner2.want)
    {
        diner2.state = 'wait';

        return false;
    }

    leave(diner2, starsFor(1 - diner2.wait / PATIENCE));

    return true;
}

// Bills for each plate fly from the diner to the register (in stage 3, only what Mr. Fugu's rent leaves of them).
function payBills(all: number[], from: Vector3)
{
    const values = toTill(all);

    if (!values.length)
    {
        return;
    }

    const at = from.clone();
    at.y = 1.3;
    values.forEach((value, i) =>
    {
        const second = newBill(value);
        second.position.copy(at);

        if (register.hasRoom())
        {
            register.receive({ mesh: second, dur: 0.6 + i * 0.05, arc: 1.6 });
        }
        else
        {
            const top = register.items[register.items.length - 1];

            if (top)
            {
                addBillValue(top, value);
            }
            else
            {
                register.receive({ mesh: second, dur: 0.6, arc: 1.6 });
            }
        }
    });
    popText('+' + money(values.reduce((total, value) => total + value, 0)), REGISTER);
    till(REGISTER);
}

function leave(diner2: Diner, stars: number)
{
    diner2.state = 'leave';
    diner2.seat.diner = null;
    diner2.bubble.visible = false;

    if (diner2.bill.length)
    {
        payBills(diner2.bill, diner2.g.position);
    }

    frontReview(stars);
    popStars(stars, diner2.g.position);
    review(stars, diner2.g.position);
    diner2.stack.forEach(point => scene.remove(point));
    diner2.stack = [];
    diner2.bill = [];
    const out = diner2.seat.garden ? [] : [ENTRANCE.clone(), GATE.clone()];
    diner2.path = [...diner2.seat.via].reverse().map(vector => vector.clone()).concat([...out, ...HOME.map(vector => vector.clone())]);
}

export function updDiner(diner2: Diner, dt: number)
{
    const person = diner2.g;

    if (diner2.state === 'walk' || diner2.state === 'leave')
    {
        const placeDiner2 = () =>
        {
            if (moveEnt(diner2, diner2.path[0], dt))
            {
                diner2.path.shift();
            }

            person.position.y = inHall(person.position) ? FY : 0;
            person.rotation.y = diner2.h;
            animPerson({ person, moving: diner2.moving, dt, carrying: false });

            if (!diner2.path.length)
            {
                if (diner2.state === 'walk')
                {
                    sit(diner2);
                }
                else
                {
                    scene.remove(person);
                    diner2.bt.tex.dispose();
                    diner2.bubble.material.dispose();
                    sushi.diners.splice(sushi.diners.indexOf(diner2), 1);
                }
            }
        };

        placeDiner2();

        return;
    }

    if (diner2.state === 'wait' && diner2.served.length)
    {
        take(diner2, diner2.served.shift()!);
    }

    return finishDiner2();

    function finishDiner2()
    {
        if (diner2.state === 'wait')
        {
            // Once their plates are made, the wait's over as far as they're concerned: the waiter is only bringing them.
            if (!diner2.coming)
            {
                diner2.wait += dt;
            }

            if (diner2.wait >= PATIENCE)
            {
                leave(diner2, 1);

                return;
            }

            const advanceDiner2 = () =>
            {
                const left = 1 - diner2.wait / PATIENCE;
                const key  = (diner2.want - diner2.bill.length) * 100 + patienceStep(left);

                if (key !== diner2.drawn)
                {
                    diner2.drawn = key;
                    drawBubble({ context: diner2.bt.ctx, width: 128, height: 128, count: diner2.want - diner2.bill.length, left, icon: 'sushi' });
                    diner2.bt.tex.needsUpdate = true;
                }
            };

            advanceDiner2();
        }
        else
        {
            diner2.t -= dt;

            if (diner2.t <= 0 && finishPlate(diner2))
            {
                return;
            }
        }

        // seated: legs forward, hands on the counter, or fork-to-mouth while eating
        person.rotation.y = diner2.h;
        diner2.bubble.visible = diner2.state === 'wait';

        for (const leg2 of person.legs)
        {
            leg2.rotation.x = -1.45;
        }

        person.arms[0].rotation.x = diner2.state === 'eat' ? -1.9 + Math.sin(diner2.t * 14) * 0.35 : -0.6;
        person.arms[1].rotation.x = -0.6;
    }
}
