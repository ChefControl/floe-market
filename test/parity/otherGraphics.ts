// Plays a scene the way somebody else's device would show it: the player does the same, and only the drawing differs.
import { expect, vi } from 'vitest';
import { loadGame } from '../helpers';
import { withFixedLuck } from './luck';
import { playTick, ready, STEPS } from './play';
import type { Scenario } from './scenarios';
import { scenesReader } from './scenesState';
import { stateOf } from './state';

// Less detail, another luck for what's only drawn, and everything drawn this many times slower.
const GRAPHICS = 'potato';
const LOOKS    = 2;
const SLOWER   = 2;

// `usual` is how the rules were the first time, looked at `every` so many ticks.
export async function playOnOtherGraphics({ scenario, seed, every, usual }: { scenario: Scenario; seed: number; every: number; usual: string[] })
{
    const load             = () => onGraphics(GRAPHICS, () => loadGame(scenario.save));
    const { game: loaded } = await withFixedLuck(seed, load, LOOKS);
    const game             = drawnSlower(loaded, scenario.readsAlong ? 1 : SLOWER);
    const scenes           = scenario.withScenes ? await scenesReader() : undefined;
    ready(game, scenario);

    for (let tick = 0; tick < scenario.ticks; tick++)
    {
        playTick({ game, scenes, scenario, tick });
        scenes?.after(STEPS[tick % STEPS.length]);

        if (tick % every === 0)
        {
            expectSame(stateOf(game.simulation), usual[tick / every], tick);
        }
    }
}

function expectSame(state: unknown, usual: string, tick: number)
{
    if (JSON.stringify(state) !== usual)
    {
        expect(JSON.parse(JSON.stringify(state)), `on other graphics, tick ${tick}`).toEqual(JSON.parse(usual));
    }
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
