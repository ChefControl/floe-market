import { Wallet, payments } from './ecs/progress';
import { gameWorld, onGameStart } from './ecs/session';
export let wallet = gameWorld().get(Wallet)!;
export let { debit, adjustPending, restoreBalance, addMoney } = payments(gameWorld());
onGameStart(({world}) => {
  wallet = world.get(Wallet)!;
  ({ debit, adjustPending, restoreBalance, addMoney } = payments(world));
});
export { Wallet };
