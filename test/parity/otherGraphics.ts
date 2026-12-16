// Plays a scene the way somebody else's device would show it: the player does the same, and only the drawing differs.
import { expect, vi } from 'vitest';
import { loadGame } from '../helpers';
import { withFixedLuck } from './luck';
import { playTick, ready, STEPS } from './play';
import type { Scenario } from './scenarios';
import { scenesReader } from './scenesState';
import { stateOf } from './state';

// How it's drawn. `looks` is the luck of what's only drawn, and `slower` how many times slower everything moves.
interface Drawing { graphics: string; looks: number; slower: number }

const SEED       = 7;
const LOOK_EVERY = 60;
const USUAL      = { graphics: 'high', looks: 1, slower: 1 };
const OTHER      = { graphics: 'potato', looks: 2, slower: 2 };

export const TIME_LIMIT = 120_000;

export async function expectSameOnOtherGraphics(scenario: Scenario)
{
    const usual = await statesOn(USUAL, scenario);
    const other = await statesOn({ ...OTHER, slower: scenario.readsAlong ? 1 : OTHER.slower }, scenario);
    const apart = other.findIndex((state, i) => state !== usual[i]);

    if (apart >= 0)
    {
        expect(JSON.parse(other[apart]), `tick ${apart * LOOK_EVERY}`).toEqual(JSON.parse(usual[apart]));
    }

    expect(other.length).toBe(usual.length);
}

async function statesOn(drawing: Drawing, scenario: Scenario)
{
    if (scenario.lessMotion)
    {
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }));
    }

    const load             = () => onGraphics(drawing.graphics, () => loadGame(scenario.save));
    const { game: loaded } = await withFixedLuck(scenario.seed ?? SEED, load, drawing.looks);
    const game             = drawnSlower(loaded, drawing.slower);
    const scenes           = scenario.withScenes ? await scenesReader() : undefined;
    const states: string[] = [];
    ready(game, scenario);

    for (let tick = 0; tick < scenario.ticks; tick++)
    {
        playTick({ game, scenes, scenario, tick });
        scenes?.after(STEPS[tick % STEPS.length]);

        if (tick % LOOK_EVERY === 0)
        {
            states.push(JSON.stringify(stateOf(game.simulation)));
        }
    }

    return states;
}

// The setting is read once, while the game loads.
export async function onGraphics<Loaded>(graphics: string, load: () => Promise<Loaded>)
{
    const get  = Storage.prototype.getItem;
    const kept = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? graphics : get.call(this, key);
    });

    const loaded = await load();
    kept.mockRestore();

    return loaded;
}

// Everything drawn is given less time than has gone by, and the rules all of it.
function drawnSlower(game: Awaited<ReturnType<typeof loadGame>>, slower: number)
{
    const { simulation, game: frames } = game;
    const tick                         = simulation.tick.bind(simulation);
    simulation.tick = (dt, input) => tick(dt * slower, input);

    return { ...game, game: { ...frames, tick: (dt: number) => frames.tick(dt / slower) } };
}
