import type { Spot } from './marketPlan';

const CLOSE_ENOUGH = 0.06;

export interface Stride {
    // Which way they face, in radians.
    h:      number;
    speed:  number;
    moving: boolean;
}

// Moves `at` a step towards `to`. True once they're there.
export function updWalk(stride: Stride, at: Spot, to: Spot, dt: number)
{
    const dx       = to.x - at.x;
    const dz       = to.z - at.z;
    const distance = Math.hypot(dx, dz);

    if (distance < CLOSE_ENOUGH)
    {
        stride.moving = false;

        return true;
    }

    const step = Math.min(distance, stride.speed * dt);
    at.x += dx / distance * step;
    at.z += dz / distance * step;
    stride.h = Math.atan2(dx, dz);
    stride.moving = true;

    return false;
}
