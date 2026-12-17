import { vi } from 'vitest';
import { seeded } from '../setup';

export const WHILE_LOADING = 0.37;

// three.js draws random numbers for every object's id. With one object fewer, all luck after it would change.
const MAKES_IDS = 'generateUUID';

// Above callerOfRandom, the mock and the spy around it.
const CALLER = 3;

// Luck only starts once the game has loaded. `draws` counts what the rules took, and `looks` is the seed for what's drawn.
export async function withFixedLuck<Loaded>(seed: number, load: () => Promise<Loaded>, looks = seed + 2)
{
    const next   = seeded(looks);
    const nextId = seeded(seed + 1);
    const luck   = { draws: 0 };
    let loaded   = false;

    vi.spyOn(Math, 'random').mockImplementation(() =>
    {
        if (!loaded)
        {
            return WHILE_LOADING;
        }

        if (callerOfRandom() === MAKES_IDS)
        {
            return nextId();
        }

        return next();
    });

    const game            = await load();
    const { luck: rules } = await import('../../src/simulation');
    const ruling          = seeded(seed);

    rules.next = () =>
    {
        luck.draws++;

        return ruling();
    };

    loaded = true;

    return { game, luck };
}

// The function that asked for a random number.
function callerOfRandom()
{
    const { prepareStackTrace, stackTraceLimit } = Error;
    let caller: string | null                    = null;

    Error.stackTraceLimit = CALLER + 1;

    Error.prepareStackTrace = (_, calls) =>
    {
        caller = calls[CALLER]?.getFunctionName() ?? null;

        return '';
    };

    void new Error('Who is calling?').stack;
    Error.prepareStackTrace = prepareStackTrace;
    Error.stackTraceLimit = stackTraceLimit;

    return caller;
}
