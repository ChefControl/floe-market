// A hand of blackjack as it's played out on the table: every card takes its time, and the money follows the cards.
import { nextDue, passTime, type Beat as Timed } from './beats';
import { BlackjackRound, type Shoe } from './blackjack';
import { finishShuffle, runShuffle, showCutCard, SLIDE, type Shuffle, type ShuffleStep } from './blackjackShuffle';
import type { Casino } from './casino';
import { moveMoney, type Moves } from './rounds';
import type { Seat } from './seats';

// Seconds a card takes to turn over. The dealer turns theirs slowly.
export const FLIP      = 0.3;
export const SLOW_FLIP = 0.65;
const CARD_GAP         = SLIDE + FLIP + 0.05;

const TIDY_UP    = 0.8;
const FIRST_CARD = 0.35;
const PULL_APART = 0.5;
const THINK      = 0.6;

// What the dealer does next. The money moves when the cards are down, not when they're drawn.
export type Beat =
  | { does: 'card'; hand: number | 'dealer'; sideways?: boolean; down?: boolean }
  | { does: 'hole card' | 'turn hole card' | 'draw' | 'turn doubles' }
  | { does: 'look' | 'go on' | 'pay' };

export interface BlackjackWatch {
    // Every tick, before the dealer's next move.
    turning?:   (dt: number) => void;
    beat?:      (beat: Beat) => void;
    dealt?:     (round: BlackjackRound) => void;
    // Whose turn it is, or what may be done, has changed.
    changed?:   () => void;
    asked?:     (round: BlackjackRound) => void;
    insured?:   (amount: number) => void;
    doubled?:   (hand: number) => void;
    splitUp?:   (stake: number) => void;
    dealerOn?:  (round: BlackjackRound) => void;
    paidOut?:   (round: BlackjackRound, money: { back: number; staked: number }) => void;
    // They stayed away: everything still to come has just been done at once.
    hurried?:   () => void;
    // The dealer's next move while shuffling.
    shuffling?: (step: ShuffleStep) => void;
}

export interface BlackjackTable {
    seat:       Seat;
    owed:       number;
    shoe:       Shoe;
    // The last one's cards stay out till the next is dealt, or the shoe is shuffled.
    round:      BlackjackRound | null;
    queue:      Timed<Beat>[];
    // Cards are on their way, so it's nobody's turn.
    waiting:    boolean;
    ending:     boolean;
    // While the dealer shuffles nothing can be dealt.
    shuffle:    Shuffle | null;
    // Seconds until they start, and until they've finished showing that the cut card is out.
    shuffleIn:  number;
    cutCardOut: number;
    watch:      BlackjackWatch;
}

export const isPlaying = ({ round }: BlackjackTable) => !!round && round.phase !== 'done';
export const isTheirs  = ({ round, waiting }: BlackjackTable) => round?.phase === 'player' && !waiting;

// The hand being played, while it's the player's turn.
export const handInPlay = (table: BlackjackTable) => (isTheirs(table) ? table.round!.hands[table.round!.active] : null);

function later({ queue }: BlackjackTable, wait: number, ...beats: Beat[])
{
    for (const beat of beats)
    {
        queue.push({ wait, beat });
    }
}

const settle = ({ account, blackjack }: Casino, moves: Moves) => moveMoney(account, blackjack, moves);

// ---------- what the player does ----------
export function dealHand(casino: Casino, stake: number)
{
    const { account, blackjack: table } = casino;

    if (!table.seat.taken || isPlaying(table) || table.shuffle)
    {
        return;
    }

    const started = BlackjackRound.deal(table.shoe, stake, account.wallet.money);

    if (!started)
    {
        return;
    }

    settle(casino, started.moves);
    const tidy = table.round !== null;
    Object.assign(table, { round: started.round, queue: [], waiting: true, ending: false });
    later(table, tidy ? TIDY_UP : FIRST_CARD, { does: 'card', hand: 0 });
    later(table, CARD_GAP, { does: 'card', hand: 'dealer' }, { does: 'card', hand: 0 }, { does: 'hole card' }, { does: 'look' });
    table.watch.dealt?.(started.round);
}

export function answerDealer(casino: Casino, { yes }: { yes: boolean })
{
    const { round, seat, watch } = casino.blackjack;

    if (!seat.taken || round?.phase !== 'ask')
    {
        return;
    }

    const insures = yes && !round.natural;
    settle(casino, round.answer({ yes }));

    if (insures)
    {
        watch.insured?.(round.insurance);
    }

    goOn(casino);
}

