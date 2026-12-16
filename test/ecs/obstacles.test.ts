// Being pushed out of things: the nearest way, in one fixed order, and never into the next thing along.
import { expect, it } from 'vitest';
import { newPlaces } from '../../src/ecs/floorPlan';
import { keepClear, keepClearBelow, newObstacles, pushOutOfBox } from '../../src/ecs/obstacles';

const BOX   = { x: 0, z: 0, hx: 1, hz: 2 };
const FLOOR = { x0: -5, x1: 5, z0: -5, z1: 5, y: 0 };

it('pushes a walker out through the nearest side, and leaves the rest alone', () =>
{
    const inside  = { x: 0.8, z: 0.5 };
    const outside = { x: 1.5, z: 0.5 };
    pushOutOfBox(inside, BOX);
    pushOutOfBox(outside, BOX);
    expect([inside, outside]).toEqual([{ x: 1, z: 0.5 }, { x: 1.5, z: 0.5 }]);
});

it('has no box in the way before its stage', () =>
{
    const places    = newPlaces();
    const obstacles = newObstacles();
    obstacles.boxes.statue = [{ ...BOX, stage: 2 }];
    const before = { x: 0.8, z: 0 };
    keepClear(before, obstacles, places);
    expect(before.x).toBe(0.8);
    places.stage.n = 2;
    keepClear(before, obstacles, places);
    expect(before.x).toBe(1);
});

it('keeps walkers off the round ends of the sushi bar', () =>
{
    const obstacles = newObstacles();
    obstacles.sushiBar = { x0: -2, x1: 2, z: 0, radius: 1 };
    const atEnd  = { x: 2.3, z: 0.4 };
    const middle = { x: 0, z: 0 };
    keepClear(atEnd, obstacles, newPlaces());
    keepClear(middle, obstacles, newPlaces());
    expect(Math.hypot(atEnd.x - 2, atEnd.z)).toBeCloseTo(1, 9);
    expect(middle).toEqual({ x: 0, z: 1 });
});

it('never pushes a walker off the back of the chopper, where there is only water', () =>
{
    const obstacles = newObstacles();
    obstacles.chopper = { x: 0, z: 0, hx: 1, hz: 0.8 };
    const behind = { x: 0, z: -0.7 };
    keepClear(behind, obstacles, newPlaces());
    expect(behind.z).not.toBeLessThan(-0.7);
    expect(Math.abs(behind.x) === 1 || behind.z === 0.8).toBe(true);
});

it('takes a walker below past the next thing along, not into it', () =>
{
    const point = { x: 0.9, z: 0 };
    keepClearBelow(point, [BOX, { x: 2, z: 0.1, hx: 1.15, hz: 0.5 }], [FLOOR]);
    expect(point).toEqual({ x: 1, z: -0.4 });
});

it('takes a walker below to a spot that is on the floor', () =>
{
    const point = { x: 4.5, z: 0 };
    keepClearBelow(point, [{ x: 4.5, z: 0, hx: 0.8, hz: 2 }], [FLOOR]);
    expect(point).toEqual({ x: 3.7, z: 0 });
});
