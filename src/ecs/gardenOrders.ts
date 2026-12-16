// Which plates the kitchen makes for the garden instead of the belt, and whose they are.
import type { Entity } from '../vendor/koota/index';
import { platesOn } from './belt';
import { For, isSeated, owed, type Diner } from './diners';
import { roomIn } from './goods';
import type { Restaurant } from './restaurant';

// The garden diner whose plate should be made next: whoever has nothing coming, then whoever has waited longest.
export function nextGardenOrder({ pass, diners }: Restaurant)
{
    let next: Diner | null = null;

    if (roomIn(pass) <= 0)
    {
        return null;
    }

    for (const diner of diners)
    {
        if (diner.seat.row !== null && isSeated(diner) && owed(diner) > 0 && (!next || isMoreUrgent(diner, next)))
        {
            next = diner;
        }
    }

    return next;
}

const isMoreUrgent = (diner: Diner, than: Diner) => (diner.coming > 0 === than.coming > 0 ? diner.wait > than.wait : !diner.coming);

// The same, but while the bar is short of plates too, they take turns.
export function shareWithGarden(restaurant: Restaurant)
{
    const next = nextGardenOrder(restaurant);

    if (next && barIsShort(restaurant))
    {
        restaurant.passFlip = !restaurant.passFlip;

        return restaurant.passFlip ? next : null;
    }

    return next;
}

function barIsShort({ diners, belt }: Restaurant)
{
    let waiting = 0;

    for (const { seat, state } of diners)
    {
        waiting += seat.row === null && state === 'wait' ? 1 : 0;
    }

    return waiting > platesOn(belt);
}

export function markFor(plate: Entity, diner: Diner)
{
    diner.coming++;
    plate.add(For({ diner }));
}
