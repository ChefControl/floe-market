import type { Mesh } from 'three';
import { CY } from '../cellar';
import { litUp } from '../cellarWalls/lamplight';
import { withoutShadow } from '../cellarWalls/pieces';
import { copyOf, type Finished, partOf } from '../models';
import { placed, type Spot, standing } from '../models/places';

const HANG_AT = 2.3;
const OUT     = 0.45;

const OVER_THE_FLOOR = [[-1.0, 10.7], [1.8, 10.8], [3.6, 13.3], [6.3, 14.2], [8.8, 13.3], [5.0, 15.3]];

// On bare wires, as the restaurant reopens.
export const wireBulbs = () => withoutShadow(litUp(standing('bareBulb', OVER_THE_FLOOR.map(([x, z]) => ({ x, y: CY + HANG_AT, z })))));

// Over the stall that's out of order, where it flickers.
export function stallBulb(spot: Spot)
{
    const holder = withoutShadow(litUp(placed(copyOf('bareBulb'), spot)));
    const bulb   = partOf(holder, 'bulb') as Mesh;
    const on     = bulb.material as Finished;
    const off    = on.clone();
    off.color.setScalar(OUT);
    off.emissive.setScalar(0);

    return { holder, bulb, on, off };
}
