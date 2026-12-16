// Harry's loans in the game being played (src/ecs/loan.ts), and the stake the whole club goes by.
import { deskOf } from './ecs/clubTables';
import * as rules from './ecs/loan';
import { simulation } from './simulation';

export { INTEREST, LOAN_FLOOR, LOAN_STEP, payBack } from './ecs/loan';

const { club } = simulation;
const desk     = () => deskOf(club);
const loan     = () => club.cellar.fight.den.loan;

// What's owed now, in chips (0: nothing), and what was owed when the loan was made.
export const owed        = () => loan().owed;
export const owedAtFirst = () => loan().total;
export const maxLoan     = () => rules.maxLoan(desk());
export const canRepay    = () => rules.canRepay(desk());
export const borrow      = (chips: number) => rules.borrow(desk(), chips);
export const repay       = () => rules.repay(desk());
export const heldStake   = () => rules.stakeOf(desk());
