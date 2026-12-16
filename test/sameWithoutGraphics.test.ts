// The same game twice, side by side: once with everything that draws it, and once with the rules alone.
import { afterEach, expect, it, vi } from 'vitest';
import { seededLuck } from '../src/ecs/luck';
import { loadGame } from './helpers';
import { MORE_CASINO } from './parity/casinoScenarios';
import { withFixedLuck, WHILE_LOADING } from './parity/luck';
import { Bare, forgetCommands, noteCommands, unaskedCommands, unusedCommands } from './parity/mirror';
import { ALL, playTick, ready, STEPS } from './parity/play';
import { MORE_SCENES } from './parity/sceneScenarios';
import { scenesReader } from './parity/scenesState';
import { stateOf } from './parity/state';
import { seeded } from './setup';

const SEEDS      = 2 ** 32;
const SEED       = 7;
const LOOK_EVERY = 60;
const SAVE_KEY   = 'floe-market-v1';
const TIME_LIMIT = 120_000;
const PLAYED     = { ...ALL, ...MORE_CASINO, ...MORE_SCENES };

afterEach(() =>
{
    forgetCommands();
    vi.unstubAllGlobals();
});

it.each(Object.keys(PLAYED))('%s goes the same way without any graphics', async name =>
{
    const scenario = PLAYED[name];

    if (scenario.lessMotion)
    {
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }));
    }

    noteCommands();
    const seed            = scenario.seed ?? SEED;
    const { game: drawn } = await withFixedLuck(seed, () => loadGame(scenario.save));
    const bare            = await Bare.beside(drawn.simulation, localStorage.getItem(SAVE_KEY)!, seededLuck(WHILE_LOADING * SEEDS));
    const scenes          = scenario.withScenes ? await scenesReader() : undefined;
    bare.next = seeded(seed);
    ready(drawn, scenario);

    if (scenario.quietFor)
    {
        bare.game.trade.counters.counter.spawnT = bare.game.restaurant.spawnT = scenario.quietFor;
    }

    for (let tick = 0; tick < scenario.ticks; tick++)
    {
        playTick({ game: drawn, scenes, scenario, tick });
        scenes?.after(STEPS[tick % STEPS.length]);

        if (tick % LOOK_EVERY === 0)
        {
            expect(stateOf(bare.game), `tick ${tick}`).toEqual(stateOf(drawn.simulation));
        }
    }

    expect(unaskedCommands(), 'commands the player never gave').toEqual([]);
}, TIME_LIMIT);

// Goes by the scenes above, so it's the last one here.
it('gives every command in some scene', () => expect(unusedCommands()).toEqual([]));
