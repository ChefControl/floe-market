import { Group } from 'three';
import { apart, dice, quietly } from '../kit';
import { STREET } from '../ecs/restaurantPlan';
import { HALL_BOX } from '../layout';
import { copyOf, type Finished, joined, partOf, pieceOf, type Solid } from '../models';
import { followSeasons } from '../models/paint';
import { placed, still } from '../models/places';
import { snowHue } from '../season';
import { rand } from '../util';
import { GLOW, lightUp } from './glow';
import { piece } from './piece';

const LUCK = 0xC10D;

const GARDEN_Z = 18.4;
const LAMPS    = [{ x: -3.4, y: 0, z: 17.8 - GARDEN_Z }, { x: 3.4, y: 0, z: 17.8 - GARDEN_Z }];
const PINES    = [[-8.4, 22.9], [8.6, 21.9], [-8.4, 16.8], [8.6, 17.0]];
const STONES   = { count: 8, first: HALL_BOX.z1 + 1.4 - GARDEN_Z, apart: 0.95, y: -0.03 };
// Half the width and depth of the stone in its file.
const STONE = { width: 0.48, depth: 0.43 };

interface Stone { x: number; z: number; turn: number; width: number; depth: number }

export const garden = piece(0, GARDEN_Z);

const stones = Array.from({ length: STONES.count }, (_, i): Stone => ({
    x: rand(-0.3, 0.3), z: STONES.first + i * STONES.apart, turn: rand(0, 3), width: rand(.42, .55), depth: rand(.38, .5),
}));

// On past the garden's end, where the guests come from, so that the path never stops in the lawn.
const LATER       = Math.ceil((STREET.z - GARDEN_Z - STONES.first) / STONES.apart) - STONES.count + 2;
const laterStones = apart(() => Array.from({ length: LATER }, (_, i): Stone => ({
    x: rand(-0.3, 0.3), z: STONES.first + (STONES.count + i) * STONES.apart, turn: rand(0, 3), width: rand(.42, .55), depth: rand(.38, .5),
})), dice(LUCK + 1));

quietly(() =>
{
    garden.add(stoneLamps(), still([...stones, ...laterStones].map(steppingStone)), pines());
}, dice(LUCK));

function stoneLamps()
{
    const lamps = LAMPS.map(spot => placed(copyOf('stoneLantern'), spot));
    lightUp(lamps.map(lamp => partOf(lamp, 'panes')), GLOW.stone);

    return still(lamps);
}

function steppingStone({ x, z, turn, width, depth }: Stone, i: number)
{
    const kind  = i % 2 ? 'B' : 'A';
    const snow  = pieceOf('gardenSteppingStone', `snow${kind}`);
    const stone = new Group().add(pieceOf('gardenSteppingStone', `stone${kind}`), snow);
    snow.name   = 'snow';
    stone.scale.set(width / STONE.width, 1, depth / STONE.depth);

    return placed(stone, { x, y: STONES.y, z, turn });
}

// One material for all of them, so that they turn with the season together.
function pines()
{
    const pine = pieceOf('cloudPine', 'body') as Solid;
    followSeasons(pine.material as Finished, 'cloudPine').color = snowHue;

    return joined(new Group().add(...PINES.map(([x, z], i) => placed(pine.clone(), { x, y: 0, z: z - GARDEN_Z, turn: i * 1.9 + 0.4 }))));
}
