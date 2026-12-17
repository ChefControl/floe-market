// Plays a scene twice. The first time it's recorded, with a game without graphics beside it. The second time it's drawn another way.
import { expect, vi } from 'vitest';
import { seededLuck } from '../../src/ecs/luck';
import { loadGame } from '../helpers';
import { seeded } from '../setup';
import { beachReader } from './beachState';
import { gameReader, type Game } from './gameState';
import { withFixedLuck, WHILE_LOADING } from './luck';
import { Bare, forgetCommands, noteCommands, unaskedCommands } from './mirror';
import { onGraphics, playOnOtherGraphics } from './otherGraphics';
import { ALL, playTick, ready, STEPS } from './play';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';
import type { Scenario } from './scenarios';
import { scenesReader } from './scenesState';
import { showReader } from './showState';
import { stateOf } from './state';
import { tablesReader } from './tablesState';
import { yachtReader } from './yachtState';

const SEED         = 7;
const SEEDS        = 2 ** 32;
const SAVE_EVERY   = 10;
const DETAIL_EVERY = 600;
const LOOK_EVERY   = 60;
const SAVE_KEY     = 'floe-market-v1';

export const TIME_LIMIT = 120_000;

export async function expectSameEveryWay(name: string, scenario: Scenario)
{
    if (scenario.lessMotion)
    {
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }));
    }

    const seed  = scenario.seed ?? SEED;
    const usual = await playAsUsual(name, scenario, seed);

    await playOnOtherGraphics({ scenario, seed, every: LOOK_EVERY, usual });
}

// What the rules were like, every so often.
async function playAsUsual(name: string, scenario: Scenario, seed: number)
{
    noteCommands();
    const { game, luck }   = await withFixedLuck(seed, () => onGraphics('high', () => loadGame(scenario.save)));
    const bare             = await startBare(game, scenario, seed);
    const recorder         = name in ALL ? new Recorder({ hashEvery: 1, detailEvery: DETAIL_EVERY }) : undefined;
    const { scenes, look } = await readersOf({ game, luck, scenario });
    const states: string[] = [];
    ready(game, scenario);

    for (let tick = 0; tick < scenario.ticks; tick++)
    {
        playTick({ game, scenes, scenario, tick });
        const now = look(tick);
        recorder?.add(now);

        if (tick % LOOK_EVERY === 0)
        {
            const state = stateOf(game.simulation);
            expect(stateOf(bare), `without graphics, tick ${tick}`).toEqual(state);
            states.push(JSON.stringify(state));
        }
    }

    forgetCommands();
    expect(unaskedCommands(), 'commands the player never gave').toEqual([]);

    if (recorder)
    {
        expect(recorder.recording().ticks).toBe(scenario.ticks);
        expectSameAsRecorded(name, recorder);
    }

    return states;
}

// The rules alone, told everything the player does in the drawn game.
async function startBare(game: Game, { quietFor }: Scenario, seed: number)
{
    const bare = await Bare.beside(game.simulation, localStorage.getItem(SAVE_KEY)!, seededLuck(WHILE_LOADING * SEEDS));
    bare.next = seeded(seed);

    if (quietFor)
    {
        bare.game.trade.counters.counter.spawnT = bare.game.restaurant.spawnT = quietFor;
    }

    return bare.game;
}

async function readersOf({ game, luck, scenario }: { game: Game; luck: { draws: number }; scenario: Scenario })
{
    const reader = await gameReader(game, luck);
    const show   = scenario.withShow ? await showReader(game) : undefined;
    const tables = scenario.withTables ? await tablesReader() : undefined;
    const scenes = scenario.withScenes ? await scenesReader() : undefined;
    const beach  = scenario.withBeach ? await beachReader() : undefined;
    const yacht  = scenario.withYacht ? await yachtReader() : undefined;

    const look = (tick: number) =>
    {
        const seconds = STEPS[tick % STEPS.length];

        return { ...reader.now(), ...show?.after(seconds), ...tables?.now(), ...scenes?.after(seconds), ...beach?.now(), ...yacht?.now(), saved: tick % SAVE_EVERY === 0 && reader.saved() };
    };

    return { scenes, look };
}
