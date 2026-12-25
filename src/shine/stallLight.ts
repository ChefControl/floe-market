// What the front stall's two lanterns throw on the ground before it, on snow and grass: small by day, wide in the evening.
import { FRONT_STALL } from '../ecs/marketPlan';
import { evening } from '../shine';

// The middle of it is on the ground where the first customer stands.
const MIDDLE = `vec2(${FRONT_STALL.x.toFixed(2)}, ${(FRONT_STALL.z + 1.25).toFixed(2)})`;

export const isStallLit = { value: 1 };

export const STALL_UNIFORMS = { evening, isStallLit };

export const STALL_LIGHT = `
    uniform float evening;
    uniform float isStallLit;

    // Round both lanterns and all between them. Peach on snow: with more green left in it, it looked like a stain.
    vec3 stallLight(vec2 at, float snow)
    {
        vec2 off   = at - ${MIDDLE};
        off.x      = max(abs(off.x) - 1.1, 0.0);
        off       /= mix(2.7, 4.6, evening);
        float near = max(0.0, 1.0 - dot(off, off));
        float glow = near * near * mix(0.9, 1.1, evening) * isStallLit;

        return mix(vec3(1.0), mix(vec3(1.4, 1.12, 0.75), vec3(1.1, 0.94, 0.8), snow), glow);
    }
`;
