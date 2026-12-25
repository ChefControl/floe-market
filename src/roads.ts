import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { roadOn } from './landscape';
import { ROAD1_X, ROAD2_X, ROAD_HALF } from './ecs/marketPlan';
import { high, quietly, seasonLayer } from './kit';
import { HOUSE_PATH_Z } from './layout';
import { bake, mesh, scene, type Part } from './render';
import { road as roadProp } from './propsRoad';
import { SNOWY } from './season';

const ROAD_Z_LIMIT = 64;

const dashGeo = new PlaneGeometry(0.12, 0.9);
const dashMat = new MeshBasicMaterial({ color: 0xE8EEF2 });

function road(x: number)
{
    const group2 = new Group();
    group2.position.x = x;
    scene.add(group2);
    const mesh4 = mesh({ geo: new PlaneGeometry(ROAD_HALF * 2, 130), material: 0x6B7785 });
    mesh4.rotation.x = -Math.PI / 2;
    group2.add(mesh4);
    const dashes: Part[] = [];

    for (let z = -64; z < ROAD_Z_LIMIT; z += 2.2)
    {
        dashes.push({ geo: dashGeo, at: [0, 0.01, z], rot: [-Math.PI / 2, 0, 0] });
    }

    const lines = new Mesh(bake(dashes), dashMat);
    group2.add(lines);
    const low = quietly(() => new Group());
    low.add(mesh4, lines);
    group2.add(low);
    high(group2, () =>
    {
        const hi                  = new Group();
        const { road: tar, snow } = roadProp(130, ROAD_HALF, [HOUSE_PATH_Z]);
        hi.add(tar.mesh({ cast: false }), seasonLayer(snow.mesh({ cast: false }), SNOWY));

        return hi;
    }, low);

    return group2;
}

export const road1 = road(ROAD1_X);
export const road2 = road(ROAD2_X);
road2.visible = false;
// past its two ends, each carries on, bends east and joins the road behind the hills (backdropLand.ts)
road1.add(roadOn(ROAD1_X));
road2.add(roadOn(ROAD2_X));