export function hit(casino: Casino)
{
    const { blackjack: table } = casino;

    if (table.seat.taken && handInPlay(table))
    {
        const { active } = table.round!;
        settle(casino, table.round!.hit());
        waitForCard(table, { does: 'card', hand: active });
    }
}

export function stand(casino: Casino)
{
    const { blackjack: table } = casino;

    if (table.seat.taken && handInPlay(table))
    {
        settle(casino, table.round!.stand());
        goOn(casino);
    }
}

export function double(casino: Casino)
{
    const { account, blackjack: table } = casino;
    const hand                          = handInPlay(table);

    if (!hand || !table.seat.taken || !table.round!.canDouble(account.wallet.money))
    {
        return;
    }

    const { active } = table.round!;
    settle(casino, table.round!.double(account.wallet.money));
    table.watch.doubled?.(active);
    waitForCard(table, { does: 'card', hand: active, sideways: true, down: hand.down });
}

function waitForCard(table: BlackjackTable, card: Beat)
{
    table.waiting = true;
    later(table, 0, card);
    later(table, CARD_GAP, { does: 'go on' });
    table.watch.changed?.();
}

export function split(casino: Casino)
{
    const { account, blackjack: table } = casino;

    if (!table.seat.taken || !handInPlay(table) || !table.round!.canSplit(account.wallet.money))
    {
        return;
    }

    const { stake } = table.round!.hands[0];
    settle(casino, table.round!.split(account.wallet.money));
    table.waiting = true;
    table.watch.splitUp?.(stake);
    later(table, PULL_APART, { does: 'card', hand: 0 });
    later(table, CARD_GAP, { does: 'card', hand: 1 }, { does: 'go on' });
    table.watch.changed?.();
}

// ---------- what the dealer does ----------
export function runBlackjack(casino: Casino, dt: number)
{
    const { blackjack: table } = casino;
    table.watch.turning?.(dt);
    runShuffle(table, casino.account.wallet.money, dt);
    passTime(table.queue, dt);

    for (let beat = nextDue(table.queue); beat; beat = nextDue(table.queue))
    {
        play(casino, beat);
    }
}

function play(casino: Casino, beat: Beat)
{
    switch (beat.does)
    {
        case 'look':
            lookAtCards(casino);
            break;
        case 'go on':
            goOn(casino);
            break;
        case 'pay':
            payOut(casino);
            break;
        case 'card':
        case 'hole card':
        case 'turn hole card':
        case 'draw':
        case 'turn doubles':
            casino.blackjack.watch.beat?.(beat);
            break;
    }
}

function lookAtCards(casino: Casino)
{
    const { account, blackjack: table } = casino;
    const round                         = table.round!;
    settle(casino, round.afterDeal(account.wallet.money));

    if (round.phase === 'ask')
    {
        table.waiting = false;
        table.watch.asked?.(round);
    }
    else
    {
        goOn(casino);
    }
}

function goOn({ blackjack: table }: Casino)
{
    table.waiting = false;

    if (table.round!.phase === 'dealer' && !table.ending)
    {
        playDealer(table);
    }
    else
    {
        table.watch.changed?.();
    }
}

// Their hidden card, whatever they draw, then any double that went down on its face, and the money.
function playDealer(table: BlackjackTable)
{
    const round = table.round!;
    let wait    = SLOW_FLIP + 0.5;
    table.ending = true;
    later(table, THINK, { does: 'turn hole card' });

    for (let i = 0; i < round.draws.length; i++)
    {
        later(table, wait, { does: 'draw' });
        wait = SLIDE + SLOW_FLIP + 0.35;
    }

    if (round.hands.some(hand => hand.down))
    {
        later(table, wait, { does: 'turn doubles' });
        wait = SLOW_FLIP + 0.45;
    }

    later(table, wait, { does: 'pay' });
    table.watch.dealerOn?.(round);
}

function payOut(casino: Casino)
{
    const { round, watch } = casino.blackjack;
    const money            = { back: round!.paid, staked: round!.staked };
    settle(casino, round!.settle());
    watch.paidOut?.(round!, money);

    if (casino.blackjack.shoe.due)
    {
        showCutCard(casino.blackjack);
    }
}

// They stayed away: every hand stands, and the rest happens at once.
export function playOut(casino: Casino)
{
    const { blackjack: table } = casino;

    while (isPlaying(table))
    {
        const { phase } = table.round!;

        if (!table.waiting && (phase === 'ask' || phase === 'player'))
        {
            settle(casino, table.round!.walkAway());
            goOn(casino);
        }

        for (const { beat } of table.queue.splice(0))
        {
            play(casino, beat);
        }

        table.watch.hurried?.();
        table.cutCardOut = 0;
    }

    finishShuffle(table);
}
