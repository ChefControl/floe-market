// The cellar's kitchen with a given set of things bought, stocked up and ready for a boss.
import { machineKind } from '../../src/ecs/cellar';
import { COUNTER_CAP, ING, POT_CAP, STALL_CAP } from '../../src/ecs/cellarNumbers';
import { GONG_PAD } from '../../src/ecs/cellarPlan';
import type { Fight } from '../../src/ecs/fightRecord';
import { IDLE } from '../ecs/idle';
import { bought, FLOE_SUSHI, MARKET } from '../saves';
import { gameFrom } from './report';

// How many racks, barrels and beds, and whether each line has its big upgrade.
export type Lines = [racks: number, barrels: number, beds: number, steam: 0 | 1, smoke: 0 | 1, shelves: 0 | 1];

export interface Kitchen {
    // Bosses beaten already.
    beaten: number;
    lines:  Lines;
    hires:  string[];
    // Levels of Cellar crew.
    crew:   number;
    slide?: boolean;
    fast?:  boolean;
    empty?: 'front' | 'ledge';
}

const FULL_LEDGE = 40;
const A_MOMENT   = 0.05;

// Everything that's open for each boss, in order.
export const OPEN_FOR: Kitchen[] = [
    { beaten: 0, crew: 0, lines: [6, 6, 0, 0, 0, 0], hires: ['washer', 'salter'] },
    { beaten: 1, crew: 2, lines: [6, 6, 6, 0, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'] },
    { beaten: 2, crew: 4, lines: [6, 6, 6, 1, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'], slide: true },
    { beaten: 3, crew: 6, lines: [6, 6, 6, 1, 1, 0], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], slide: true },
    { beaten: 4, crew: 8, lines: [6, 6, 6, 1, 1, 1], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], slide: true, fast: true },
];

// The player waits at the gong.
export function kitchenFor(kitchen: Kitchen)
{
    const { beaten, crew, hires, slide = false, fast = false, empty, lines } = kitchen;
    const [racks, barrels, beds, steam, smoke, shelves]                      = lines;
    const ledge                                                              = empty === 'ledge' ? 0 : FULL_LEDGE;

    const game = gameFrom({
        tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu:  2, level: 1, mods:  { cellarcrew: crew },
        ring:  {
            beaten, slide, fast, quiet:  false,
            lines:  { rice: { n: racks, up: steam, m: [] }, fish: { n: barrels, up: smoke, m: [] }, mush: { n: beds, up: shelves, m: [] } },
            hires:  Object.fromEntries(hires.map(role => [role, true])),
            pantry: { rice: ledge, fish: ledge, mush: beaten ? ledge : 0 },
        },
    });
    game.tick(A_MOMENT, IDLE);
    fillUp(game.cellar.fight, empty);
    Object.assign(game.player, { x: GONG_PAD.x, z: GONG_PAD.z });

    return game;
}

function fillUp(fight: Fight, empty: Kitchen['empty'])
{
    const hasMushrooms = fight.beaten > 0;

    if (empty !== 'front')
    {
        fight.pot = Array(POT_CAP).fill(hasMushrooms);
        fight.counter = Array(COUNTER_CAP).fill(hasMushrooms);
        fight.stall = Array(STALL_CAP).fill(hasMushrooms);
    }

    if (empty !== 'ledge')
    {
        fillMachines(fight);
    }
}

function fillMachines(fight: Fight)
{
    for (const ing of ING)
    {
        const { cap } = machineKind(fight, ing);

        for (const machine of fight.lines[ing].m)
        {
            if (ing === 'mush')
            {
                machine.ready = cap;
            }
            else
            {
                machine.items = Array(cap).fill(1);
            }
        }
    }
}
