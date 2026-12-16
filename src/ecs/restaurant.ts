// The restaurant: what it's made of, and the order its work is done in.
import type { Entity, World } from '../vendor/koota/index';
import { newBelt, platesOn, updBelt, type Belt } from './belt';
import { serveDiners, welcomeDiners, type Diner, type DinerWatch, type Seat } from './diners';
import type { Mods } from './economy';
import type { Places } from './floorPlan';
import { addStock, total, totalOf } from './goods';
import type { Luck } from './luck';
import { CAPACITY } from './marketPlan';
import type { Counter } from './customers';
import { cook, type Chef, type KitchenWatch } from './kitchen';
import type { Stores, Till } from './stores';
import type { Takings } from './takings';
import { workWaiters, type Waiter } from './waiters';

export interface Restaurant {
    world:        World;
    luck:         Luck;
    mods:         Mods;
    reviews:      number[];
    takings:      Takings;
    places:       Places;
    stores:       Stores;
    register:     Till;
    // The takeout counter the chefs pack boxes for.
    kiosk:        Counter;
    open:         boolean;
    premium:      boolean;
    belt:         Belt;
    // The serving counter, for plates on their way to the garden.
    pass:         Entity;
    seats:        Seat[];
    diners:       Diner[];
    waiters:      Waiter[];
    // Seconds until the next diner.
    spawnT:       number;
    // Whose turn a plate is when the bar is short too: the garden's, or the belt's.
    passFlip:     boolean;
    chefs:        Chef[];
    // Plates left in the open bag of rice.
    portions:     number;
    // Whose turn it is while the kiosk wants boxes: a box's, or a plate's.
    flip:         boolean;
    watch:        DinerWatch;
    kitchenWatch: KitchenWatch;
}

type Around = Pick<Restaurant, 'world' | 'luck' | 'mods' | 'reviews' | 'takings' | 'places' | 'stores' | 'register' | 'kiosk'>;

export const newRestaurant = (around: Around): Restaurant => ({
    ...around, open:         false, premium:      false, belt:         newBelt(around.world), pass:         addStock(around.world, CAPACITY.pass),
    seats:        [], diners:       [], waiters:      [], spawnT:       3, passFlip:     false, chefs:        [], portions:     0, flip:         false, watch:        {}, kitchenWatch: {},
});

export function runRestaurant(restaurant: Restaurant, dt: number)
{
    if (restaurant.open)
    {
        welcomeDiners(restaurant, dt);
        updBelt(restaurant, dt);
        cook(restaurant, dt);
        serveDiners(restaurant, dt);
    }

    workWaiters(restaurant, dt);
}

// Every plate that's made and not eaten yet.
export function platesOut({ belt, pass, chefs, diners, waiters }: Restaurant)
{
    let plates = total(pass) + platesOn(belt);

    for (const { board } of chefs)
    {
        plates += totalOf(board, 'plate');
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
