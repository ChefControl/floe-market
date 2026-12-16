// The player's money, and the tills customers pay into.
import type { Entity, World } from '../vendor/koota/index';
import { Cargo, type CargoData, lastIn, roomIn, stockOf, tossIn, type Toss } from './goods';

export interface Wallet {
    money:    number;
    // On its way to the player: theirs already, though not theirs to spend.
    inFlight: number;
    // The most they've ever had at once.
    best:     number;
    // How many times money has come in, so a view knows when some has.
    gains:    number;
}

export const newWallet = (): Wallet => ({ money: 0, inFlight: 0, best: 0, gains: 0 });

export function earn(wallet: Wallet, value: number)
{
    wallet.money += value;
    wallet.best = Math.max(wallet.best, wallet.money);
    wallet.gains++;
}

export const valueOf = (cargo: CargoData) => cargo.value ?? 0;

export function cashIn(cash: Entity)
{
    const { landed, inbound } = stockOf(cash);
    let sum                   = 0;

    for (const bill of landed)
    {
        sum += valueOf(bill.get(Cargo)!);
    }

    for (const bill of inbound)
    {
        sum += valueOf(bill.get(Cargo)!);
    }

    return sum;
}

export interface Payment {
    world:  World;
    cash:   Entity;
    values: readonly number[];
    toss:   Toss;
    // How much longer each bill flies than the one before.
    gap:    number;
}

// Pays a bill for each value. Once the till is full, its top bill takes the money instead, and there's no new one.
export function payInto({ world, cash, values, toss, gap }: Payment): (Entity | null)[]
{
    const bills: (Entity | null)[] = [];

    for (const [i, value] of values.entries())
    {
        const top = roomIn(cash) > 0 ? null : lastIn(cash);

        if (top)
        {
            addValue(top, value);
            bills.push(null);
            continue;
        }

        const duration = roomIn(cash) > 0 ? toss.duration + i * gap : toss.duration;
        bills.push(tossIn({ world, stock: cash, cargo: { kind: 'bill', value }, toss: { ...toss, duration } }));
    }

    return bills;
}

export function addValue(bill: Entity, more: number)
{
    const cargo = bill.get(Cargo)!;
    cargo.value = valueOf(cargo) + more;
}
