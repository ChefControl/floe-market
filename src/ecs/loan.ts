// Hammerhead Harry's loans. How much he lends goes by the next boss's stake, as it was when the player walked into the club.
import { nextBoss } from './cellar';
import { BOSSES, CHIP } from './cellarNumbers';
import type { Fight } from './fightRecord';
import { earn, type Wallet } from './money';

export const INTEREST   = 1.25;
export const LOAN_FLOOR = 10;
export const LOAN_STEP  = 5;
const STAKES            = 5;
const PENNY             = 1e-6;

// The stake everybody in the club goes by, in chips. Null till it's first asked for.
export interface Stake { held: number | null }

const stakeNow = (fight: Fight) => (nextBoss(fight) ?? BOSSES[BOSSES.length - 1]).stake;

export function holdStake(stake: Stake, fight: Fight)
{
    stake.held = stakeNow(fight);

    return stake.held;
}

// `isThere` is whether the player's at it.
export interface Desk { stake: Stake; fight: Fight; wallet: Wallet; isThere: boolean }

export const stakeOf = ({ stake, fight }: Desk) => stake.held ?? holdStake(stake, fight);
export const maxLoan = (desk: Desk) => Math.max(LOAN_FLOOR, Math.floor(STAKES * stakeOf(desk) / LOAN_STEP) * LOAN_STEP);
export const payBack = (lent: number) => Math.ceil(lent * INTEREST);

// What he lends for `chips` asked: nothing while they still owe him, or for too much or too little.
export function borrow(desk: Desk, chips: number)
{
    const { loan } = desk.fight.den;
    const lent     = Math.round(chips);

    if (!desk.isThere || loan.owed > 0 || chips < LOAN_FLOOR || chips > maxLoan(desk))
    {
        return 0;
    }

    loan.owed = payBack(lent);
    loan.total = loan.owed;
    earn(desk.wallet, lent * CHIP);

    return lent;
}

export const canRepay = ({ fight: { den: { loan } }, wallet }: Desk) => wallet.money >= loan.owed * CHIP - PENNY;

// All of it at once. Says how much was paid.
export function repay({ fight: { den: { loan } }, wallet, isThere }: Desk)
{
    const paid = loan.owed;

    if (!isThere || paid <= 0 || wallet.money / CHIP < paid)
    {
        return 0;
    }

    loan.owed = 0;
    loan.total = 0;
    wallet.money -= paid * CHIP;

    return paid;
}
