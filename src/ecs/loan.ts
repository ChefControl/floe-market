import type { World } from '../vendor/koota/index';
import { HeldStake } from './progress';
import type { fightSystem } from './fight';
/** What's paid back for each chip lent; the share of the stall's sales he takes till it's paid; and how many stakes
 *  he'll lend, at most. */
export const INTEREST = 1.25,
  SHARE = 0.3,
  STAKES = 5;
/** The least he lends, and the steps a loan goes up in (in chips). */
export const LOAN_FLOOR = 10,
  LOAN_STEP = 5;

export function lending(w: World, fight: ReturnType<typeof fightSystem>) {
  const stake = w.get(HeldStake)!;
  const stakeNow = () => (fight.nextBoss() ?? fight.BOSSES[fight.BOSSES.length - 1]).stake;
  function holdStake() {
    return (stake.amount = stakeNow());
  }
  const heldStake = () => stake.amount ?? holdStake();
  const L = () => fight.F.den.loan;
  /** What's owed now, in chips (0: nothing), and what was owed when the loan was made. */
  const owed = () => L().owed;
  const owedAtFirst = () => L().total;
  /** The most he'll lend, in chips: five of the stake held as you walked in. */
  const maxLoan = () => Math.max(LOAN_FLOOR, Math.floor((STAKES * heldStake()) / LOAN_STEP) * LOAN_STEP);
  /** Works out the stake, holds it there (on walking into the Undertow: loanDesk.ts), and so the most he'll lend. */
  function freezeLimit() {
    holdStake();
    return maxLoan();
  }
  /** What a loan of `lent` chips is paid back with. */
  const payBack = (lent: number) => Math.ceil(lent * INTEREST);
  /** Whether he'll lend `n` chips: nothing owed, and no more than his limit. */
  const canBorrow = (n: number) => L().owed <= 0 && n >= LOAN_FLOOR && n <= maxLoan();

  /** Takes out a loan of `n` chips: what's lent (0 if he won't), with a quarter again on top owed. */
  function borrow(n: number) {
    n = Math.round(n);
    if (!canBorrow(n)) return 0;
    L().owed = L().total = payBack(n);
    return n;
  }
  /** Pays off what's still owed, given `have` chips to do it with: what was paid (0 if it's not enough, or nothing's owed). */
  function repay(have: number) {
    const due = L().owed;
    if (due <= 0 || have < due) return 0;
    L().owed = L().total = 0;
    return due;
  }
  /** His share of `chips` the stall's just taken, while something's owed: three in ten, up to what's still owed. */
  function collect(chips: number) {
    if (L().owed <= 0 || chips <= 0) return 0;
    const take = Math.min(L().owed, chips * SHARE);
    L().owed -= take;
    if (L().owed < 1e-6) L().owed = L().total = 0;
    return take;
  }

  return {
    holdStake,
    heldStake,
    stakeNow,
    owed,
    owedAtFirst,
    maxLoan,
    freezeLimit,
    payBack,
    canBorrow,
    borrow,
    repay,
    collect,
  };
}
