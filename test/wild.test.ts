import { describe, expect, it } from 'vitest';
import { ROAD2_X, ROAD_HALF } from '../src/ecs/marketPlan';
import { BEACH, inHall } from '../src/layout';
import { GRASSES, type Plant, plantsOf, ROSES, SASAS } from '../src/wild/spots';

const onTheRoad  = ({ x }: Plant) => Math.abs(x - ROAD2_X) < ROAD_HALF;
const onTheSand  = ({ x, z }: Plant) => x > BEACH.x0 && x < BEACH.x1 && z > BEACH.z0 && z < BEACH.z1;
const isInTheWay = (plant: Plant) => inHall(plant) || onTheRoad(plant) || onTheSand(plant);

describe('the wild plants', () =>
{
    it.each([...GRASSES, ...SASAS, ...ROSES])('%s keeps off the restaurant, the road and the beach', name =>
    {
        const plants = plantsOf(name);
        expect(plants.length).toBeGreaterThan(0);
        expect(plants.filter(isInTheWay)).toEqual([]);
    });
});
