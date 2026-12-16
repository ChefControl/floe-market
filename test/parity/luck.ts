import { vi } from 'vitest';
import { seeded } from '../setup';

const WHILE_LOADING = 0.37;

// three.js draws random numbers for every object's id. With one object fewer, all luck after it would change.
const MAKES_IDS = 'generateUUID';

// Above callerOfRandom, the mock and the spy around it.
const CALLER = 3;

// Loading draws the same numbers in another order when files move, so luck only starts once the game has loaded.
export async function withFixedLuck<Loaded>(seed: number, load: () => Promise<Loaded>)
{
    const next   = seeded(seed);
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

        luck.draws++;

        return next();
    });

    const game = await load();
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
