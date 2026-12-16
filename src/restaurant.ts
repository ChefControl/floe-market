import { Mesh, type Object3D } from 'three';
import { boost } from './economy';
import { kindOf, newPlate, newRice } from './items';

import { demand } from './rating';
import { scene } from './render';
import { pile } from './stations';
import { rand } from './util';
import { BAR, BAR_OUT, DESK, FIRST_SEATS, KITCHEN, MORE_SEATS, RICE_DROP, SLOTS, SPAWN_EVERY, STARTER_RICE, STEP, addSeat, bar, desk, fishTray, kitchen, moveBelt, pads, platePrice, register, repriceSushi, ricePot, servingPass, slotAt, slotPos, sushi } from './sushiBar';

export { KITCHEN, FISH_DROP, RICE_DROP, DROP_R, REGISTER, SLOTS, SPAWN_EVERY, PLATES_PER_BAG, PATIENCE, STARTER_RICE, slotNear, PASS, type Seat, type Diner, sushi, fishTray, ricePot, servingPass, register, sushiBoost, platePrice, repriceSushi } from './sushiBar';
import { addChef, addCooks, spawnDiner, take, updChef, updCook, updDiner } from './sushiService';
import { simulation } from './simulation';

export { owed, take } from './sushiService';

function stepBelt()
{
    sushi.offset = (sushi.offset + 1) % SLOTS;

    for (const diner2 of sushi.diners)
    {
        if (diner2.state !== 'wait' || diner2.seat.garden)
        {
            continue;
        }

        const j     = slotAt(diner2.seat.q);
        const point = sushi.slots[j];

        if (point && !point.userData.flying)
        {
            sushi.slots[j] = null;
            take(diner2, point);
        }
    }
}

export function updRestaurant(dt: number)
{
    if (!sushi.built)
    {
        return;
    }

    sushi.spawnT -= dt;

    if (sushi.spawnT <= 0)
    {
        sushi.spawnT = SPAWN_EVERY * rand(.7, 1.3) / demand() / boost('promo');
        spawnDiner();
    }

    sushi.t += dt;

    while (sushi.t >= STEP)
    {
        sushi.t -= STEP;
        stepBelt();
    }

    sushi.slots.forEach((point, j) =>
    {
        if (point && !point.userData.flying)
        {
            point.position.copy(slotPos(j));
        }
    });
    moveBelt();
    sushi.cooks.forEach(cook => updCook(cook, dt));
    sushi.chefs.forEach(chef => updChef(chef, dt));
    [...sushi.diners].forEach(diner2 => updDiner(diner2, dt));
}

export const furniture = [kitchen, bar, desk];

export function openRestaurant({ silent }: { silent: boolean }): Object3D[]
{
    sushi.built = true;
    simulation.tills.register.open = true;
    simulation.obstacles.sushiBar = { x0: BAR.x - BAR.L, x1: BAR.x + BAR.L, z: BAR.z, radius: BAR_OUT + 0.3 };
    simulation.obstacles.boxes.kitchen = [KITCHEN, DESK].map(({ x, z, w, d }) => ({ x, z, hx: w / 2 + 0.3, hz: d / 2 + 0.3 }));
    furniture.forEach(group2 =>
    {
        group2.visible = true;
    });
    pads.forEach(decal2 =>
    {
        decal2.mesh.visible = true;
    });
    const built = [...FIRST_SEATS.map(addSeat), addChef(), ...addCooks()];

    if (!silent)
    {
        for (let i = 0; i < STARTER_RICE; i++)
        {
            const mesh2 = newRice();
            mesh2.position.set(RICE_DROP.x, 6, KITCHEN.z);
            ricePot.receive({ mesh: mesh2, dur: 1.2 + i * 0.1, arc: 0.5 });
        }
    }

    return built;
}

export function handOver(left: { fillets: Mesh[]; bills: Mesh[] })
{
    for (const fillet of left.fillets)
    {
        (fishTray.hasRoom() ? fishTray : pile).receive({ mesh: fillet, dur: 0.6, arc: 1.6 });
    }

    for (const second of left.bills)
    {
        register.receive({ mesh: second, dur: 0.7, arc: 1.6 });
    }
}

export const addSeats = (): Object3D[] => MORE_SEATS.map(addSeat);
export const hireChef = () => addChef();

export function setPremium()
{
    sushi.premium = true;
    repriceSushi();
}

export function withChefs()
{
    const parts = sushi.chefs.flatMap(chef => chef.parts);

    return {
        fishWithChefs: parts.filter(mesh2 => kindOf(mesh2) === 'fish').length,
        riceWithChefs: parts.filter(mesh2 => kindOf(mesh2) === 'rice').length,
    };
}

export const sushiStock = () => ({
    plates: sushi.slots.filter(Boolean).length + sushi.chefs.filter(chef => chef.plate).length + servingPass.totalCount +
      sushi.diners.reduce((total, diner2) => total + (diner2.plate ? 1 : 0) + diner2.served.length, 0),
    // What diners have eaten and not paid for yet.
    unpaid: sushi.diners.reduce((total, diner2) => total + diner2.bill.reduce((first, value) => first + value, 0), 0),
});

export function loadPlates(count2: number)
{
    const factor = Math.min(count2, SLOTS);

    for (let j = 0; j < factor; j++)
    {
        const point = newPlate({ value: platePrice(), premium: sushi.premium });
        point.position.copy(slotPos(j));
        scene.add(point);
        sushi.slots[j] = point;
    }

    return count2 - factor;
}
