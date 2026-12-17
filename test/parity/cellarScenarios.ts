import { BAR_PAD, BIN_PADS, CHIP_SPOT, COUNTER_PAD, GONG_PAD, LADDER_PAD, machinePad, POT_PAD } from '../../src/ecs/cellarPlan';
import { CELLAR_Y, HATCH_AT } from '../../src/ecs/floorPlan';
import { bought, FLOE_SUSHI, MARKET } from '../helpers';
import type { Act, Scenario, Stop } from './scenarios';

// About as many ticks as go by in a second.
const SECOND = 49;

const TILES = bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo');
const CREW  = { washer: true, salter: true, picker: true, attendant: true, cook: true };

const below = ({ x, z }: Stop) => ({ x, z, y: CELLAR_Y });

function taps({ key, from, to, every }: { key: string; from: number; to: number; every: number })
{
    const acts: Act[] = [];

    for (let at = from * SECOND; at < to * SECOND; at += every)
    {
        acts.push({ at, tap: key });
    }

    return acts;
}

// Pushes, then slams. Neither does anything until the finish lets it.
const finish = [...taps({ key: ' ', from: 20, to: 60, every: 9 }), ...taps({ key: 'ArrowDown', from: 20, to: 60, every: 5 })];

export const CELLAR_SCENARIOS: Record<string, Scenario> = {
    'a fight won and finished by hand': {
        save: {
            money:  0, tiles:  TILES, fugu:   2, level:  1, learnt: [],
            ring:   { beaten: 1, tier: 2, slide: true, sparred: true, hires: CREW, lines: { rice: { n: 4, up: 1 }, fish: { n: 4, up: 1 }, mush: { n: 3, up: 0 } }, pantry: { rice: 24, fish: 24, mush: 24 }, pot: Array(40).fill(true), counter: Array(40).fill(true), stall: Array(30).fill(true) },
        },
        stops:      [GONG_PAD, GONG_PAD, GONG_PAD, CHIP_SPOT].map(below),
        ticks:      90 * SECOND, standStill: true, pressBuyAt: 0, withShow:   true, acts:       finish,
    },
    'the kitchen below by hand, and up the ladder': {
        save: {
            money:  5000, tiles:  TILES, fugu:   2, level:  1, learnt: [], pile:   4,
            ring:   { beaten: 1, tier: 1, sparred: true, lines: { rice: { n: 3, up: 0 }, fish: { n: 2, up: 0 }, mush: { n: 2, up: 0 } }, pantry: { rice: 23, fish: 8, mush: 8 }, counter: [true, false, true, false, false, true, false], stall: [true, false] },
        },
        stops: [
            ...[BIN_PADS.rice, machinePad('rice', 0, 3), BIN_PADS.fish, machinePad('fish', 0, 2), machinePad('rice', 0, 3), machinePad('fish', 0, 2), machinePad('mush', 1, 2)].map(below),
            ...[POT_PAD, COUNTER_PAD, BAR_PAD, POT_PAD, COUNTER_PAD, BAR_PAD, CHIP_SPOT, machinePad('mush', 0, 2), COUNTER_PAD, LADDER_PAD].map(below),
            { x: HATCH_AT.x, z: HATCH_AT.z + 1.3 }, { x: HATCH_AT.x, z: HATCH_AT.z + 1.3 }, HATCH_AT, ...[POT_PAD, BAR_PAD].map(below),
        ],
        ticks: 132 * SECOND, standStill: true,
    },
};
