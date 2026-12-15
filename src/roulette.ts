import type { Moves } from './round';
import { money } from './util';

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

export function startRound({ bet, stake, cash, rng = Math.random }: { bet: Bet; stake: number; cash: number; rng?: () => number }): { round: RouletteRound; moves: Moves } | null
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

export function resultLine(rouletteRound: RouletteRound)
{
    const color = colorOf(rouletteRound.pocket);
    const name  = `${rouletteRound.pocket} ${color[0].toUpperCase()}${color.slice(1)}`;

    return rouletteRound.win > 0 ? `${name}: you win ${money(rouletteRound.win)}!` : `${name}: the house wins.`;
}
