import { addStock, type Air, type Stock } from './goods';
import { KIOSK_Z } from './floorPlan';
import { CAPACITY, type Spot } from './marketPlan';

export interface Stores {
    pile:       Stock;
    counter:    Stock;
    sled:       Stock;
    fishTray:   Stock;
    ricePot:    Stock;
    fieldStack: Stock;
    takeout:    Stock;
}

export const addStores = (air: Air): Stores => ({
    pile:       addStock(air, CAPACITY.pile),
    counter:    addStock(air, CAPACITY.counter),
    sled:       addStock(air, CAPACITY.sled),
    fishTray:   addStock(air, CAPACITY.fishTray),
    ricePot:    addStock(air, CAPACITY.ricePot),
    fieldStack: addStock(air, CAPACITY.fieldStack),
    takeout:    addStock(air, CAPACITY.takeout),
});

// Where one counter's takings pile up.
export interface Till {
    at:   Spot;
    cash: Stock;
    // False before its counter opens and once it has closed. What's left on it can still be collected.
    open: boolean;
}

export type Tills = Record<'counter' | 'sled' | 'takeout' | 'register', Till>;

const addTill = (air: Air, at: Spot): Till => ({ at, cash: addStock(air, CAPACITY.till), open: false });

export const addTills = (air: Air): Tills => ({
    counter:  { ...addTill(air, { x: 5.3, z: 6.55 }), open: true },
    sled:     addTill(air, { x: 6.55, z: 1.25 }),
    takeout:  addTill(air, { x: 8.9, z: KIOSK_Z }),
    register: addTill(air, { x: 5, z: 13.7 }),
});
