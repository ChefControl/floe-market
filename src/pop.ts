// The pop-in: something new grows in with a little overshoot, like a bought upgrade's machine or a new ad board.
import type { Object3D } from 'three';
import { pop } from './sfx';

const pops: { o: Object3D; t: number }[] = [];

export function popIn(object: Object3D)
{
    pop();
    object.scale.setScalar(0.01);
    pops.push({ o: object, t: 0 });
}

export function updPops(dt: number)
{
    for (let i = pops.length - 1; i >= 0; i--)
    {
        const point = pops[i];
        point.t += dt;
        const factor = Math.min(1, point.t / 0.45);
        // easeOutBack
        const c1     = 1.70158;
        const c3     = c1 + 1;
        const scale2 = 1 + c3 * Math.pow(factor - 1, 3) + c1 * Math.pow(factor - 1, 2);
        point.o.scale.setScalar(Math.max(0.01, scale2));

        if (factor >= 1)
        {
            point.o.scale.setScalar(1);
            pops.splice(i, 1);
        }
    }
}
