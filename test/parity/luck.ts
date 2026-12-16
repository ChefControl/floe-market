import { vi } from 'vitest';
import { seeded } from '../setup';

const WHILE_LOADING = 0.37;

// Loading draws the same numbers in another order when files move, so luck only starts once the game has loaded.
export async function withFixedLuck<Loaded>(seed: number, load: () => Promise<Loaded>)
{
    const next = seeded(seed);
    const luck = { draws: 0 };
    let loaded = false;

    vi.spyOn(Math, 'random').mockImplementation(() =>
    {
        if (!loaded)
        {
            return WHILE_LOADING;
        }

        luck.draws++;

        return next();
    });

    const game = await load();
    loaded = true;

    return { game, luck };
}
