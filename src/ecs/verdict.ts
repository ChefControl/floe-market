// The player's chances against a boss, from how many of his fans the forecast wins over.
import type { Boss } from './cellarNumbers';
import { toBeat } from './rush';

export type Verdict = 'win' | 'likelywin' | 'maybe' | 'likelylose' | 'lose';

interface Outlook { turned: number }

interface Chances {
    boss:     Boss;
    forecast: Outlook;
    // His fans, less any that Eddie keeps at home.
    crowd?:   number;
    // With the bonus from a good pot, and from a perfect one. Left out when there's no time to cook.
    cooked?:  { hearty: Outlook; perfect: Outlook };
}

// Shares of the fans it takes to beat him.
const SAFE      = 1.2;
const CLOSE     = 0.85;
const LONG_SHOT = 0.6;

export function verdict({ boss, forecast, crowd = boss.crowd, cooked }: Chances): Verdict
{
    const need  = toBeat(boss, crowd);
    const share = forecast.turned / need;

    if (share >= 1)
    {
        return share >= SAFE || forecast.turned >= crowd ? 'win' : 'likelywin';
    }

    if (cooked)
    {
        return withCooking(cooked, need);
    }

    if (share >= CLOSE)
    {
        return 'maybe';
    }

    return share >= LONG_SHOT ? 'likelylose' : 'lose';
}

function withCooking({ hearty, perfect }: { hearty: Outlook; perfect: Outlook }, need: number): Verdict
{
    if (hearty.turned >= need)
    {
        return 'maybe';
    }

    return perfect.turned >= need ? 'likelylose' : 'lose';
}
