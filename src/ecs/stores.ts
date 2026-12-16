import type { Entity, World } from '../vendor/koota/index';
import { addStock } from './goods';
import { CAPACITY } from './marketPlan';

export interface Stores {
    pile:       Entity;
    counter:    Entity;
    sled:       Entity;
    fishTray:   Entity;
    ricePot:    Entity;
    fieldStack: Entity;
}

export const addStores = (world: World): Stores => ({
    pile:       addStock(world, CAPACITY.pile),
    counter:    addStock(world, CAPACITY.counter),
    sled:       addStock(world, CAPACITY.sled),
    fishTray:   addStock(world, CAPACITY.fishTray),
    ricePot:    addStock(world, CAPACITY.ricePot),
    fieldStack: addStock(world, CAPACITY.fieldStack),
});
