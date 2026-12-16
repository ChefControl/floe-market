import { BoxGeometry, Mesh } from 'three';
import { Person } from './characters';
import { TAKEOUT } from './counters';
import { boost } from './economy';
import { fly } from './holder';
import { newBox, newPlate } from './items';
import { detail, quietly } from './kit';
import { pleatToque } from './propsKitchen';
import { mesh, painted, scene } from './render';
import { FY, V } from './util';
import { CHEF_SPOTS, FISH_DROP, KITCHEN, RICE_DROP, ROUND, fishTray, platePrice, ricePot, servingPass, sushi, type Chef, type Cook } from './sushiBar';
import { beltSlots } from './sushiBar';
import { slotAt } from './ecs/belt';
import type { Diner } from './ecs/diners';
import { markFor, nextGardenOrder, shareWithGarden } from './ecs/gardenOrders';
import { BAR, BAR_H, PLATES_PER_BAG, SLICE, slotNear } from './ecs/restaurantPlan';
import { simulation } from './simulation';

const { restaurant } = simulation;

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

    return TAKEOUT.trading.queue.reduce((total, customer) => total + customer.want - customer.got, 0) + 4 - TAKEOUT.stock.totalCount;
}

function toPass(chef: Chef, point: Mesh, diner2: Diner)
{
    markFor(servingPass.receive({ mesh: point, dur: 1.0, arc: 2.6 }), diner2);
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
                    const second = newBox({ value: TAKEOUT.price, premium: restaurant.premium });
                    second.position.copy(chef.board);
                    TAKEOUT.stock.receive({ mesh: second, dur: 1.0, arc: 2.6 });
                    chef.state = 'idle';
                }
                else
                {
                    const point  = newPlate({ value: platePrice(), premium: restaurant.premium });
                    const diner2 = shareWithGarden(restaurant);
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
            const slot   = beltSlots[restaurant.belt.slots.indexOf(slotAt(restaurant.belt, chef.q))];
            const diner3 = nextGardenOrder(restaurant);

            if (diner3)
            {
                toPass(chef, chef.plate!, diner3);
            }
            else if (slot.hasRoom())
            {
                slot.receive({ mesh: chef.plate!, dur: 0.3, arc: 0.5 });
                chef.plate = null;
                chef.state = 'idle';
            }
        };

        advanceDiner3();
    }

    chef.g.arms[1].rotation.x = chef.state === 'slice' ? -0.9 - Math.abs(Math.sin(chef.t * 18)) * 0.7 : -0.9;
}
