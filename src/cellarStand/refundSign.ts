import { MeshLambertMaterial } from 'three';
import { CORDON } from '../cellarRing/cordon';
import { copyOf, partOf } from '../models';
import { placed, still } from '../models/places';
import { written } from '../models/words';
import { canvasTex, FONT } from '../render';

const HANGS_AT = { x: 1.6, y: 0.62, z: CORDON };
const RED      = '#B5281E';

// On the chain round the ring, for the crowd. From the ring's middle.
export function refundSign()
{
    const model = placed(copyOf('refundSign'), HANGS_AT);
    written(partOf(model, 'refundWords'), new MeshLambertMaterial({ map: wordsPicture(), transparent: true, depthWrite: false }));

    return still([model]);
}

function wordsPicture()
{
    return canvasTex(256, 80, (context, width, height) =>
    {
        context.fillStyle = RED;
        context.font = `800 40px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('NO REFUNDS', width / 2, height / 2 + 3);
    }).tex;
}
