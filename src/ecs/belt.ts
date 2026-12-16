// The sushi belt: a ring of places for plates, moving past the diners at the bar.
import type { Entity, World } from '../vendor/koota/index';
import { addStock, lastIn, placeIn, total } from './goods';
import { startPlate } from './diners';
import type { Restaurant } from './restaurant';
import { SLOTS, STEP } from './restaurantPlan';

export interface Belt {
    // Each holds one plate.
    slots:  Entity[];
    // Places moved so far, round and round, and seconds into the current move.
    offset: number;
    t:      number;
}

export const newBelt = (world: World): Belt => ({ slots: Array.from({ length: SLOTS }, () => addStock(world, 1)), offset: 0, t: 0 });

// The one now passing a fixed place at the bar.
export const slotAt = ({ slots, offset }: Belt, place: number) => slots[(((place - offset) % SLOTS) + SLOTS) % SLOTS];

// Plates on it or on their way to it.
export function platesOn({ slots }: Belt)
{
    let plates = 0;

    for (const slot of slots)
    {
        plates += total(slot);
    }

    return plates;
}

export function updBelt(restaurant: Restaurant, dt: number)
{
    const { belt } = restaurant;
    belt.t += dt;

    while (belt.t >= STEP)
    {
        belt.t -= STEP;
        belt.offset = (belt.offset + 1) % SLOTS;
        offerPlates(restaurant);
    }
}

function offerPlates(restaurant: Restaurant)
{
    for (const diner of restaurant.diners)
    {
        const isWaiting = diner.state === 'wait' && diner.seat.row === null;
        const plate     = isWaiting ? lastIn(slotAt(restaurant.belt, diner.seat.q)) : null;

        if (plate !== null)
        {
            placeIn(plate, diner.table);
            startPlate(restaurant, diner, plate);
        }
    }
}
