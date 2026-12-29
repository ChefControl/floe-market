import { Group, type Mesh, type Object3D } from 'three';
import { HEARTH, POT } from '../ecs/cellarPlan';
import { CELLAR_Y } from '../layout';
import { apart, dice } from '../kit';
import { copyOf, type Finished, partOf } from '../models';
import { lessShiny } from '../models/paint';
import { placed } from '../models/places';

const FOOT  = HEARTH.h + 0.08;
const SHEEN = 0.2;

// The great pot, and the paint of its stew, which is mixed from what's cooking.
export function greatPot()
{
    return apart(() =>
    {
        const model = placed(copyOf('chankoPot'), { x: 0, y: FOOT, z: 0 });
        const stew  = partOf(model, 'stew') as Mesh;
        const bits  = partOf(model, 'bits');
        const ladle = partOf(model, 'ladle');
        // (the lamps over the pot turned it all white)
        const paint = lessShiny(stew.material as Finished, SHEEN);
        stew.material = paint;
        ladle.name = 'potLadle';
        castNone(stew, bits, ladle);

        const pot = new Group();
        pot.position.set(POT.x, CELLAR_Y, POT.z);
        pot.add(model, filling(stew, bits));

        return { pot, paint };
    }, dice(0x907));
}

function castNone(...parts: Object3D[])
{
    for (const part of parts)
    {
        part.castShadow = false;
    }
}

// The stew and what's in it, which rise and fall with the bowls waiting (kitchenBar moves this).
function filling(...parts: Object3D[])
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
