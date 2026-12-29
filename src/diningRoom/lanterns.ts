import type { Mesh, Object3D } from 'three';
import { CY } from '../cellarFloor';
import { litUp } from '../cellarWalls/lamplight';
import { withoutShadow } from '../cellarWalls/pieces';
import { dice, quietly } from '../kit';
import { copyIn, copyOf, type Finished, partOf } from '../models';
import { placed } from '../models/places';

const TOP        = 0.23;
const DARK       = 0.42;
const PAINT_LUCK = 0x1A47;

const paintOf = (model: Object3D) => (partOf(litUp(model), 'lantern') as Mesh).material as Finished;

// Paints of their own, since they stay dark till she opens.
export const LANTERNS = {
    red:   quietly(() => paintOf(copyOf('diningRedLantern')), dice(PAINT_LUCK)).clone(),
    paper: quietly(() => paintOf(copyIn('diningRedLantern', 'paper')), dice(PAINT_LUCK)).clone(),
};

interface Lantern { object: Object3D; material: Finished; x: number; y: number; z: number; cord?: number }

export function lantern({ object, material, x, y, z, cord = 0.4 }: Lantern)
{
    const model  = copyOf('diningRedLantern');
    const string = partOf(model, 'cord');
    (partOf(model, 'lantern') as Mesh).material = material;
    string.position.set(0, TOP, 0);
    string.scale.y = cord;
    object.add(withoutShadow(placed(model, { x, y: CY + y, z })));
}

export function lightLanterns(isOpen: boolean)
{
    for (const paint of Object.values(LANTERNS))
    {
        paint.emissiveIntensity = isOpen ? 1 : 0;
        paint.color.setScalar(isOpen ? 1 : DARK);
    }
}
