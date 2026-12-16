import { afterEach, expect, it, vi } from 'vitest';
import { loadGame } from '../helpers';
import { BEACH_SCENARIOS } from './beachScenarios';
import { beachReader } from './beachState';
import { CASINO_SCENARIOS } from './casinoScenarios';
import { CELLAR_SCENARIOS } from './cellarScenarios';
import { gameReader, type Game } from './gameState';
import { SCENE_SCENARIOS } from './sceneScenarios';
import { scenesReader } from './scenesState';
import { showReader } from './showState';
import { withFixedLuck } from './luck';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';
import { SCENARIOS, type Act, type Scenario } from './scenarios';
import { tablesReader } from './tablesState';
import { YACHT_SCENARIOS } from './yachtScenarios';
import { yachtReader } from './yachtState';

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

const ALL = { ...SCENARIOS, ...CASINO_SCENARIOS, ...CELLAR_SCENARIOS, ...SCENE_SCENARIOS, ...BEACH_SCENARIOS, ...YACHT_SCENARIOS };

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
        act({ game, scenes, tick: i, acts: scenario.acts });

        if (!scenario.standStill)
        {
            walk(game, i);
        }

        game.game.tick(STEPS[i % STEPS.length]);
        recorder.add({ ...reader.now(), ...show?.after(STEPS[i % STEPS.length]), ...tables?.now(), ...scenes?.after(STEPS[i % STEPS.length]), ...beach?.now(), ...yacht?.now(), saved: i % SAVE_EVERY === 0 && reader.saved() });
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

function act({ game, scenes, tick, acts = [] }: { game: Game; scenes: Awaited<ReturnType<typeof scenesReader>> | undefined; tick: number; acts: Act[] | undefined })
{
    for (const { at, click, tap, held = 0, drag, go } of acts)
    {
        if (at === tick && go)
        {
            game.standing.set(go.x, go.y!, go.z);
        }

        if (at === tick && click)
        {
            clickIfThere(click);
        }

        if (at === tick && drag)
        {
            scenes?.drag(drag);
        }

        if (at === tick && tap)
        {
            press('keydown', tap);
        }

        if (at + held === tick && tap)
        {
            press('keyup', tap);
        }
    }
}

const CODES: Record<string, string> = { ' ': 'Space', e: 'KeyE', a: 'KeyA' };

function press(type: 'keydown' | 'keyup', key: string)
{
    window.dispatchEvent(new KeyboardEvent(type, { key, code: CODES[key] ?? key, cancelable: true }));
}

function clickIfThere(selector: string)
{
    const button = document.querySelector<HTMLButtonElement>(selector);

    if (button && !button.disabled && !button.closest('[hidden]'))
    {
        button.click();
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
