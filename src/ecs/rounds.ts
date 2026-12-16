// The money of the casino's rounds. Whatever a round owes is the player's already, so a save in the middle keeps it.
import { earn, type Wallet } from './money';

// What a round takes off the player, what it'll pay them at least, and what it pays out.
export interface Moves {
    take?: number;
    owed?: number;
    pay?:  number;
}

export interface Account {
    wallet: Wallet;
    // How much more they've lost than won since they last cried about it.
    losses: { down: number };
}

// What one game owes the player for the round on its table.
export interface Debt {
    owed: number;
}

export function moveMoney({ wallet, losses }: Account, debt: Debt, { take = 0, owed, pay = 0 }: Moves)
{
    losses.down = Math.max(0, losses.down + take - pay);
    wallet.money -= take;

    if (owed !== undefined)
    {
        wallet.inFlight += owed - debt.owed;
        debt.owed = owed;
    }

    if (pay)
    {
        earn(wallet, pay);
    }
}
