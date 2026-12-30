import { CY, parts, RING } from '../cellarFloor';
import { VIP_Z } from '../ecs/cellarFurniture';
import { castNone, standing } from '../models/places';

const TOP      = CY + 0.4;
const FIRST_AT = RING.x - 3.15;
const APART    = 0.9;
const MATS     = 8;
const TRAYS    = [RING.x - 2.7, RING.x + 0.9];

// The box of the rich guests at the ringside: its mats, and their sake (the `smokingTray` model is a flask and cups).
export function raiseRichBox()
{
    const mats = Array.from({ length: MATS }, (_, i) => ({ x: FIRST_AT + i * APART, y: TOP, z: VIP_Z + 0.05 }));
    parts.vip.add(
        standing('vipBox', [{ x: RING.x, y: CY, z: VIP_Z }]),
        castNone(standing('vipMat', mats)),
        castNone(standing('smokingTray', TRAYS.map(x => ({ x, y: TOP, z: VIP_Z - 0.24 })))),
    );
}
