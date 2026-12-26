import { describe, expect, it } from 'vitest';
import { COUNTER_PLANS } from '../src/ecs/counterPlan';
import { ROAD1_X, ROAD2_X, ROAD_HALF, type Spot } from '../src/ecs/marketPlan';
import { BEACH, inHall } from '../src/layout';
import { GRASSES, type Plant, plantsOf, ROSES, SASAS } from '../src/wild/spots';

const PLANTS       = [...GRASSES, ...SASAS, ...ROSES];
const LONGEST_LINE = 12;
const BODY         = 0.4;
const DOCK         = { x0: -7.4, x1: 7.4, z0: -6.25, z1: 8 };

const isOnRoad       = (roadX: number, { x }: Plant) => Math.abs(x - roadX) < ROAD_HALF;
const isOnSand       = ({ x, z }: Plant) => x > BEACH.x0 && x < BEACH.x1 && z > BEACH.z0 && z < BEACH.z1;
const isOnDock       = ({ x, z }: Plant) => x > DOCK.x0 && x < DOCK.x1 && z > DOCK.z0 && z < DOCK.z1;
const queue          = Array.from({ length: LONGEST_LINE }, (_, i) => COUNTER_PLANS.counter.place(i));
const isUnderfoot    = (plant: Plant) => queue.some((spot: Spot) => Math.hypot(spot.x - plant.x, spot.z - plant.z) < BODY);
const isInMarket     = (plant: Plant) => isOnDock(plant) || isOnRoad(ROAD1_X, plant) || isUnderfoot(plant);
const isInRestaurant = (plant: Plant) => inHall(plant) || isOnRoad(ROAD2_X, plant) || isOnSand(plant);

describe('the wild plants', () =>
{
    it.each(PLANTS)('%s keeps off the dock, the road and the queue in stage 1', name =>
    {
        const plants = plantsOf('market', name);
        expect(plants.length).toBeGreaterThan(0);
        expect(plants.filter(isInMarket)).toEqual([]);
    });

    it.each(PLANTS)('%s keeps off the restaurant, the road and the beach in stage 2', name =>
    {
        const plants = plantsOf('restaurant', name);
        expect(plants.length).toBeGreaterThan(0);
        expect(plants.filter(isInRestaurant)).toEqual([]);
    });
});
