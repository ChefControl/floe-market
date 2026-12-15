import { Cargo, Flight, launch, LocatedIn, OnLanding, withdraw } from './inventory';
import { trait, type World, type Entity } from '../vendor/koota/index';

export const Wallet = trait(() => ({
  money: 0,
  /** Cash already earned but still on its way to the wallet (flying bills, a spinning bet). Saved as money. */
  inFlight: 0,
  /** The most cash this game has held at once (the scoreboard's number). */
  best: 0,
  /** Remaining time on the HUD cash "bump" animation. */
  bumpT: 0,
}));
export const Stage = trait(() => ({ n: 1 as 1 | 2 | 3 }));
export const Level = trait(() => ({ down: false }));
export const Discovered = trait(() => ({ grow: false, den: false }));
export const Yard = trait(() => ({ open: false }));
export const Upgrades = trait(() => ({
  fillets: 0,
  marketing: 0,
  training: 0,
  specials: 0,
  promo: 0,
  crew: 0,
  fertilizer: 0,
  bowls: 0,
  street: 0,
  cellarcrew: 0,
}));
export const Reviews = trait(() => [] as number[]);
export const Visits = trait(() => ({ n: 0 }));
export const Losses = trait(() => ({ down: 0 }));
export const Tipsy = trait(() => ({ t: 0, clock: 0 }));
export const Till = trait(() => ({
  taken: 0,
  takenT: 0,
  owed: 0,
  seconds: [] as number[],
  mode: 'rent' as 'rent' | 'trickle',
  /** Mr. Fugu has been bought out: the till is the player's again. */
  boughtOut: false,
  /** The cash the player had upstairs when they bought into the ring. It waits in the restaurant's till, out of reach,
   *  till they buy Mr. Fugu out: the cellar starts from no chips, whatever stage 2 made. */
  till: 0,
}));
export const RingIncome = trait(() => ({ takings: 0, takingsT: 0, idle: -1, owed: 0, paid: 0, popT: 0 }));
export const HeldStake = trait(() => ({ amount: null as number | null }));
export const SeasonState = trait(() => ({ i: 0, t: 0, k: 1, from: 0 }));
export const Calm = trait(() => ({ on: false }));

export function payments(world: World) {
  const balance = world.get(Wallet)!;
  function debit(amount: number) {
    if (!Number.isFinite(amount) || amount < 0 || amount > balance.money) throw Error('Invalid debit');
    balance.money -= amount;
  }
  function adjustPending(amount: number) {
    balance.inFlight += amount;
  }
  function restoreBalance(money: number, best = balance.best) {
    balance.money = money;
    balance.best = best;
  }
  function addMoney(value: number) {
    balance.money += value;
    balance.bumpT = 0.12;
    balance.best = Math.max(balance.money, balance.best);
  }
  return { debit, adjustPending, restoreBalance, addMoney };
}

// An earned bill is included in V7 saves from collection until settlement, even without a view.
export function collectBill(world: World, item: Entity, from?: Entity) {
  if (
    !world.has(item) ||
    !world.has(Wallet) ||
    item.has(Flight) ||
    item.has(OnLanding) ||
    item.targetFor(LocatedIn) !== from
  )
    throw Error('Invalid bill');
  const data = item.get(Cargo),
    value = data?.value;
  if (data?.kind !== 'bill' || value === undefined || !Number.isFinite(value) || value < 0)
    throw Error('Invalid bill amount');
  if (from !== undefined && (!world.has(from) || !withdraw(from, item))) throw Error('Invalid till');
  const account = payments(world);
  launch(world, item, 0.22, 0.6);
  account.adjustPending(value);
  item.add(OnLanding);
  const receipt = item.get(OnLanding)!;
  receipt.cancel = () => account.adjustPending(-value);
  receipt.commit = () => {
    account.adjustPending(-value);
    account.addMoney(value);
    item.destroy();
  };
}
