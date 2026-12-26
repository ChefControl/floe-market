import { Group, type Object3D } from 'three';
import { snowLayer } from '../kit';
import { joined, meshesOf } from '../models';
import { plainerOnLow } from '../models/places';

// Things that never move, with their plainer looks for Low and their snow for both.
export function twoLooks(models: Object3D[])
{
    const high = new Group().add(...models);
    const low  = new Group();
    const snow = new Group();
    high.updateMatrixWorld(true);

    for (const model of models)
    {
        takeOut(model, 'low', low);
        takeOut(model, 'snow', snow);
    }

    const whole = plainerOnLow(high, low);

    for (const mesh of meshesOf(joined(snow)))
    {
        mesh.castShadow = false;
        whole.add(snowLayer(mesh));
    }

    return whole;
}

function takeOut(model: Object3D, name: string, to: Group)
{
    const part = model.getObjectByName(name);

    if (part)
    {
        to.attach(part);
    }
}
