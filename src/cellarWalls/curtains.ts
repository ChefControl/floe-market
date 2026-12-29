import type { Object3D } from 'three';
import { CY } from '../cellarFloor';
import { DOORS } from '../layout';
import { meshesOf } from '../models';
import { standing } from '../models/places';
import { withoutShadow } from './pieces';

const LINTEL = 1.89;

// Hung in one of the kitchen's doorways, its front to the camera.
export function kitchenCurtain(from: 'landing' | 'arena')
{
    const { x0, x1, z0, z1 } = DOORS.find(({ a, b }) => (a === from && b === 'kitchen') || (a === 'kitchen' && b === from))!;
    const turn               = from === 'arena' ? Math.PI / 2 : 0;

    return unshaded(standing('kitchenNoren', [{ x: (x0 + x1) / 2, y: CY + LINTEL, z: (z0 + z1) / 2, turn }]));
}

// The lintel's shadow would lie across it in dark stripes.
export function unshaded(cloth: Object3D)
{
    for (const mesh of meshesOf(withoutShadow(cloth)))
    {
        mesh.receiveShadow = false;
    }

    return cloth;
}
