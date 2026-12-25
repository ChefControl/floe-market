import { HER_WALL } from '../ecs/home';
import { ROAD_HALF } from '../ecs/marketPlan';
import { HOUSE_PATH_Z, YARD } from '../ecs/floorPlan';

// Snow blown up against something from one place to another, on the side `out` points to: 1 to the right of the way there, -1 to the left.
export interface Bank { from: [x: number, z: number]; to: [x: number, z: number]; out: 1 | -1; deep: number; tall: number; ridge?: boolean }
export interface Heap { x: number; z: number; long: number; wide: number; tall: number }

// Lengthways across the wind, as the drifts lie in the picture.
export const LIE = Math.atan2(5, 3);

export const FENCE_X = YARD.x0 - 0.62;
const NORTH          = YARD.z0 - 0.55;
const SOUTH          = YARD.z1 + 0.55;
const KERB           = ROAD_HALF + 0.12;

export const BY_FENCE: Bank[] = [
    { from: [-8.2, 8.02], to: [1.5, 8.02], out: 1, deep: 1, tall: 0.42 },
    { from: [4.6, 8.02], to: [8.2, 8.02], out: 1, deep: 0.75, tall: 0.34 },
    { from: [-8.02, 1.4], to: [-8.02, 8.3], out: 1, deep: 1.3, tall: 0.5 },
];

// Where the plough threw it, measured from the middle of the road.
export const BY_ROAD: Bank[] = [
    { from: [KERB, 7.4], to: [KERB, 40], out: -1, deep: 1.25, tall: 0.36, ridge: true },
    { from: [KERB, -40], to: [KERB, 4.8], out: -1, deep: 1.25, tall: 0.36, ridge: true },
];

export const BY_HOUSE: Bank[] = [
    { from: [FENCE_X, NORTH], to: [FENCE_X, HOUSE_PATH_Z - 0.7], out: 1, deep: 0.8, tall: 0.3 },
    { from: [FENCE_X, HOUSE_PATH_Z + 0.7], to: [FENCE_X, SOUTH], out: 1, deep: 0.8, tall: 0.3 },
    { from: [FENCE_X - 0.3, SOUTH], to: [HER_WALL, SOUTH], out: 1, deep: 1.1, tall: 0.42 },
    { from: [FENCE_X - 0.3, NORTH], to: [HER_WALL, NORTH], out: -1, deep: 0.9, tall: 0.36 },
    { from: [HER_WALL - 0.4, 9], to: [HER_WALL + 4.6, 9], out: 1, deep: 1.4, tall: 0.7 },
];

export const HEAPS: Heap[] = [
    { x: 19.5, z: -3.2, long: 5.4, wide: 2.6, tall: 0.6 },
    { x: 24, z: -8.5, long: 6.5, wide: 3, tall: 0.7 },
    { x: 18.4, z: 13.6, long: 5, wide: 2.4, tall: 0.55 },
    { x: 24.5, z: 18, long: 7, wide: 3.2, tall: 0.75 },
    { x: -13.4, z: 11.6, long: 5.6, wide: 2.6, tall: 0.6 },
    { x: -17.5, z: 18.5, long: 7, wide: 3.2, tall: 0.75 },
    { x: -12.8, z: 25.5, long: 6, wide: 2.8, tall: 0.6 },
    { x: -26.5, z: 12, long: 7, wide: 3, tall: 0.7 },
];
