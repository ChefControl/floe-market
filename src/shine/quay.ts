// The quay's three lamps in the evening.
import type { Group, Vector3 } from 'three';
import { apart, dice } from '../kit';
import { meshesOf } from '../models';
import { halo, lightOn, noShine, shineMesh } from '../shine';
import { V } from '../util';

const SHINE_LUCK = 0x5419E;

// Wide on the boards, though it hangs high over them, and a step in from the edge that the lamps stand on.
const LAMP = { reach: V(2.6, 7.5, 2.4), power: 1.35, cover: 0.55 };
const IN   = V(0, 0, -0.5);
// Snow is nearly white already, so the gold has to cover it: added to it, it would look green.
const SNOW = { power: 0.7, cover: 1, follows: 'snow' } as const;
const HALO = { reach: 1, power: 0.75, cover: 0.7 };

// Falls on everything that stands there: the boards, the kerb, the cargo, the booth and the snow.
export function lightQuay(quay: Group, lamps: Vector3[])
{
    const light = apart(() =>
    {
        quay.updateMatrixWorld(true);
        const shine  = noShine();
        const things = meshesOf(quay).filter(({ name }) => name !== 'tickets');
        const snow   = things.filter(({ material }) => material.name === 'Snow');
        const solid  = things.filter(({ material }) => material.name !== 'Snow');

        for (const at of lamps)
        {
            const over = at.clone().add(IN);
            lightOn(shine, solid, { at: over, ...LAMP });
            lightOn(shine, snow, { at: over, ...LAMP, ...SNOW });
            halo(shine, { at, ...HALO });
        }

        return shineMesh(shine);
    }, dice(SHINE_LUCK));

    quay.attach(light);
}
