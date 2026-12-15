import { gameWorld } from './ecs/session';
import { system } from './fight';
import { lending } from './ecs/loan';
export { INTEREST, SHARE, STAKES, LOAN_FLOOR, LOAN_STEP } from './ecs/loan';
export const {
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
} = lending(gameWorld(), system);
