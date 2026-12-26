import { Group, Mesh, MeshLambertMaterial, PointLight, Vector3 } from 'three';
import { apart, dice, high, mix } from '../kit';
import { TERRACES } from '../layout';
import { copyOf, meshesOf, partOf, pieceOf, type Solid } from '../models';
import { placed, standing, still } from '../models/places';
import { C } from '../palette';
import { HILL, poolDamp, poolRocks, poolWater, type RockSpot } from '../propsSpring';
import { boulder } from './boulders';
import { lampPaint } from './lampPaint';
import { meadow } from './meadow';
import { piece } from './piece';
import { addFoam, cape, shoreRocks } from './shore';
import { addSteam } from './steam';
import { painted, thread } from './water';
import { pourAt } from './waterPaint';

const SPRING     = { x: -29.6, z: 0.8 };
const POOL       = { rx: 1.85, rz: 1.5 };
const LANTERN    = { x: SPRING.x + Math.cos(2.3) * (POOL.rx + 0.8), z: SPRING.z + Math.sin(2.3) * (POOL.rz + 0.75), turn: 0.5 };
const PIPE       = { x0: SPRING.x + POOL.rx * 0.9, x1: HILL.x1 + 0.5 };
const MOUTH_Y    = HILL.y + 0.22;
const WALL_Z     = 3.275;
const PADDY      = TERRACES[2].top + 0.07;
const GLOW       = 0xFFB46A;
const DROP       = 0.34;
const LUCK       = 0xFA58;
const ROCKS_LUCK = 1650;

// Where the wall runs out, it ends in the stones that were left over.
const LEFT_OVER = [
    { x: -25.0, y: -0.1, z: 13.2, scale: 1.45, turn: 0.6 },
    { x: -24.25, y: -0.08, z: 12.75, scale: 1.0, turn: 2.4 },
    { x: -25.75, y: -0.08, z: 12.85, scale: 1.1, turn: 4.4 },
    { x: -24.4, y: -0.06, z: 13.8, scale: 0.75, turn: 1.5 },
    { x: -25.5, y: -0.05, z: 14.15, scale: 0.55, turn: 3.1 },
    { x: -23.6, y: -0.04, z: 13.35, scale: 0.45, turn: 5.0 },
];

export const hill = piece((HILL.x0 + HILL.x1) / 2, (HILL.z0 + HILL.z1) / 2);

export const springLamp = new PointLight(GLOW, 0, 12, 1.7);
springLamp.position.set(LANTERN.x, HILL.y + 2.4, LANTERN.z);

const lantern            = apart(() => copyOf('springStoneLantern'), dice(LUCK));
const panes              = apart(() => partOf(lantern, 'panes') as Solid, dice(LUCK + 1));
export const lanternGlow = apart(() => lampPaint(panes, GLOW), dice(LUCK + 2));

apart(() =>
{
    // Measured from the world's own middle, like the numbers above.
    const world = new Group();
    const pool  = new Group();
    world.position.set(-hill.position.x, 0, -hill.position.z);
    pool.position.set(SPRING.x, HILL.y, SPRING.z);
    pool.add(water());
    addSteam(pool);
    hill.add(world, slope(), cape());
    addFoam(world);
    world.add(pool, lamp(), fall(), still([...rocks(), ...shoreRocks(), ...wall()]),
        standing('bambooSpout', [{ x: (PIPE.x0 + PIPE.x1) / 2, y: HILL.y, z: SPRING.z }]));
}, dice(LUCK + 3));

function wall()
{
    return [placed(copyOf('dryStoneWall'), { x: HILL.x1, y: 0, z: WALL_Z }), ...LEFT_OVER.map(boulder)];
}

function slope()
{
    const [ground] = meshesOf(pieceOf('springHillside', 'body'));
    ground.material = meadow(ground);
    ground.castShadow = false;

    return ground;
}

// An uneven shore, deep in the middle and pale in the shallows.
function water()
{
    const pool = painted(poolWater({ ...POOL, deep: mix(0x5FB1B4, C.sea, 0.4), mid: 0x5FB1B4, rim: mix(0x7FD6D2, 0xFFFFFF, 0.3), callback: dice(0x591B) }), 'pool');
    pool.position.y = 0.04;
    high(pool, dampShore);

    return pool;
}

function dampShore()
{
    const damp = new Mesh(poolDamp(POOL.rx, POOL.rz), new MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    damp.position.y = -0.026;
    damp.receiveShadow = true;

    return damp;
}

function rocks()
{
    return poolRocks({ ...POOL, luck: dice(ROCKS_LUCK), gap: { a: 0, w: 0.16 } }).map(rock);
}

function rock({ x, z, scale, turn }: RockSpot, i: number)
{
    return boulder({ x: SPRING.x + x, y: HILL.y, z: SPRING.z + z, scale, turn }, i);
}

function lamp()
{
    const spot = { x: LANTERN.x, y: HILL.y - 0.02, z: LANTERN.z, turn: LANTERN.turn };
    panes.removeFromParent();
    panes.material = lanternGlow;
    panes.castShadow = false;

    return new Group().add(still([placed(lantern, spot)]), placed(new Group().add(panes), spot));
}

// The water falling from the pipe's mouth to the paddy.
function fall()
{
    pourAt(PIPE.x1 + DROP, SPRING.z);

    return thread(new Vector3(PIPE.x1, MOUTH_Y, SPRING.z), new Vector3(PIPE.x1 + DROP, PADDY, SPRING.z));
}
