import { stage } from './layout';
import { addReview } from './rating';
import { addMoney } from './wallet';

const TILL_SHARE_STAGE_N_LIMIT   = 3;
const FRONT_REVIEW_STAGE_N_LIMIT = 3;

export type FrontMode = 'rent' | 'trickle';

export const TRICKLE = 0.2;

export const front = {
    mode: (readMode()),

    boughtOut: false,

    till: 0,
};

function readMode(): FrontMode
{
    // (a playtest switch: the live game is always rent)
    if (!import.meta.env.DEV && import.meta.env.MODE !== 'demo')
    {
        return 'rent';
    }

    try
    {
        return new URLSearchParams(location.search).get('front') === 'trickle' ? 'trickle' : 'rent';
    }
    catch
    {
        return 'rent';
    }
}

export function tillShare()
{
    if (stage.n < TILL_SHARE_STAGE_N_LIMIT || front.boughtOut)
    {
        return 1;
    }

    return front.mode === 'trickle' ? TRICKLE : 0;
}

// Bills for `values`, cut down to what reaches the till (none at all, while it's all rent).
export const toTill = (values: number[]) =>
{
    for (const value of values)
    {
        taken += value;
    }

    const factor = tillShare();

    const collectFilter = () =>
    {
        const result = [];

        for (const value2 of values.map(value2 => Math.round(value2 * factor)))
        {
            if (value2 > 0)
            {
                result.push(value2);
            }
        }

        return result;
    };

    return factor === 1 ? values : collectFilter();
};

let taken               = 0;
let takenT              = 0;
let owed                = 0;
const seconds: number[] = [];
const WINDOW            = 180;

export const tillRate = () => (seconds.length ? seconds.reduce((total, second) => total + second, 0) / seconds.length : 0);

export function updTills({ dt, away }: { dt: number; away: boolean })
{
    if (!away)
    {
        owed = 0;

        if ((takenT += dt) < 1)
        {
            return;
        }

        takenT -= 1;
        seconds.push(taken);
        taken = 0;

        if (seconds.length > WINDOW)
        {
            seconds.shift();
        }

        return;
    }

    owed += tillRate() * tillShare() * dt;

    if (owed < 1)
    {
        return;
    }

    const whole = Math.floor(owed);
    addMoney(whole);
    owed -= whole;
}

// A customer's review of the restaurant or the kiosk: it only counts before the ring.
export function frontReview(stars: number)
{
    if (stage.n < FRONT_REVIEW_STAGE_N_LIMIT)
    {
        addReview(stars);
    }
}
