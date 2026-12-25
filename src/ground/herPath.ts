import { BoxGeometry, Group, type MeshLambertMaterial } from 'three';
import { HER_WALL } from '../ecs/home';
import { groundPaint } from './paint';
import { apart, dice, seasonLayer } from '../kit';
import { HALL_BOX, HOUSE_PATH_Z, YARD } from '../layout';
import { pictureOf, pieceOf } from '../models';
import { type Corner, flat, flatOnGround, paintOf } from './roadPieces';
import { mesh, scene } from '../render';
import { PAL, SNOWY, winterLight } from '../season';
import { FY } from '../util';
import { ROAD1_X, ROAD2_X, ROAD_HALF } from '../world';

const LAWN_X0 = YARD.x0 - 0.6;
const DECK_X1 = 8;

// The front yard (behind a low picket fence with a gate where the path comes in) and the path are in layout.ts.

const PATH_HALF = 0.55;
// The path's picture is two strips of it, one behind the other, this long.
const STRIP_LONG = 4.4;
const SNOW_DEEP  = 0.004;
const STONE_LONG = 0.55;
const STONES     = ['stoneA', 'stoneB', 'stoneA', 'stoneB', 'stoneC', 'stoneB', 'stoneA'];

type Stretch = [from: number, to: number];

function path(from: number, roadX: number)
{
    const stretches: Stretch[] = [[from, roadX - ROAD_HALF], [roadX + ROAD_HALF, LAWN_X0]];
    const group                = apart(() => new Group().add(...flags(stretches), ...stones(stretches, roadX)), dice(0x9A7B + Math.round(roadX * 100)));
    scene.add(group);

    return group;
}

// The flagstones, and the trodden snow that lies on them in winter.
function flags(stretches: Stretch[])
{
    const stone = paintOf('herPath', 'path');
    const snow  = stone.clone();
    snow.map = pictureOf('path-winter');

    const trodden = seasonLayer(mesh({ geo: topOf(stretches, FY + SNOW_DEEP), material: snow }), SNOWY);
    (trodden.material as MeshLambertMaterial).color = winterLight;

    return [mesh({ geo: topOf(stretches, FY), material: stone }), trodden];
}

function topOf(stretches: Stretch[], y: number)
{
    const pieces: Corner[][] = [];

    for (const [from, to] of stretches)
    {
        for (let x = from; x < to; x += STRIP_LONG)
        {
            const end  = Math.min(to, x + STRIP_LONG);
            const wide = (end - x) / STRIP_LONG;
            const row  = pieces.length % 2 / 2;
            const back = HOUSE_PATH_Z - PATH_HALF;
            const near = HOUSE_PATH_Z + PATH_HALF;
            pieces.push([[x, back, 0, row], [x, near, 0, row + 0.5], [end, near, wide, row + 0.5], [end, back, wide, row]]);
        }
    }

    return flat(pieces, y);
}

// The crossing, and the stones along both sides of the path.
function stones(stretches: Stretch[], roadX: number)
{
    const crossing = pieceOf('herPath', 'crossing');
    crossing.position.set(roadX, 0, HOUSE_PATH_Z);
    const all = new Group().add(crossing);

    for (const [from, to] of stretches)
    {
        const count = Math.max(1, Math.round((to - from) / STONE_LONG));
        const long  = (to - from) / count;

        for (let i = 0; i < count; i++)
        {
            all.add(edgeStone({ i, side: 1, x: from + (i + 0.5) * long, long }), edgeStone({ i: i + 3, side: -1, x: from + (i + 0.5) * long, long }));
        }
    }

    return flatOnGround(all);
}

function edgeStone({ i, side, x, long }: { i: number; side: number; x: number; long: number })
{
    const stone = pieceOf('herPath', STONES[i % STONES.length]);
    stone.position.set(x, 0, HOUSE_PATH_Z + side * PATH_HALF);
    stone.rotation.y = side > 0 ? 0 : Math.PI;
    stone.scale.x = long / STONE_LONG;

    return stone;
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
scene.add(apart(() => mesh({ geo:      new BoxGeometry(HER_WALL - LAWN_X0, FY + 0.02, YARD.z1 - YARD.z0 + 1.1), material: groundPaint(PAL.lawn),
    x:        (LAWN_X0 + HER_WALL) / 2, y:        (FY + 0.02) / 2 - 0.02, z:        HOUSE_PATH_Z }), dice(0x1A3B)));
