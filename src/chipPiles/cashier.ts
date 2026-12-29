import { MeshBasicMaterial } from 'three';
import { cellar, CY, later } from '../cellarFloor';
import { CASHIER } from '../ecs/cellarPlan';
import { copyOf, partOf } from '../models';
import { placed, still } from '../models/places';
import { written } from '../models/words';
import { canvasTex, FONT } from '../render';

// Where the fans change their money, its back to the wall.
later(() =>
{
    const model = placed(copyOf('chipsCashier'), { x: CASHIER.x, y: CY, z: CASHIER.z, turn: -Math.PI / 2 });
    written(partOf(model, 'sign'), new MeshBasicMaterial({ map: signPicture() }));
    cellar.add(still([model]));
});

function signPicture()
{
    return canvasTex(256, 80, (context, width, height) =>
    {
        context.fillStyle = '#15181D';
        context.fillRect(0, 0, width, height);
        context.fillStyle = '#F2C14E';
        context.font = `800 44px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('CHIPS 🐡', width / 2, height / 2 + 3);
    }).tex;
}
