import { Mesh, type Object3D } from 'three';
import { newPlate, newRice } from './items';
import { pile } from './stations';
import { BAR_OUT, DESK, KITCHEN, RICE_DROP, STARTER_RICE, bar, beltSlots, desk, drawBelt, fishTray, kitchen, pads, platePrice, register, repriceSushi, ricePot, stool } from './sushiBar';
import { drawDiners } from './diners';
import { addSeats as addSeatsTo } from './ecs/diners';
import { BAR, FIRST_SEATS, MORE_SEATS, seatAtBar, SLOTS } from './ecs/restaurantPlan';
import { addChef, addCooks, drawKitchen } from './chefs';
import { simulation } from './simulation';

export { KITCHEN, FISH_DROP, RICE_DROP, REGISTER, STARTER_RICE, beltSlots, fishTray, ricePot, servingPass, register, sushiBoost, platePrice, repriceSushi } from './sushiBar';

const { restaurant } = simulation;

export function drawRestaurant(dt: number)
{
    if (restaurant.open)
    {
        drawBelt();
        drawKitchen(dt);
        drawDiners(dt);
    }
}

export const furniture = [kitchen, bar, desk];

export function openRestaurant({ silent }: { silent: boolean }): Object3D[]
{
    restaurant.open = true;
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
    const built = [...addSeatsAt(FIRST_SEATS), addChef(), ...addCooks()];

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

function addSeatsAt(spots: typeof FIRST_SEATS): Object3D[]
{
    const plans = spots.map(seatAtBar);
    addSeatsTo(restaurant, plans);

    return plans.map(({ pos }) => stool(pos.x, pos.z));
}

export const addSeats = () => addSeatsAt(MORE_SEATS);
export const hireChef = () => addChef();

export function setPremium()
{
    restaurant.premium = true;
    repriceSushi();
}

export function loadPlates(count2: number)
{
    const factor = Math.min(count2, SLOTS);

    for (const slot of beltSlots.slice(0, factor))
    {
        slot.put(newPlate({ value: platePrice(), premium: restaurant.premium }));
    }

    return count2 - factor;
}
