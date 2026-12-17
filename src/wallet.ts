// The player's money, for the parts of the game that haven't moved to src/ecs.
import { earn } from './ecs/money';
import { simulation } from './simulation';

export const { wallet } = simulation;

export const addMoney = (value: number) => earn(wallet, value);
