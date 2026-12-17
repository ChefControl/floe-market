// What stands on the beach, and so in the player's way: some of it only while the regular's out.
import type { Spot } from './marketPlan';
import type { Box, Obstacles } from './obstacles';
import { HIM, isHeOut, type Beach } from './rally';

export const UMBRELLAS: Spot[] = [{ x: 8.75, z: -9.3 }, { x: 8.65, z: -16.7 }];
export const TOWER             = { x: 11.0, z: -18.1 };
export const COOL_BOX          = { x: 9.35, z: -15.9 };

const STAGE = 2;

const ALWAYS: Box[]   = [{ ...TOWER, hx: 0.95, hz: 1.2 }];
const WITH_HIM: Box[] = [
    { ...HIM, hx: 0.45, hz: 0.45 },
    // each umbrella, and the towel beside it
    ...UMBRELLAS.flatMap(({ x, z }) => [{ x, z, hx: 0.3, hz: 0.3 }, { x: x + 0.75, z, hx: 0.6, hz: 0.85 }]),
    { ...COOL_BOX, hx: 0.5, hz: 0.42 },
    ...ALWAYS,
];

export function setUpBeach(beach: Beach & { obstacles: Obstacles })
{
    if (beach.places.stage.n >= STAGE)
    {
        beach.obstacles.boxes.beach = isHeOut(beach) ? WITH_HIM : ALWAYS;
    }
}
