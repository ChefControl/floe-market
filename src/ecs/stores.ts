import type { Entity, World } from '../vendor/koota/index';
import { addStock } from './goods';
import { KIOSK_Z } from './floorPlan';
import { CAPACITY, type Spot } from './marketPlan';

export interface Stores {
    pile:       Entity;
    counter:    Entity;
    sled:       Entity;
    fishTray:   Entity;
    ricePot:    Entity;
    fieldStack: Entity;
    takeout:    Entity;
}

export const addStores = (world: World): Stores => ({
    pile:       addStock(world, CAPACITY.pile),
    counter:    addStock(world, CAPACITY.counter),
    sled:       addStock(world, CAPACITY.sled),
    fishTray:   addStock(world, CAPACITY.fishTray),
    ricePot:    addStock(world, CAPACITY.ricePot),
    fieldStack: addStock(world, CAPACITY.fieldStack),
    takeout:    addStock(world, CAPACITY.takeout),
});

// Where one counter's takings pile up.
export interface Till {
    at:   Spot;
    cash: Entity;
    // False before its counter opens and once it has closed. What's left on it can still be collected.
    open: boolean;
}

export type Tills = Record<'counter' | 'sled' | 'takeout' | 'register', Till>;

const addTill = (world: World, at: Spot): Till => ({ at, cash: addStock(world, CAPACITY.till), open: false });

export const addTills = (world: World): Tills => ({
    counter:  { ...addTill(world, { x: 5.3, z: 6.55 }), open: true },
    sled:     addTill(world, { x: 6.55, z: 1.25 }),
    takeout:  addTill(world, { x: 8.9, z: KIOSK_Z }),
    register: addTill(world, { x: 5, z: 13.7 }),
});
