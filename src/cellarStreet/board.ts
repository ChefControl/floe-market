import { MeshLambertMaterial } from 'three';
import { withoutShadow } from '../cellarWalls/pieces';
import { ARENA } from '../layout';
import { copyOf, partOf } from '../models';
import { placed, still } from '../models/places';
import { written } from '../models/words';
import { CY } from '../cellarFloor';
import { canvasTex, FONT } from '../render';

const NAILED_AT = { x: (ARENA.x0 + ARENA.x1) / 2, y: CY + 4.75, z: ARENA.z0 - 0.14 };
const CHALK     = '#F2EBDD';

// Painted by hand, over the RING sign.
export function arenaBoard()
{
    const model = placed(copyOf('arenaBoard'), NAILED_AT);
    written(partOf(model, 'arenaWords'), new MeshLambertMaterial({ map: wordsPicture(), transparent: true, depthWrite: false }));

    return withoutShadow(still([model]));
}

function wordsPicture()
{
    return canvasTex(256, 59, (context, width, height) =>
    {
        context.fillStyle = CHALK;
        context.font = `800 52px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('ARENA', width / 2, height / 2 + 4);
        context.fillStyle = 'rgba(242,235,221,.5)';
        context.fillRect(width * 0.62, height * 0.78, 3, 12);
    }).tex;
}
