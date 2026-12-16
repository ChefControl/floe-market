// What the restaurant and the kiosk take in. In stage 3 it goes on Mr. Fugu's rent, until they've bought him out.
import { CELLAR_STAGE, type StageN } from './floorPlan';
import { earn, type Wallet } from './money';
import { addReview } from './rating';

// All of it, or (in playtests) all but a trickle.
export type RentMode = 'rent' | 'trickle';

export const TRICKLE = 0.2;

// The rate is worked out over the last three minutes.
const WINDOW = 180;

export interface Takings {
    mode:      RentMode;
    boughtOut: boolean;
    // What stage 2 made, kept for them until the buyout.
    till:      number;
    // Taken in this second, and how far into it we are.
    taken:     number;
    second:    number;
    seconds:   number[];
    // Cents that don't make a dollar yet.
    owed:      number;
}

export const newTakings = (): Takings => ({ mode: 'rent', boughtOut: false, till: 0, taken: 0, second: 0, seconds: [], owed: 0 });

export function setRentMode(takings: Takings, mode: RentMode)
{
    takings.mode = mode;
}

export function shareOf({ boughtOut, mode }: Takings, stage: StageN)
{
    if (stage < CELLAR_STAGE || boughtOut)
    {
        return 1;
    }

    return mode === 'trickle' ? TRICKLE : 0;
}

// Bills for `values`, cut down to what reaches the till (none at all, while it's all rent).
export function takeIn(takings: Takings, values: number[], stage: StageN)
{
    const share           = shareOf(takings, stage);
    const bills: number[] = [];

    for (const value of values)
    {
        takings.taken += value;
        const kept = Math.round(value * share);

        if (kept > 0)
        {
            bills.push(kept);
        }
    }

    return share === 1 ? values : bills;
}

export const takingsRate = ({ seconds }: Takings) => (seconds.length ? seconds.reduce((total, second) => total + second, 0) / seconds.length : 0);

export function updTakings(takings: Takings, { away, stage, wallet }: { away: boolean; stage: StageN; wallet: Wallet }, dt: number)
{
    if (away)
    {
        earnAway(takings, wallet, takingsRate(takings) * shareOf(takings, stage) * dt);
    }
    else
    {
        takings.owed = 0;
        noteSecond(takings, dt);
    }
}

// The market isn't played out while they're in the cellar. It earns what it has been earning.
function earnAway(takings: Takings, wallet: Wallet, earned: number)
{
    takings.owed += earned;
    const whole = Math.floor(takings.owed);

    if (whole >= 1)
    {
        earn(wallet, whole);
        takings.owed -= whole;
    }
}

function noteSecond(takings: Takings, dt: number)
{
    takings.second += dt;

    if (takings.second < 1)
    {
        return;
    }

    takings.second -= 1;
    takings.seconds.push(takings.taken);
    takings.taken = 0;

    if (takings.seconds.length > WINDOW)
    {
        takings.seconds.shift();
    }
}

// A customer's review of the restaurant or the kiosk: it only counts before the ring.
export function reviewMarket(reviews: number[], stars: number, stage: StageN)
{
    if (stage < CELLAR_STAGE)
    {
        addReview(reviews, stars);
    }
}
