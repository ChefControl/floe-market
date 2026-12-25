import { Group } from 'three';
import { highBuilt } from '../graphics';
import { apart, dice } from '../kit';
import { backdrop, FROM, onHills, rad, smooth, TO } from '../landscape';
import { joined } from '../models';
import { pineAt, type PineSpot } from '../woods/pines';
import { village } from '../village';

const FLAT_LAND = 0.5;
const STEP      = 0.16;
// How much of the model's height a pine of size 1 has.
const TALL = 2.3 / 2.25;
const LUCK = 0xFA24;

export function addFarWoods()
{
    const spots: PineSpot[] = [];

    const plant = ({ size, turn, ...at }: { x: number; y: number; z: number; size: number; turn: number }) =>
    {
        spots.push({ ...at, scale: size * TALL, turn: turn * 6 });
    };

    plantHills(plant);
    let nth = 0;
    backdrop.town.add(village((x, z, size) => plant({ x, y: 0, z, size, turn: (nth++ * 0.37) % 1 })));

    // A load that starts on Potato leaves them out.
    if (highBuilt)
    {
        backdrop.pines.add(...apart(() => joined(new Group().add(...spots.map(spot => pineAt('far', spot)))).children, dice(LUCK)));
    }
}

type Plant = (pine: { x: number; y: number; z: number; size: number; turn: number }) => void;

const grove = (angle: number) => 0.07 + 0.93 * smooth(0.4, 0.62, 0.5 + 0.35 * Math.sin(rad(angle) * 9 + 0.7) + 0.2 * Math.sin(rad(angle) * 23 + 2.1));

function plantHills(plant: Plant)
{
    const roll = dice(0xB1C4D);
    let angle  = FROM + 8;

    for (let i = 0; angle < TO - 8; angle += STEP, i++)
    {
        if (roll() > grove(angle) * 0.8)
        {
            continue;
        }

        // somewhere up the slopes, more of them low down; none where the land's flat (the roads' dips, the foot)
        const up        = 0.1 + Math.pow(roll(), 1.3) * 0.82;
        const aside     = angle + (roll() - 0.5) * 0.6;
        const [x, y, z] = onHills(aside, up);
        const size      = 0.5 + roll() * roll() * 0.9;

        if (y < FLAT_LAND)
        {
            continue;
        }

        plant({ x, y: y - 0.1, z, size, turn: roll() });

        if (i % 3 === 0)
        {
            plantBeside(plant, onHills(aside + 0.5, up + 0.03), { size: size * 0.7, turn: (i * 0.37) % 1 });
        }
    }
}

function plantBeside(plant: Plant, [x, y, z]: number[], look: { size: number; turn: number })
{
    if (y > FLAT_LAND)
    {
        plant({ x, y: y - 0.1, z, ...look });
    }
}
