// The restaurant: what it's made of, and the order its work is done in.
import type { Entity, World } from '../vendor/koota/index';
import { newBelt, updBelt, type Belt } from './belt';
import { serveDiners, welcomeDiners, type Diner, type DinerWatch, type Seat } from './diners';
import type { Mods } from './economy';
import type { Places } from './floorPlan';
import { addStock, total } from './goods';
import type { Luck } from './luck';
import { CAPACITY } from './marketPlan';
import type { Till } from './stores';
import type { Takings } from './takings';
import { workWaiters, type Waiter } from './waiters';

export interface Restaurant {
    world:    World;
    luck:     Luck;
    mods:     Mods;
    reviews:  number[];
    takings:  Takings;
    places:   Places;
    register: Till;
    open:     boolean;
    premium:  boolean;
    belt:     Belt;
    // The serving counter, for plates on their way to the garden.
    pass:     Entity;
    seats:    Seat[];
    diners:   Diner[];
    waiters:  Waiter[];
    // Seconds until the next diner.
    spawnT:   number;
    // Whose turn a plate is when the bar is short too: the garden's, or the belt's.
    passFlip: boolean;
    watch:    DinerWatch;
}

type Around = Pick<Restaurant, 'world' | 'luck' | 'mods' | 'reviews' | 'takings' | 'places' | 'register'>;

export const newRestaurant = (around: Around): Restaurant => ({
    ...around, open:     false, premium:  false, belt:     newBelt(around.world), pass:     addStock(around.world, CAPACITY.pass),
    seats:    [], diners:   [], waiters:  [], spawnT:   3, passFlip: false, watch:    {},
});

// `cook` is the kitchen's turn, which the browser still takes.
export function runRestaurant(restaurant: Restaurant, cook: ((dt: number) => void) | undefined, dt: number)
{
    if (restaurant.open)
    {
        welcomeDiners(restaurant, dt);
        updBelt(restaurant, dt);
        cook?.(dt);
        serveDiners(restaurant, dt);
    }

    workWaiters(restaurant, dt);
}

// Every plate that's made and not eaten yet, apart from the chefs' own.
export function platesOut({ belt, pass, diners, waiters }: Restaurant)
{
    let plates = total(pass);

    for (const slot of belt.slots)
    {
        plates += total(slot);
    }

    for (const { table } of diners)
    {
        plates += total(table);
    }

    for (const { tray } of waiters)
    {
        plates += total(tray);
    }

    return plates;
}

// What diners have eaten and not paid for yet.
export function unpaidMeals({ diners }: Restaurant)
{
    let unpaid = 0;

    for (const { bill } of diners)
    {
        for (const price of bill)
        {
            unpaid += price;
        }
    }

    return unpaid;
}
