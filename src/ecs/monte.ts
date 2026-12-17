// Three-Card Tommy's game: the queen's shown, swapped about and lost. Faster and longer for a bigger stake.
import type { Luck } from './luck';
import type { Moves } from './rounds';

export const WIN = 1.5;

export const SWAPS = { min: 4, max: 12 };

export const ROUNDS = 3;

export const START = 1;

export const swapsFor = (stake: number, limit: number) =>
    SWAPS.min + Math.round((SWAPS.max - SWAPS.min) * Math.max(0, Math.min(1, stake / Math.max(1, limit))));

const PAIRS: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [0, 2]];

// One round. The swaps (and so where she ends up) are picked as it starts; what it pays waits on the player's pick.
export interface MonteRound {
    readonly stake: number;

    readonly swaps: readonly (readonly [number, number])[];

    readonly queen: number;

    readonly picked: number;

    pick(i: number): Moves;

    readonly won: boolean;
}

export function startRound({ stake, cash, limit, luck }: { stake: number; cash: number; limit: number; luck: Luck }): { round: MonteRound; moves: Moves } | null
{
    if (!(stake > 0 && stake <= cash && stake <= limit))
    {
        return null;
    }

    const swaps = Array.from({ length: swapsFor(stake, limit) }, () => PAIRS[Math.min(2, Math.floor(luck() * 3))]);
    let queen   = START;

    const chooseQueen = (first: number, second: number): number =>
    {
        if (queen === first)
        {
            return second;
        }

        if (queen === second)
        {
            return first;
        }

        return queen;
    };

    for (const [first, second] of swaps)
    {
        queen = chooseQueen(first, second);
    }

    let picked              = -1;
    const round: MonteRound = {
        stake, swaps, queen,
        get picked()
        {
            return picked;
        },
        get won()
        {
            return picked === queen;
        },
        pick(i)
        {
            if (picked >= 0 || !(i >= 0 && i <= 2))
            {
                return {};
            }

            picked = Math.floor(i);

            return { pay: picked === queen ? stake * WIN : 0 };
        },
    };

    return { round, moves: { take: stake } };
}

export function placesAfter(swaps: readonly (readonly [number, number])[], count: number)
{
    const at = [0, 1, 2];

    for (const [first, second] of swaps.slice(0, count))
    {
        const ca = at.indexOf(first);
        const cb = at.indexOf(second);
        at[ca] = second;
        at[cb] = first;
    }

    return at;
}
