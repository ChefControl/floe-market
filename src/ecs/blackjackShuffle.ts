// The dealer's shuffle in front of the player: three riffles, the player's cut, and the top card burned.
import { nextDue, passTime, type Beat } from './beats';
import { Shoe, type BlackjackRound, type Card } from './blackjack';
import type { BlackjackTable } from './blackjackTable';
import type { Casino } from './casino';

// Seconds for each part, for the drawing to keep to. A card slides out of the shoe in the first.
export const SLIDE        = 0.4;
export const SWEEP        = { first: 0.35, each: 0.03 };
export const GATHER       = 0.55;
export const RIFFLE       = { times: 3, apart: 0.35, flow: 0.8, rest: 0.2 };
export const SQUARE_UP    = 0.45;
export const CUT_CARD_OUT = { across: 1.1, shown: 1.2 };

const SHUFFLE_AFTER = 0.4;
const SWEPT_REST    = 0.15;
const GATHERED_REST = 0.25;
const LIFT_TOP      = 0.5;
const LOAD_PART     = 0.8;

type NextStep = { does: 'riffle'; time: number } | { does: 'gather' | 'square up' | 'offer the cut' | 'bottom on top' | 'cut card in' | 'into the shoe' | 'ready' };

export type ShuffleStep = NextStep | { does: 'sweep'; why: Shoe['due'] } | { does: 'cut'; at: number } | { does: 'burn'; card: Card };

export interface Shuffle {
    phase: 'shuffle' | 'cut' | 'load';
    steps: Beat<NextStep | { does: 'burn' }>[];
}

export function showCutCard(table: BlackjackTable)
{
    table.cutCardOut = SLIDE + CUT_CARD_OUT.across + CUT_CARD_OUT.shown;
}

// Once the shoe is due, the dealer shuffles for whoever is at the table with money to play.
export function runShuffle(table: BlackjackTable, money: number, dt: number)
{
    waitForShuffle(table, money, dt);

    if (!table.shuffle)
    {
        return;
    }

    const { steps } = table.shuffle;
    passTime(steps, dt);

    for (let step = nextDue(steps); step; step = nextDue(steps))
    {
        play(table, step);
    }
}

function waitForShuffle(table: BlackjackTable, money: number, dt: number)
{
    const { seat, shoe, round } = table;

    if (!seat.taken || table.cutCardOut > 0)
    {
        table.cutCardOut = Math.max(0, table.cutCardOut - dt);
        table.shuffleIn = SHUFFLE_AFTER;
    }
    else if (shoe.due && !table.shuffle && (!round || round.phase === 'done') && money > 0)
    {
        table.shuffleIn -= dt;

        if (table.shuffleIn <= 0)
        {
            startShuffle(table);
        }
    }
}

function startShuffle(table: BlackjackTable)
{
    const { round, shoe, watch }  = table;
    const why                     = shoe.due;
    const riffle                  = RIFFLE.apart + RIFFLE.flow + RIFFLE.rest;
    const steps: Shuffle['steps'] = [{ wait: timeToSweep(round) + SWEPT_REST, beat: { does: 'gather' } }];

    for (let time = 1; time <= RIFFLE.times; time++)
    {
        steps.push({ wait: time === 1 ? GATHER + GATHERED_REST : riffle, beat: { does: 'riffle', time } });
    }

    steps.push({ wait: riffle, beat: { does: 'square up' } }, { wait: SQUARE_UP, beat: { does: 'offer the cut' } });
    table.round = null;
    table.shuffle = { phase: 'shuffle', steps };
    shoe.shuffle();
    watch.shuffling?.({ does: 'sweep', why });
}

function timeToSweep(round: BlackjackRound | null)
{
    let cards = round?.dealer.length ?? 0;

    for (const hand of round?.hands ?? [])
    {
        cards += hand.cards.length;
    }

    return cards ? SWEEP.first + cards * SWEEP.each : 0;
}

// The cards above the cut go to the bottom, and the shoe is loaded.
export function cutShoe(table: BlackjackTable, wanted: number)
{
    const { shoe, shuffle, watch } = table;

    if (shuffle?.phase !== 'cut')
    {
        return;
    }

    const at = shoe.cut(wanted);
    shuffle.phase = 'load';
    shuffle.steps.push({ wait: LIFT_TOP, beat: { does: 'bottom on top' } }, { wait: LIFT_TOP, beat: { does: 'cut card in' } });

    for (const does of ['into the shoe', 'burn', 'ready'] as const)
    {
        shuffle.steps.push({ wait: LOAD_PART, beat: { does } });
    }

    watch.shuffling?.({ does: 'cut', at });
}

function play(table: BlackjackTable, step: NextStep | { does: 'burn' })
{
    const { shoe, watch } = table;

    if (step.does === 'burn')
    {
        const card = shoe.draw();
        watch.shuffling?.({ does: 'burn', card });

        return;
    }

    if (step.does === 'offer the cut')
    {
        table.shuffle!.phase = 'cut';
    }
    else if (step.does === 'ready')
    {
        table.shuffle = null;
    }

    watch.shuffling?.(step);
}

// They've gone for good: the dealer cuts, and the shoe is ready by the time they're back.
export function finishShuffle(table: BlackjackTable)
{
    while (table.shuffle)
    {
        if (table.shuffle.phase === 'cut')
        {
            cutShoe(table, table.shoe.dealerCut());
        }

        for (const { beat } of table.shuffle.steps.splice(0))
        {
            play(table, beat);
            table.watch.hurried?.();
        }
    }
}

// A shoe that deals these cards first, with this many of a shuffled one under them.
export function stackCards({ luck, blackjack }: Casino, cards: Card[], under: number)
{
    const rest = new Shoe(luck).left.slice(0, under).reverse();
    blackjack.shoe = Shoe.of([...cards, ...rest], luck);
}
