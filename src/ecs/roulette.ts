// Roulette: the wheel, what a colour pays, and the spin on the table.
import type { Casino } from './casino';
import { moveMoney, type Moves } from './rounds';
import type { Seat } from './seats';

export const WHEEL = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type PocketColor = 'red' | 'black' | 'green';

export const colorOf = (count: number): PocketColor =>
{
    if (count === 0)
    {
        return 'green';
    }

    if (RED.has(count))
    {
        return 'red';
    }

    return 'black';
};

export type Bet = PocketColor;

export const multiplier = (bet: Bet) => bet === 'green' ? 36 : 2;

export interface RouletteRound {
    readonly bet:   Bet;
    readonly stake: number;

    readonly pocket: number;

    readonly win: number;

    settle(): Moves;
}

export function startRound({ bet, stake, cash, rng }: { bet: Bet; stake: number; cash: number; rng: () => number }): { round: RouletteRound; moves: Moves } | null
{
    if (!(stake > 0 && stake <= cash))
    {
        return null;
    }

    const pocket = WHEEL[Math.floor(rng() * WHEEL.length)];
    const win    = colorOf(pocket) === bet ? stake * multiplier(bet) : 0;
    let owed     = win;

    const settle = (): Moves =>
    {
        const pay = owed;
        owed = 0;

        return { owed: 0, pay };
    };

    return { round: { bet, stake, pocket, win, settle }, moves: { take: stake, owed } };
}

// ---------- the table ----------

// Seconds the wheel turns.
export const SPIN_TIME = 5.6;

export interface Spin {
    t:     number;
    round: RouletteRound;
}

export interface RouletteTable {
    seat:  Seat;
    owed:  number;
    spin:  Spin | null;
    watch: {
        turning?: (dt: number) => void;
        // `rushed` when they stayed away and it's paid out before the wheel has stopped.
        landed?:  (round: RouletteRound, { rushed }: { rushed: boolean }) => void;
    };
}

export function spinWheel({ luck, account, roulette }: Casino, { bet, stake }: { bet: Bet; stake: number })
{
    const started = roulette.seat.taken && !roulette.spin ? startRound({ bet, stake, cash: account.wallet.money, rng: luck }) : null;

    if (!started)
    {
        return null;
    }

    moveMoney(account, roulette, started.moves);
    roulette.spin = { t: 0, round: started.round };

    return started.round;
}

export function runRoulette(casino: Casino, dt: number)
{
    const { spin, watch } = casino.roulette;

    if (spin)
    {
        spin.t += dt;
    }

    watch.turning?.(dt);

    if (spin && spin.t >= SPIN_TIME)
    {
        stopWheel(casino, { rushed: false });
    }
}

export function stopWheel({ account, roulette }: Casino, how: { rushed: boolean })
{
    const { spin } = roulette;

    if (spin)
    {
        roulette.spin = null;
        moveMoney(account, roulette, spin.round.settle());
        roulette.watch.landed?.(spin.round, how);
    }
}
