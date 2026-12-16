import { afterEach, expect, it, vi } from 'vitest';
import { loadGame } from '../helpers';
import { beachReader } from './beachState';
import { gameReader } from './gameState';
import { scenesReader } from './scenesState';
import { showReader } from './showState';
import { withFixedLuck } from './luck';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';
import { ALL, playTick, ready, STEPS } from './play';
import type { Scenario } from './scenarios';
import { tablesReader } from './tablesState';
import { yachtReader } from './yachtState';

const SEED         = 7;
const SAVE_EVERY   = 10;
const DETAIL_EVERY = 600;
const TIME_LIMIT   = 120_000;

afterEach(() =>
{
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

it.each(Object.keys(ALL))('%s plays as recorded', async name =>
{
    const recorder = await play(ALL[name]);

    expect(recorder.recording().ticks).toBe(ALL[name].ticks);
    expectSameAsRecorded(name, recorder);
}, TIME_LIMIT);

async function play(scenario: Scenario)
{
    if (scenario.lessMotion)
    {
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }));
    }

    const { game, luck } = await withFixedLuck(scenario.seed ?? SEED, () => loadGame(scenario.save));
    const reader         = await gameReader(game, luck);
    const show           = scenario.withShow ? await showReader(game) : undefined;
    const tables         = scenario.withTables ? await tablesReader() : undefined;
    const scenes         = scenario.withScenes ? await scenesReader() : undefined;
    const beach          = scenario.withBeach ? await beachReader() : undefined;
    const yacht          = scenario.withYacht ? await yachtReader() : undefined;
    const recorder       = new Recorder({ hashEvery: 1, detailEvery: DETAIL_EVERY });

    ready(game, scenario);

    for (let i = 0; i < scenario.ticks; i++)
    {
        playTick({ game, scenes, scenario, tick: i });
        recorder.add({ ...reader.now(), ...show?.after(STEPS[i % STEPS.length]), ...tables?.now(), ...scenes?.after(STEPS[i % STEPS.length]), ...beach?.now(), ...yacht?.now(), saved: i % SAVE_EVERY === 0 && reader.saved() });
    }

    return recorder;
}
