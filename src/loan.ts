import { currentFight } from './fight';
import { heldStake, holdStake } from './stake';

const COLLECT_COMPUTE_OWED_THRESHOLD = 1e-6;

export const INTEREST = 1.25;
export const  SHARE   = 0.3;
export const  STAKES  = 5;

export const LOAN_FLOOR = 10;
export const  LOAN_STEP = 5;

const compute = () => currentFight().den.loan;
// What's owed now, in chips (0: nothing), and what was owed when the loan was made.
export const owed        = () => compute().owed;
export const owedAtFirst = () => compute().total;

export const maxLoan = () => Math.max(LOAN_FLOOR, Math.floor(STAKES * heldStake() / LOAN_STEP) * LOAN_STEP);

// Works out the stake, holds it there (on walking into the Undertow: loanDesk.ts), and so the most he'll lend.
export function freezeLimit()
{
    holdStake();

    return maxLoan();
}

export const payBack = (lent: number) => Math.ceil(lent * INTEREST);

export const canBorrow = (count: number) => compute().owed <= 0 && count >= LOAN_FLOOR && count <= maxLoan();

export function borrow(count: number)
{
    count = Math.round(count);

    if (!canBorrow(count))
    {
        return 0;
    }

    compute().owed = compute().total = payBack(count);

    return count;
}

export function repay(have: number)
{
    const due = compute().owed;

    if (due <= 0 || have < due)
    {
        return 0;
    }

    compute().owed = compute().total = 0;

    return due;
}

// His share of `chips` the stall's just taken, while something's owed: three in ten, up to what's still owed.
export function collect(chips: number)
{
    if (compute().owed <= 0 || chips <= 0)
    {
        return 0;
    }

    const take = Math.min(compute().owed, chips * SHARE);
    compute().owed -= take;

    if (compute().owed < COLLECT_COMPUTE_OWED_THRESHOLD)
    {
        compute().owed = compute().total = 0;
    }

    return take;
}
