// The three counters: who comes to each, how often, how long they wait, and the way they walk or drive.
import { FISH_PRICE, SUSHI_PRICE, type ModId } from './economy';
import { KIOSK_Z } from './floorPlan';
import { ROAD1_X, ROAD2_X, ROAD_HALF, type Spot } from './marketPlan';

export type CounterName = 'counter' | 'sled' | 'takeout';

export interface CounterPlan {
    // What a piece costs before any upgrades.
    price:      number;
    drivers:    boolean;
    // What brings more customers, and how much longer the queue gets with each level of it.
    crowd:      ModId;
    roomPerAd:  number;
    maxQueue:   number;
    spawnEvery: number;
    // Seconds they'll wait before they leave with what they've got.
    patience:   number;
    want:       [least: number, most: number];
    // Which way they face at the front.
    faces:      number;
    from:       Spot;
    place:      (i: number) => Spot;
    exit:       Spot[];
    // The far lane, where others drive by the other way.
    oncoming?:  [from: Spot, to: Spot];
}

const ROUND_THE_CORNER = 5;

const lane = (roadX: number, side: -1 | 1) => roadX + side * ROAD_HALF / 2;

export const COUNTER_PLANS: Record<CounterName, CounterPlan> = {
    counter: {
        price:      FISH_PRICE.walk, drivers:    false, crowd:      'marketing', roomPerAd:  1, maxQueue:   6, spawnEvery: 2.4, patience:   40, want:       [1, 3], faces:      Math.PI,
        from:       { x: 6.5, z: 18 },
        // along the fence, then down the path, so a long queue stays clear of the road
        place:      i => (i <= ROUND_THE_CORNER ? { x: 3 + i * 0.95, z: 9.3 } : { x: 7.75, z: 9.3 + (i - ROUND_THE_CORNER) * 0.95 }),
        exit:       [{ x: 2.2, z: 10.8 }, { x: -3, z: 19 }],
    },
    sled: {
        price:      FISH_PRICE.sled, drivers:    true, crowd:      'marketing', roomPerAd:  0.5, maxQueue:   3, spawnEvery: 7, patience:   55, want:       [4, 8], faces:      Math.PI,
        from:       { x: lane(ROAD1_X, -1), z: 32 },
        place:      i => ({ x: lane(ROAD1_X, -1), z: -0.6 + i * 2.5 }),
        exit:       [{ x: lane(ROAD1_X, -1), z: -40 }],
        oncoming:   [{ x: lane(ROAD1_X, 1), z: -40 }, { x: lane(ROAD1_X, 1), z: 32 }],
    },
    takeout: {
        price:      SUSHI_PRICE.box, drivers:    true, crowd:      'promo', roomPerAd:  0.5, maxQueue:   3, spawnEvery: 7, patience:   55, want:       [3, 6], faces:      0,
        from:       { x: lane(ROAD2_X, -1), z: -48 },
        place:      i => ({ x: lane(ROAD2_X, -1), z: KIOSK_Z - 0.4 - i * 2.5 }),
        exit:       [{ x: lane(ROAD2_X, -1), z: 48 }],
        oncoming:   [{ x: lane(ROAD2_X, 1), z: 48 }, { x: lane(ROAD2_X, 1), z: -48 }],
    },
};
