// Hammerhead Harry's loans (stage 3, the Undertow): the rules, on the cellar's state (fight.ts's F.den.loan); his desk
// (loanDesk.ts) is where they're made. He lends up to five of the next boss's stakes (stake.ts: about five minutes of
// the stall's takings, the price of what that boss needs, held from when you walk into the Undertow). You pay back a
// quarter again on top, and he takes it out of your sales as they come in: three chips
// in every ten the stall takes (ring.ts), till it's paid. No deadline; pay off what's left at his desk any time. One
// loan at a time. The balance bot never borrows, so none of this touches its run.
import { currentFight } from './fight';
import { heldStake, holdStake } from './stake';

/** What's paid back for each chip lent; the share of the stall's sales he takes till it's paid; and how many stakes
 *  he'll lend, at most. */
export const INTEREST = 1.25, SHARE = 0.3, STAKES = 5;
/** The least he lends, and the steps a loan goes up in (in chips). */
export const LOAN_FLOOR = 10, LOAN_STEP = 5;

const compute = () => currentFight().den.loan;
/** What's owed now, in chips (0: nothing), and what was owed when the loan was made. */
export const owed = () => compute().owed;
export const owedAtFirst = () => compute().total;
/** The most he'll lend, in chips: five of the stake held as you walked in. */
export const maxLoan = () => Math.max(LOAN_FLOOR, Math.floor(STAKES * heldStake() / LOAN_STEP) * LOAN_STEP);
/** Works out the stake, holds it there (on walking into the Undertow: loanDesk.ts), and so the most he'll lend. */
export function freezeLimit() { holdStake(); return maxLoan(); }
/** What a loan of `lent` chips is paid back with. */
export const payBack = (lent: number) => Math.ceil(lent * INTEREST);
/** Whether he'll lend `n` chips: nothing owed, and no more than his limit. */
export const canBorrow = (count: number) => compute().owed <= 0 && count >= LOAN_FLOOR && count <= maxLoan();

/** Takes out a loan of `n` chips: what's lent (0 if he won't), with a quarter again on top owed. */
export function borrow(count: number) {
  count = Math.round(count);
  if (!canBorrow(count)) return 0;
  compute().owed = compute().total = payBack(count);
  return count;
}
/** Pays off what's still owed, given `have` chips to do it with: what was paid (0 if it's not enough, or nothing's owed). */
export function repay(have: number) {
  const due = compute().owed;
  if (due <= 0 || have < due) return 0;
  compute().owed = compute().total = 0;
  return due;
}
/** His share of `chips` the stall's just taken, while something's owed: three in ten, up to what's still owed. */
export function collect(chips: number) {
  if (compute().owed <= 0 || chips <= 0) return 0;
  const take = Math.min(compute().owed, chips * SHARE);
  compute().owed -= take;
  if (compute().owed < 1e-6) compute().owed = compute().total = 0;
  return take;
}
