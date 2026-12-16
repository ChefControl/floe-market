import type { Object3D } from 'three';
import { newPlate, newRice } from './items';
import { KITCHEN, RICE_DROP, bar, beltSlots, desk, drawBelt, kitchen, pads, platePrice, ricePot, stool } from './sushiBar';
import { drawDiners } from './diners';
import { stockOf } from './ecs/goods';
import { FIRST_SEATS, MORE_SEATS, seatAtBar, SLOTS, type SeatPlan } from './ecs/restaurantPlan';
import { showChef, addCooks, drawKitchen } from './chefs';
import { simulation } from './simulation';

export { KITCHEN, FISH_DROP, RICE_DROP, REGISTER, beltSlots, fishTray, ricePot, servingPass, register, sushiBoost, platePrice } from './sushiBar';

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

export function showOpening({ silent }: { silent: boolean }): Object3D[]
{
    furniture.forEach(show);
    pads.forEach(pad => show(pad.mesh));
    const built = [...showStools(FIRST_SEATS), showChef(), ...addCooks()];

    if (!silent)
    {
        dropRice();
    }

    return built;
}

function show(object: Object3D)
{
    object.visible = true;
}

// The rice that comes with the restaurant falls in from above.
function dropRice()
{
    for (const bag of stockOf(ricePot.stock).inbound)
    {
        const model = newRice();
        model.position.set(RICE_DROP.x, 6, KITCHEN.z);
        ricePot.show(bag, model);
    }
}

const showStools = (spots: typeof FIRST_SEATS) => spots.map(spot => stoolAt(seatAtBar(spot)));

const stoolAt = ({ pos }: SeatPlan) => stool(pos.x, pos.z);

export const showMoreSeats = (): Object3D[] => showStools(MORE_SEATS);

export function loadPlates(count2: number)
{
    const factor = Math.min(count2, SLOTS);

    for (const slot of beltSlots.slice(0, factor))
    {
        slot.put(newPlate({ value: platePrice(), premium: restaurant.premium }));
    }

    return count2 - factor;
}
