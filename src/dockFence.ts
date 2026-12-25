import { fence, type Log } from './dockStreet';
import { Group, type Object3D } from 'three';
import { HOUSE_PATH_Z, QUAY } from './layout';
import { scene } from './render';
import { FY, rand } from './util';

const WORLD_Z_LIMIT       = 8;
const WORLD_Z_THRESHOLD   = 1.3;
const WORLD_X_THRESHOLD_2 = 7.9;
const WORLD_X_THRESHOLD_3 = 1.7;
const WORLD_X_THRESHOLD_4 = 4.3;
const WORLD_Z_THRESHOLD_2 = 7.6;
const WORLD_THRESHOLD     = 0.5;
const GAP_Z_THRESHOLD     = 0.3;
const GROUP_Z_THRESHOLD   = 1.3;

export const gapLogs: Object3D[]  = [];
export const quayLogs: Object3D[] = [];
// Fence south of the restaurant's line: gone in stage 2. Logs stand on the deck, so the group shrinks into it.
export const fence1 = new Group();
scene.add(fence1);
const logs: Log[]  = [];
const logs1: Log[] = [];

const logAt = (at: { x: number; z: number; along: 'x' | 'z' }): Log => ({ ...at, y: FY - 0.05, tall: rand(.78, .98) });

// A log by itself, which can be taken away.
function loose(log: Log)
{
    const group = fence([log]);
    scene.add(group);

    return group;
}

for (let z = -6.2; z <= WORLD_Z_LIMIT; z += 0.5)
{
    if (z > QUAY.z0 && z < QUAY.z1 + 0.15)
    {
        quayLogs.push(loose(logAt({ x: -7.85, z, along: 'z' })));
    }
    else
    {
        (z > WORLD_Z_THRESHOLD ? logs1 : logs).push(logAt({ x: -7.85, z, along: 'z' }));
    }
}

for (let x = -7.35; x <= WORLD_X_THRESHOLD_2; x += 0.5)
{
    if (x > WORLD_X_THRESHOLD_3 && x < WORLD_X_THRESHOLD_4)
    {
        continue;
    }

    logs1.push(logAt({ x, z: 7.85, along: 'x' }));
}

for (let z = -6.2; z < WORLD_Z_THRESHOLD_2; z += 0.5)
{
    if (Math.abs(z - HOUSE_PATH_Z) < WORLD_THRESHOLD)
    {
        continue;
    } // the gap for the path to her house

    const log = logAt({ x: 7.85, z, along: 'z' });

    if (z > -2.3 && z < GAP_Z_THRESHOLD)
    {
        gapLogs.push(loose(log));
    }
    else
    {
        (z > GROUP_Z_THRESHOLD ? logs1 : logs).push(log);
    }
}

scene.add(fence(logs));
fence1.add(fence(logs1));
