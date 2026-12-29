import { Group, type Mesh } from 'three';
import { HEARTH, POT } from '../ecs/cellarPlan';
import { CELLAR_Y } from '../layout';
import { apart, dice } from '../kit';
import { copyOf, type Finished, partOf } from '../models';
import { placed } from '../models/places';

const FOOT = HEARTH.h + 0.08;

// The great pot, and the paint of its stew, which is mixed from what's cooking.
export function greatPot()
{
    return apart(() =>
    {
        const model = placed(copyOf('chankoPot'), { x: 0, y: FOOT, z: 0 });
        const stew  = partOf(model, 'stew') as Mesh;
        const ladle = partOf(model, 'ladle');
        const paint = (stew.material as Finished).clone();
        stew.material = paint;
        ladle.name = 'potLadle';

        const pot = new Group();
        pot.position.set(POT.x, CELLAR_Y, POT.z);
        pot.add(model, filling(stew, partOf(model, 'bits')));

        return { pot, paint };
    }, dice(0x907));
}

// The stew and what's in it, which rise and fall with the bowls waiting (kitchenBar moves this).
function filling(...parts: Mesh['children'])
{
    const fill = new Group();
    fill.name = 'potFill';

    for (const part of parts)
    {
        part.position.y += FOOT;
        fill.add(part);
    }

    return fill;
}
