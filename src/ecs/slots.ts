// The slot machine: its reels, what a line pays, and the pull it's on.
import type { Casino } from './casino';
import { moveMoney, type Moves } from './rounds';
import type { Seat } from './seats';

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

export function startRound(stake: number, cash: number, rng: () => number): { round: SlotsRound; moves: Moves } | null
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

// ---------- the machine ----------

// Seconds until each reel stops.
export const REELS_STOP = [1.0, 1.4, 1.8];
const LAST_STOPS        = Math.max(...REELS_STOP);

export interface Pull {
    t:     number;
    round: SlotsRound;
}

export interface SlotMachine {
    seat:  Seat;
    owed:  number;
    pull:  Pull | null;
    watch: {
        turning?: (dt: number) => void;
        stopped?: (round: SlotsRound) => void;
    };
}

export function pullLever({ luck, account, slots }: Casino, stake: number)
{
    const started = slots.seat.taken && !slots.pull ? startRound(stake, account.wallet.money, luck) : null;

    if (!started)
    {
        return null;
    }

    moveMoney(account, slots, started.moves);
    slots.pull = { t: 0, round: started.round };

    return started.round;
}

export function runSlots(casino: Casino, dt: number)
{
    const { pull, watch } = casino.slots;

    if (pull)
    {
        pull.t += dt;
    }

    watch.turning?.(dt);

    if (pull && pull.t >= LAST_STOPS)
    {
        stopReels(casino);
    }
}

export function stopReels({ account, slots }: Casino)
{
    const { pull } = slots;

    if (pull)
    {
        slots.pull = null;
        moveMoney(account, slots, pull.round.settle());
        slots.watch.stopped?.(pull.round);
    }
}
