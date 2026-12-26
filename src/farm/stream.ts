import { Group, Vector3 } from 'three';
import { apart, dice } from '../kit';
import { CHANNEL_X, FARM_DOOR, HALL_BOX, PATH_X, QUAY, TERRACE_Z, TERRACES } from '../layout';
import { copyOf, pieceOf } from '../models';
import { placed, still } from '../models/places';
import { rand } from '../util';
import { HOUSE } from './house';
import { kerb } from './kerb';
import { mouth } from './mouth';
import { piece } from './piece';
import { running, thread } from './water';
import { pourAt } from './waterPaint';

const LUCK     = 0xFA56;
const DOOR_Z   = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2;
const LEVEL    = 0.055;
const WIDE     = 0.6;
const BESIDE   = 0.37;
const WHEEL    = { x: HOUSE.x + 3.3, z: HOUSE.z - 0.4, posts: 0.7 };
const SHORE    = QUAY.z0;
const BEND     = { round: 0.8, steps: 6 };
const HUT      = { east: HOUSE.x + 2.1, north: HOUSE.z - 1.7 };
const STEP_X   = (PATH_X.x0 + PATH_X.x1) / 2;
const STEPS    = { wide: 0.42 / 0.48, deep: 0.36 / 0.43 };
const BRIDGE_X = (PATH_X.x1 - 0.2 + HALL_BOX.x0) / 2;

// The middle field's overflow: a bamboo pipe through its bank, and a ditch that runs in under the hut to turn the wheel.
const RACE = { x: -18.4, from: TERRACE_Z.z1 + 0.42 };
const PIPE = { y: 0.42, z: TERRACE_Z.z1 + 0.02, long: 0.36, thick: 0.7, mouth: { y: 0.44, z: TERRACE_Z.z1 + 0.62 }, falls: 0.2 };

// The last field's own way out, under a slatted cover on the path.
const DRAIN = { z: (TERRACE_Z.z0 + TERRACE_Z.z1) / 2, from: TERRACES[0].x1 + 0.02, wide: 0.42, cover: 0.03 };

// The water from the wheel to the sea, the stepping stones along the terraces, and the bridge to the farm door.
export const ways = piece(CHANNEL_X, DOOR_Z);

const world = new Group();
world.position.set(-CHANNEL_X, 0, -DOOR_Z);
ways.add(world);

const race    = [flat(RACE.x, RACE.from), flat(RACE.x, HUT.north)];
const ditch   = [flat(HUT.east, WHEEL.z), ...bend(), flat(CHANNEL_X, QUAY.z1)];
const drain   = [flat(DRAIN.from, DRAIN.z), flat(CHANNEL_X - WIDE / 2, DRAIN.z)];
const culvert = [flat(CHANNEL_X, QUAY.z1), flat(CHANNEL_X, SHORE)];

apart(() =>
{
    pourAt(RACE.x, PIPE.mouth.z + PIPE.falls);
    world.add(still([
        ...kerbs(race), headstone(), ...kerbs(ditch), ...stepSpots().map(steppingStone),
        placed(copyOf('farmBridge'), { x: BRIDGE_X, y: 0, z: DOOR_Z }),
        placed(copyOf('pallet'), { x: STEP_X, y: DRAIN.cover, z: DRAIN.z }),
    ]), running(race, WIDE), running(ditch, WIDE), running(drain, DRAIN.wide), overflow(), outToSea());
}, dice(LUCK));

// It would show between the quay's boards, so it's there only until the quay is.
export const seaEdges = apart(() => new Group().add(still(kerbs(culvert)), running(culvert, WIDE)), dice(LUCK + 1));
world.add(seaEdges);

function flat(x: number, z: number)
{
    return new Vector3(x, LEVEL, z);
}

// Round the corner from the wheel, then north along the restaurant.
function bend()
{
    const points = [];

    for (let i = 0; i <= BEND.steps; i++)
    {
        const angle = i / BEND.steps * Math.PI / 2;
        points.push(flat(CHANNEL_X - BEND.round + Math.sin(angle) * BEND.round, WHEEL.z - BEND.round + Math.cos(angle) * BEND.round));
    }

    return points;
}

// Across the end of the ditch, under the pipe.
function headstone()
{
    return placed(pieceOf('channelKerb', 'stoneB'), { x: RACE.x, y: 0, z: RACE.from, turn: Math.PI / 2 });
}

function overflow()
{
    const pipe     = placed(still([copyOf('bambooSpout')]), { x: RACE.x, y: PIPE.y, z: PIPE.z, turn: -Math.PI / 2 });
    const { y, z } = PIPE.mouth;
    pipe.scale.set(PIPE.long, PIPE.thick, PIPE.thick);

    return new Group().add(pipe, thread(new Vector3(RACE.x, y, z), flat(RACE.x, z + PIPE.falls)));
}

function outToSea()
{
    const fan = mouth();
    fan.position.set(CHANNEL_X, 0, SHORE);

    return fan;
}

function kerbs(line: Vector3[])
{
    return [-1, 1].flatMap(side => kerb(line, { off: BESIDE, side, clear }));
}

function clear({ x, z }: Vector3)
{
    const atWheel = Math.abs(x - WHEEL.x) < WHEEL.posts && Math.abs(z - WHEEL.z) < 1;
    const atDrain = x < CHANNEL_X && Math.abs(z - DRAIN.z) < DRAIN.wide / 2;

    return !atWheel && !atDrain;
}

function stepSpots()
{
    const spots = [];

    for (let z = TERRACE_Z.z0 - 0.3; z < TERRACE_Z.z1 + 1.2; z++)
    {
        spots.push({ x: STEP_X + rand(-0.08, 0.08), y: 0, z, turn: rand(0, 3) });
    }

    return spots;
}

function steppingStone(spot: ReturnType<typeof stepSpots>[number], i: number)
{
    const stone = placed(pieceOf('gardenSteppingStone', i % 2 ? 'stoneB' : 'stoneA'), spot);
    stone.scale.set(STEPS.wide, 1, STEPS.deep);

    return stone;
}
