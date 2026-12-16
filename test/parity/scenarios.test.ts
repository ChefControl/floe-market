import { afterEach, expect, it, vi } from 'vitest';
import { loadGame } from '../helpers';
import { gameReader, type Game } from './gameState';
import { showReader } from './showState';
import { withFixedLuck } from './luck';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';
import { SCENARIOS, type Scenario } from './scenarios';

const SEED         = 7;
const STEPS        = [1 / 60, 1 / 30, 1 / 60, 1 / 60, 0, 1 / 45];
const SAVE_EVERY   = 10;
const DETAIL_EVERY = 600;
const WALK_KEYS    = ['d', 's', 'a', 'w'];
const WALK_EVERY   = 97;
const WALK_FOR     = 12;
const TIME_LIMIT   = 120_000;

afterEach(() =>
{
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

it.each(Object.keys(SCENARIOS))('%s plays as recorded', async name =>
{
    const recorder = await play(SCENARIOS[name]);

    expect(recorder.recording().ticks).toBe(SCENARIOS[name].ticks);
    expectSameAsRecorded(name, recorder);
}, TIME_LIMIT);

async function play(scenario: Scenario)
{
    if (scenario.lessMotion)
    {
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }));
    }

    const { game, luck } = await withFixedLuck(SEED, () => loadGame(scenario.save));
    const reader         = await gameReader(game, luck);
    const show           = scenario.withShow ? await showReader(game) : undefined;
    const recorder       = new Recorder({ hashEvery: 1, detailEvery: DETAIL_EVERY });

    if (scenario.quietFor)
    {
        game.counters.C1.trading.spawnT = game.simulation.restaurant.spawnT = scenario.quietFor;
    }

    if (scenario.holdBuy)
    {
        game.press('e');
    }

    for (let i = 0; i < scenario.ticks; i++)
    {
        goToStop(game, scenario, i);

        if (!scenario.standStill)
        {
            walk(game, i);
        }

        game.game.tick(STEPS[i % STEPS.length]);
        recorder.add({ ...reader.now(), ...show?.after(STEPS[i % STEPS.length]), saved: i % SAVE_EVERY === 0 && reader.saved() });
    }

    return recorder;
}

function goToStop(game: Game, { stops, ticks, pressBuyAt }: Scenario, tick: number)
{
    const ticksAtEach = Math.floor(ticks / stops.length);
    const visit       = tick / ticksAtEach;
    const stop        = stops[visit];

    if (stop)
    {
        game.standing.set(stop.x, stop.y ?? game.util.FY, stop.z);
    }

    if (visit === pressBuyAt)
    {
        game.press('e');
    }

    if (pressBuyAt !== undefined && visit === pressBuyAt + 1)
    {
        game.press('e', 'keyup');
    }
}

function walk(game: Game, tick: number)
{
    const key = WALK_KEYS[Math.floor(tick / WALK_EVERY) % WALK_KEYS.length];

    if (tick % WALK_EVERY === 0)
    {
        game.press(key);
    }

    if (tick % WALK_EVERY === WALK_FOR)
    {
        game.press(key, 'keyup');
    }
}
