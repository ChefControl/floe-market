import { BoxGeometry, Group } from 'three';
import { HER_WALL } from './ecs/home';
import { at, Build, detail, quietly } from './kit';
import { HALL_BOX, HOUSE_PATH_Z, YARD } from './layout';
import { pathEdging } from './propsRoad';
import { mesh, scene } from './render';
import { PAL, seasonal } from './season';
import { FY } from './util';
import { ROAD1_X, ROAD2_X, ROAD_HALF } from './world';

const LAWN_X0 = YARD.x0 - 0.6;
const DECK_X1 = 8;

// The front yard (behind a low picket fence with a gate where the path comes in) and the path are in layout.ts.

const pathMat = seasonal(PAL.path);
const lawnMat = seasonal(PAL.lawn);

function path(x0: number, roadX: number)
{
    const group = new Group();
    scene.add(group);
    const road = { x0: roadX - ROAD_HALF, x1: roadX + ROAD_HALF };
    const x1   = LAWN_X0;

    for (const [first, second] of [[x0, road.x0], [road.x1, x1]])
    {
        group.add(mesh({ geo: new BoxGeometry(second - first, FY + 0.02, 1.1), material: pathMat, x: (first + second) / 2, y: (FY + 0.02) / 2 - 0.02, z: HOUSE_PATH_Z }));
    }

    group.add(mesh({ geo: new BoxGeometry(road.x1 - road.x0, FY + 0.02, 1.3), material: 0x6B7785, x: roadX, y: (FY + 0.02) / 2 - 0.02, z: HOUSE_PATH_Z }));

    for (let x = road.x0 + 0.2; x < road.x1 - 0.1; x += 0.42)
    {
        group.add(mesh({ geo: new BoxGeometry(0.22, 0.01, 1.2), material: 0xF2F5F7, x: x + 0.11, y: FY + 0.005, z: HOUSE_PATH_Z }));
    }

    // High: stones edging the path either side, up to the road and on from it to her lawn
    quietly(() =>
    {
        const build2 = new Build();

        for (const [first2, color2] of [[x0, road.x0], [road.x1, x1]])
        {
            build2.addAll(pathEdging({ x0: first2, x1: color2, half: 0.55, y: FY }), at({ x: 0, y: 0, z: HOUSE_PATH_Z }));
        }

        const edging = build2.mesh({ cast: false });
        group.add(edging);
        detail(null, edging);
    });

    return group;
}

const path1 = path(DECK_X1, ROAD1_X);
const path2 = path(HALL_BOX.x1 + 0.15, ROAD2_X);
path2.visible = false;

export function houseStage2()
{
    path1.visible = false;
    path2.visible = true;
}

// The yard: a snowy patch (a lawn out of winter), level with the path.
scene.add(mesh({ geo:      new BoxGeometry(HER_WALL - LAWN_X0, FY + 0.02, YARD.z1 - YARD.z0 + 1.1), material: lawnMat,
    x:        (LAWN_X0 + HER_WALL) / 2, y:        (FY + 0.02) / 2 - 0.02, z:        HOUSE_PATH_Z }));
