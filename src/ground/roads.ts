import { Group } from 'three';
import { ROAD1_X, ROAD2_X } from '../ecs/marketPlan';
import { apart, dice } from '../kit';
import { roadOn } from '../landscape';
import { HOUSE_PATH_Z } from '../layout';
import { type Along, kerbs, roadPaint, startOf, stretchAt, stripsOf, surface } from './roadPieces';
import { mesh, scene } from '../render';

const ROAD_END      = 65;
const CROSSING_HALF = 0.85;

function road(x: number)
{
    const roll  = dice(0x40AD5 + Math.round(x * 100));
    const group = apart(() => new Group().add(
        ...tar(x),
        kerbs({ from: HOUSE_PATH_Z - CROSSING_HALF, to: -ROAD_END, roll }),
        kerbs({ from: HOUSE_PATH_Z + CROSSING_HALF, to: ROAD_END, roll }),
    ), roll);
    // past its two ends, it carries on, bends east and joins the road behind the hills (backdrop/land.ts)
    group.add(roadOn(x));
    group.position.x = x;
    scene.add(group);

    return group;
}

// A mesh for each stretch, so that only what's on screen is drawn.
function tar(x: number)
{
    const strips = stripsOf(x);
    const paint  = roadPaint();
    const meshes = [];
    const at     = (z: number): Along => ({ x: 0, z, right: [1, 0], metres: z });

    for (let stretch = stretchAt(-ROAD_END); stretch <= stretchAt(ROAD_END); stretch++)
    {
        const from = Math.max(-ROAD_END, startOf(stretch));
        const to   = Math.min(ROAD_END, startOf(stretch + 1));
        meshes.push(mesh({ geo: surface([[at(from), at(to)]], strips), material: paint }));
    }

    return meshes;
}

export const road1 = road(ROAD1_X);
export const road2 = road(ROAD2_X);
road2.visible = false;
