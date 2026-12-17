import { PAD } from '../../src/ecs/rally';
import { FY } from '../../src/ecs/floorPlan';
import { RAIN_PAD } from '../../src/ecs/home';
import { bought, FLOE_SUSHI, MARKET } from '../helpers';
import type { Act, Scenario } from './scenarios';

const PLAY = '#matkot .k-btn:nth-child(1)';
const HIT  = '#matkot .k-btn:nth-child(2)';

const ON_DECK   = { x: 0, z: 0 };
const ON_SAND   = { x: PAD.x, z: PAD.z + 0.3, y: 0 };
const OFF_COURT = { x: PAD.x, z: PAD.z + 4, y: 0 };
const HER_HOUSE = { x: RAIN_PAD.x, z: RAIN_PAD.z, y: FY };

// When the ball was there to be hit, found by playing it once. Autumn comes at about tick 1363.
const FIRST_RALLY  = [154, 271, 380, 483, 580];
const TOO_EARLY    = 628;
const SECOND_RALLY = [814];
const INTO_AUTUMN  = [1015, 1130, 1239, 1342];

const hits = (ticks: number[]): Act[] => ticks.map(at => ({ at, click: HIT }));

export const BEACH_SCENARIOS: Record<string, Scenario> = {
    'rallies on the beach, and autumn coming during one': {
        save:       { money: 900, tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI), season: 2, seasonT: 276, matkot: 2, learnt: [] },
        stops:      [ON_DECK],
        ticks:      2600,
        standStill: true,
        withBeach:  true,
        acts:       [
            // (the beach is there from the first tick on)
            { at: 5, go: ON_SAND }, { at: 50, click: PLAY }, ...hits(FIRST_RALLY), ...hits([TOO_EARLY]),
            { at: 710, click: PLAY }, ...hits(SECOND_RALLY), { at: 877, tap: 'Escape' },
            { at: 879, go: OFF_COURT }, { at: 909, go: ON_SAND }, { at: 910, click: PLAY }, ...hits(INTO_AUTUMN),
            { at: 1700, go: HER_HOUSE }, { at: 2300, go: OFF_COURT },
        ],
    },
};
