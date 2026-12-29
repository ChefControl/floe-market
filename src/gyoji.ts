import { Group } from 'three';
import { copyOf } from './models';
import { jointed } from './models/jointed';

const SHOULDER = { out: 0.29, up: 0.86, front: 0.02 };

// The referee. His second arm, at -x, holds the fan.
export function gyojiModel()
{
    const root   = new Group();
    const body   = new Group();
    const hakama = new Group();
    const arms   = [1, -1].map(side => shoulderOn(body, side));
    root.add(hakama, body);
    jointed(copyOf('gyoji'), { body, skirt: hakama, armRight: arms[0], armLeft: arms[1] }, { home: root });

    return { root, body, hakama, arms };
}

function shoulderOn(body: Group, side: number)
{
    const shoulder = new Group();
    shoulder.position.set(side * SHOULDER.out, SHOULDER.up, SHOULDER.front);
    body.add(shoulder);

    return shoulder;
}
