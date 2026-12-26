import { Vector4 } from 'three';
import { TERRACE_Z, TERRACES } from '../layout';

// Where the hot spring's water keeps the snow away: this far round the pool and the fields it runs through.
const REACH = 1.05;
const POOL  = { x: -29.6, z: 0.8, wide: 1.5, deep: 1.1 };

const TOP = TERRACES[TERRACES.length - 1];

// x from, z from, x to, z to.
export const WARM = [
    new Vector4(TOP.x0 + 0.5, TERRACE_Z.z0, TERRACES[0].x1, TERRACE_Z.z1),
    new Vector4(POOL.x - POOL.wide, POOL.z - POOL.deep, POOL.x + POOL.wide, POOL.z + POOL.deep),
];

// 1 once the spring is there, in stage 2.
export const warmth = { value: 0 };

export function isThawed(x: number, z: number)
{
    return warmth.value > 0 && WARM.some(place => awayFrom(place, x, z) < REACH);
}

function awayFrom({ x: x0, y: z0, z: x1, w: z1 }: Vector4, x: number, z: number)
{
    return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
}

export const WARM_UNIFORMS = { warmth, warm: { value: WARM } };

// Bare, damp ground for the ground's own paint (ground/paint.ts), ragged where the snow begins.
export const THAW = `
    uniform float warmth;
    uniform vec4 warm[${WARM.length}];

    float thaw(vec2 at, float ragged)
    {
        float away = 100.0;

        for (int i = 0; i < ${WARM.length}; i++)
        {
            away = min(away, length(max(max(warm[i].xy - at, at - warm[i].zw), 0.0)));
        }

        return warmth * (1.0 - smoothstep(${(REACH - 0.2).toFixed(2)}, ${(REACH + 0.2).toFixed(2)}, away + ragged * 0.9));
    }`;
