// The same game twice, side by side: once with everything that draws it, and once with the rules alone.
import { afterEach, expect, it, vi } from 'vitest';
import { seededLuck } from '../src/ecs/luck';
import { loadGame } from './helpers';
import { Bare, forgetCommands, noteCommands } from './parity/mirror';
import { ALL, playTick, ready, STEPS } from './parity/play';
import { MORE_SCENES } from './parity/sceneScenarios';
import { scenesReader } from './parity/scenesState';
import { stateOf } from './parity/state';
import { seeded } from './setup';

const LOADING    = 0.37;
const SEEDS      = 2 ** 32;
const SEED       = 7;
const LOOK_EVERY = 60;
const SAVE_KEY   = 'floe-market-v1';
const TIME_LIMIT = 120_000;
const PLAYED     = { ...ALL, ...MORE_SCENES };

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
    const chance = vi.spyOn(Math, 'random').mockReturnValue(LOADING);
    const drawn  = await loadGame(scenario.save);
    chance.mockRestore();
    const bare     = new Bare(drawn.simulation, localStorage.getItem(SAVE_KEY)!, seededLuck(LOADING * SEEDS));
    const scenes   = scenario.withScenes ? await scenesReader() : undefined;
    const { luck } = await import('../src/simulation');
    luck.next = seeded(scenario.seed ?? SEED);
    bare.next = seeded(scenario.seed ?? SEED);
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
}, TIME_LIMIT);
