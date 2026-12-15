import { wallet } from './wallet';

export type Game = 'roulette' | 'blackjack' | 'slots';

export interface WorstBet {
    lost: number;
    game: Game;

    on?: string;

    broke: boolean;
    // When it was (ms since 1970).
    at:    number;
}

const KEY                      = 'floe-market-worst-bet';
const GAMES: readonly string[] = ['roulette', 'blackjack', 'slots'];

function read(): WorstBet | null
{
    try
    {
        const worstBet2 = JSON.parse(localStorage.getItem(KEY) ?? 'null') as WorstBet | null;

        return worstBet2 && typeof worstBet2.lost === 'number' && worstBet2.lost > 0 && GAMES.includes(worstBet2.game) && typeof worstBet2.at === 'number' ? worstBet2 : null;
    }
    catch
    {
        return null;
    }
}

let worst = read();

const watchers: ((worstBet2: WorstBet) => void)[] = [];

// The player's worst bet ever, or null if they've never lost a round.
export const worstBet = () => worst;

export const onWorse = (callback: (worstBet2: WorstBet) => void) =>
{
    watchers.push(callback);
};

export function scoreBet({ game, staked, paid, on }: { game: Game; staked: number; paid: number; on?: string })
{
    const lost = staked - paid;

    if (lost <= 0 || (worst && worst.lost >= lost))
    {
        return false;
    }

    worst = { lost, game, ...(on ? { on } : {}), broke: wallet.money <= 0, at: Date.now() };

    try
    {
        localStorage.setItem(KEY, JSON.stringify(worst));
    }
    catch
    {
        // kept for this visit
    }

    for (const watcher of watchers)
    {
        watcher(worst);
    }

    return true;
}

export function betOn(second: { game: Game; on?: string })
{
    if (second.on)
    {
        return `on ${second.on[0].toUpperCase()}${second.on.slice(1)}`;
    }

    return second.game === 'slots' ? 'at the slots' : `at ${second.game}`;
}

export function forgetWorst()
{
    worst = null;

    try
    {
        localStorage.removeItem(KEY);
    }
    catch
    {
        // nothing kept
    }
}
