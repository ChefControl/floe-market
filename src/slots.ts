import type { Moves } from './round';
import { money } from './util';

export type Sym = '🍒' | '🍋' | '🔔' | '🐟' | '💎' | '7';

export const REEL: readonly Sym[] = [
    '🍒', '🍋', '🔔', '🍒', '🐟', '🍋', '🍒', '🔔', '7', '🍒',
    '🍋', '🐟', '🍒', '🔔', '🍋', '💎', '🍒', '🐟', '🔔', '🍋',
];

export const THREE: Record<Sym, number> = { '7': 100, '💎': 50, '🐟': 25, '🔔': 15, '🍋': 10, '🍒': 8 };

export const TWO_CHERRIES = 2;

export function lineMultiplier(syms: readonly Sym[])
{
    if (syms.every(sym => sym === syms[0]))
    {
        return THREE[syms[0]];
    }

    return syms.filter(sym => sym === '🍒').length === 2 ? TWO_CHERRIES : 0;
}

export interface SlotsRound {
    readonly stake: number;

    readonly stops: readonly number[];

    readonly line: readonly Sym[];

    readonly win: number;

    settle(): Moves;
}

export function startRound(stake: number, cash: number, rng: () => number = Math.random): { round: SlotsRound; moves: Moves } | null
{
    if (!(stake > 0 && stake <= cash))
    {
        return null;
    }

    const stops = [0, 1, 2].map(() => Math.floor(rng() * REEL.length));
    const line  = stops.map(i => REEL[i]);
    const win   = stake * lineMultiplier(line);
    let owed    = win;

    const settle = (): Moves =>
    {
        const pay = owed;
        owed = 0;

        return { owed: 0, pay };
    };

    return { round: { stake, stops, line, win, settle }, moves: { take: stake, owed } };
}

export function resultLine(slotsRound: SlotsRound)
{
    const said = slotsRound.line.join(' ');

    if (slotsRound.win <= 0)
    {
        return `${said}: no luck this time.`;
    }

    return lineMultiplier(slotsRound.line) === THREE['7'] ? `Jackpot! You win ${money(slotsRound.win)}!` : `${said}: you win ${money(slotsRound.win)}!`;
}
