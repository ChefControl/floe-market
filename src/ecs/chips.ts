// The cellar's chips: what it earns, the piles they lie in, and the loan's share of them.
import { CHIP_SPOT, MAMA_CHIPS } from './cellarPlan';
import { CHIP } from './cellarNumbers';
import type { Cellar, Income } from './cellar';
import type { Loan, Pile } from './fightRecord';
import { restHands } from './hands';
import type { Spot } from './marketPlan';
import { earn } from './money';

export const PILE_SPOTS: Record<Pile, Spot> = { bar: CHIP_SPOT, mama: MAMA_CHIPS };
const PILES: Pile[]                         = ['bar', 'mama'];
export const PILE_REACH                     = 1.5;
const COUNTING                              = 0.025;

// Chips in one chip of the pile, and how many of those it can show.
const TOKEN               = 2;
export const TOKENS_SHOWN = 72;

const NEXT_TO_NOTHING = 1e-6;

// The loan's share of what the stall takes, while something's owed.
export const LOAN_SHARE = 0.3;

export const tokensFor = (chips: number) => (chips > 0 ? Math.min(TOKENS_SHOWN, Math.ceil(chips / TOKEN)) : 0);

// The loan takes its share of the stall's sales first. Prizes are paid out at once.
export function takeIn(cellar: Cellar, chips: number, why: Income)
{
    const { fight, wallet, rehearsal, watch } = cellar;

    if (rehearsal)
    {
        return;
    }

    const kept = why === 'bowls' ? chips - payLoan(fight.den.loan, chips) : chips;

    if (why === 'prize')
    {
        earn(wallet, Math.round(kept * CHIP));
    }
    else if (kept > 0)
    {
        fight.piles[why === 'bowls' ? 'bar' : 'mama'] += kept;
    }

    watch.earned?.(why, chips, kept);
}

export function payLoan(loan: Loan, chips: number)
{
    if (loan.owed <= 0 || chips <= 0)
    {
        return 0;
    }

    const part = Math.min(loan.owed, chips * LOAN_SHARE);
    loan.owed -= part;

    if (loan.owed < NEXT_TO_NOTHING)
    {
        loan.owed = loan.total = 0;
    }

    return part;
}

export function scoopChips(cellar: Cellar, dt: number)
{
    const { fight, player, hands } = cellar;

    for (const pile of PILES)
    {
        const { x, z } = PILE_SPOTS[pile];

        if (fight.piles[pile] > 0 && (player.x - x) ** 2 + (player.z - z) ** 2 < PILE_REACH * PILE_REACH)
        {
            hands.wait.cash -= dt;
            emptyPile(cellar, pile);
            restHands(hands, 'cash');
        }
    }
}

function emptyPile({ fight: { piles }, hands: { wait }, wallet, counts, watch }: Cellar, pile: Pile)
{
    while (wait.cash <= 0 && piles[pile] > 0)
    {
        wait.cash += COUNTING;
        const taken = Math.min(piles[pile], Math.max(TOKEN, piles[pile] / tokensFor(piles[pile])));
        piles[pile] = piles[pile] - taken < NEXT_TO_NOTHING ? 0 : piles[pile] - taken;
        counts.scooped[pile] += taken;
        earn(wallet, Math.round(taken * CHIP));
        watch.scooped?.(pile, taken);
    }
}
