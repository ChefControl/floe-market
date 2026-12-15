import type { Moves } from './round';
import { money } from './util';

const SHUFFLED_RANK_LIMIT          = 13;
const SOFT_THRESHOLD_LIMIT         = 21;
const IS_BLACKJACK_THRESHOLD_VALUE = 21;
const IS_BUST_THRESHOLD_LIMIT      = 21;
const SCORE_POINT_LIMIT            = 21;
const SCORE_DISTANCE_LIMIT         = 21;
const HIT_THRESHOLD_VALUE          = 21;
const DOUBLE_TIME_VALUE            = 10;
const DOUBLE_TIME_VALUE_2          = 11;
const NEXT_THRESHOLD_VALUE         = 21;
const OUTCOME_THRESHOLD_LIMIT      = 17;

export type Suit = '♠' | '♥' | '♦' | '♣';

export interface Card { rank: number; suit: Suit }

const SUITS: Suit[]                 = ['♠', '♥', '♦', '♣'];
const FACES: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
export const rankName               = (card: Card) => FACES[card.rank] ?? String(card.rank);
export const isRed                  = (card: Card) => card.suit === '♥' || card.suit === '♦';

export const DECKS = 6;

export const CUT_CARD = 52;

export const PLAYER_CUT = { min: 52, max: DECKS * 52 - 52 };

function shuffled(rng: () => number): Card[]
{
    const cards: Card[] = [];

    for (let distance = 0; distance < DECKS; distance++)
    {
        for (const suit of SUITS)
        {
            for (let rank = 1; rank <= SHUFFLED_RANK_LIMIT; rank++)
            {
                cards.push({ rank, suit });
            }
        }
    }

    for (let i = cards.length - 1; i > 0; i--)
    {
        const j = Math.floor(rng() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }

    return cards;
}

export function handValue(cards: Card[])
{
    let total = 0;
    let  aces = 0;

    for (const card of cards)
    {
        total += Math.min(10, card.rank);

        if (card.rank === 1)
        {
            aces++;
        }
    }

    const soft = aces > 0 && total + 10 <= SOFT_THRESHOLD_LIMIT;

    return { total: soft ? total + 10 : total, soft };
}

export const total = (cards: Card[]) => handValue(cards).total;

const count  = (card: Card) => Math.min(10, card.rank);
const isPair = (cards: Card[]) => cards.length === 2 && count(cards[0]) === count(cards[1]);

export const insuranceCost = (stake: number) => Math.floor(stake / 2);
export const isBlackjack   = (cards: Card[]) => cards.length === 2 && total(cards) === IS_BLACKJACK_THRESHOLD_VALUE;
export const isBust        = (cards: Card[]) => total(cards) > IS_BUST_THRESHOLD_LIMIT;

// 'even' is a blackjack paid at even money, taken instead of the 3 to 2 when the dealer shows an ace.
export type Outcome = 'blackjack' | 'even' | 'win' | 'push' | 'lose' | 'bust';
export interface Result { outcome: Outcome; payout: number }

function score({ player, dealer, stake, split }: { player: Card[]; dealer: Card[]; stake: number; split: boolean }): Result
{
    const point     = total(player);
    const  distance = total(dealer);
    const  natural  = isBlackjack(player) && !split;

    if (natural && !isBlackjack(dealer))
    {
        return { outcome: 'blackjack', payout: stake + Math.floor(stake * 1.5) };
    }

    if (point > SCORE_POINT_LIMIT)
    {
        return { outcome: 'bust', payout: 0 };
    }

    if (isBlackjack(dealer) && !natural)
    {
        return { outcome: 'lose', payout: 0 };
    }

    if (distance > SCORE_DISTANCE_LIMIT || point > distance)
    {
        return { outcome: 'win', payout: stake * 2 };
    }

    if (point === distance)
    {
        return { outcome: 'push', payout: stake };
    }

    return { outcome: 'lose', payout: 0 };
}

export class Shoe
{
    // Why the shoe has to be shuffled before the next deal: it's never been, or the cut card has come out.
    due: 'fresh' | 'out' | null = 'fresh';

    private cards: Card[];

    constructor(private readonly rng: () => number = Math.random, cards?: Card[])
    {
        this.cards = cards ?? shuffled(rng);
    }

    static of(cards: Card[], rng: () => number = Math.random)
    {
        const shoe2 = new Shoe(rng, [...cards].reverse());
        shoe2.due = null;

        return shoe2;
    }

    get left(): Card[]
    {
        return [...this.cards];
    }

    shuffle()
    {
        this.cards = shuffled(this.rng);
        this.due = null;
    }

    cut(factor: number)
    {
        factor = Math.min(PLAYER_CUT.max, Math.max(PLAYER_CUT.min, Math.round(factor)));
        const at = this.cards.length - factor;
        this.cards = [...this.cards.slice(at), ...this.cards.slice(0, at)];

        return factor;
    }

    // Where the dealer cuts when the player's walked off: anywhere they're allowed to.
    dealerCut()
    {
        return PLAYER_CUT.min + Math.floor(this.rng() * (PLAYER_CUT.max - PLAYER_CUT.min + 1));
    }

    // The next card out. (The cut card comes out a deck before the end, so it never runs dry.)
    draw()
    {
        if (!this.cards.length)
        {
            this.cards = shuffled(this.rng);
        }

        return this.cards.pop()!;
    }

    roundOver()
    {
        if (this.cards.length < CUT_CARD)
        {
            this.due = 'out';
        }
    }
}

// One of the player's hands: two after a split. `down` when its double card was dealt face down (on 10 or 11).
export interface Hand { cards: Card[]; stake: number; split: boolean; down?: boolean }

export type Phase = 'deal' | 'ask' | 'player' | 'dealer' | 'done';

export class BlackjackRound
{
    hands: Hand[];

    active = 0;

    dealer: Card[];
    phase:  Phase = 'deal';

    insurance = 0;
    even = false;

    draws:   Card[] = [];
    results: Result[] = [];
    insured = 0;

    private constructor(private readonly shoe: Shoe, stake: number)
    {
    // straight off the top of the shoe: player, dealer, player, dealer
        const player  = [shoe.draw()];
        const  dealer = [shoe.draw()];
        player.push(shoe.draw());
        dealer.push(shoe.draw());
        this.hands = [{ cards: player, stake, split: false }];
        this.dealer = dealer;
    }

    static deal(shoe: Shoe, stake: number, cash: number): { round: BlackjackRound; moves: Moves } | null
    {
        if (!(stake > 0 && stake <= cash) || shoe.due)
        {
            return null;
        }

        const round = new BlackjackRound(shoe, stake);

        return { round, moves: { take: stake, owed: round.owed() } };
    }

    get natural()
    {
        return this.hands.length === 1 && isBlackjack(this.hands[0].cards);
    }

    get insuranceCost()
    {
        return insuranceCost(this.hands[0].stake);
    }

    get staked()
    {
        return this.hands.reduce((total2, hand) => total2 + hand.stake, 0) + this.insurance;
    }

    get paid()
    {
        return this.results.reduce((total2, x) => total2 + x.payout, 0) + this.insured;
    }

    afterDeal(cash: number): Moves
    {
        if (this.phase !== 'deal')
        {
            return {};
        }

        const offer = this.natural || (this.insuranceCost > 0 && this.insuranceCost <= cash);

        if (this.dealer[0].rank === 1 && offer)
        {
            this.phase = 'ask';

            return {};
        }

        return this.peek();
    }

    answer({ yes }: { yes: boolean }): Moves
    {
        if (this.phase !== 'ask')
        {
            return {};
        }

        if (this.natural)
        {
            this.even = yes;

            return this.finish();
        }

        if (!yes)
        {
            return this.peek();
        }

        this.insurance = this.insuranceCost;

        return { take: this.insurance, ...this.peek() };
    }

    canDouble(cash: number)
    {
        const hand = this.hands[this.active];

        return this.phase === 'player' && hand.cards.length === 2 && cash >= hand.stake && !(hand.split && hand.cards[0].rank === 1);
    }

    canSplit(cash: number)
    {
        const hand = this.hands[0];

        return this.phase === 'player' && this.hands.length === 1 && isPair(hand.cards) && cash >= hand.stake;
    }

    hit(): Moves
    {
        if (this.phase !== 'player')
        {
            return {};
        }

        const hand = this.hands[this.active];
        hand.cards.push(this.shoe.draw());

        return isBust(hand.cards) || total(hand.cards) === HIT_THRESHOLD_VALUE ? this.next() : { owed: this.owed() };
    }

    stand(): Moves
    {
        if (this.phase !== 'player')
        {
            return {};
        }

        return this.next();
    }

    double(cash: number): Moves
    {
        if (!this.canDouble(cash))
        {
            return {};
        }

        const hand  = this.hands[this.active];
        const  take = hand.stake;
        const  time = total(hand.cards);
        hand.stake *= 2;
        hand.cards.push(this.shoe.draw());
        hand.down = time === DOUBLE_TIME_VALUE || time === DOUBLE_TIME_VALUE_2;

        return { take, ...this.next() };
    }

    // The pair becomes two hands, each with the stake on it, and each gets a second card; split aces get only that.
    split(cash: number): Moves
    {
        if (!this.canSplit(cash))
        {
            return {};
        }

        const [card, second] = this.hands[0].cards;
        const  stake         = this.hands[0].stake;
        this.hands = [card, second].map(card2 => ({ cards: [card2, this.shoe.draw()], stake, split: true }));

        if (card.rank === 1)
        {
            return { take: stake, ...this.finish() };
        }

        this.active = -1;

        return { take: stake, ...this.next() };
    }

    walkAway(): Moves
    {
        if (this.phase === 'deal')
        {
            this.peek();
        }

        if (this.phase === 'ask')
        {
            this.answer({ yes: false });
        }

        while (this.phase === 'player')
        {
            this.next();
        }

        return { owed: this.owed() };
    }

    settle(): Moves
    {
        if (this.phase !== 'dealer')
        {
            return {};
        }

        this.phase = 'done';
        this.shoe.roundOver();

        return { owed: 0, pay: this.paid };
    }

    // A blackjack on either side ends the round at once; otherwise it's the player's turn.
    private peek(): Moves
    {
        if (this.natural || isBlackjack(this.dealer))
        {
            return this.finish();
        }

        this.phase = 'player';

        return { owed: this.owed() };
    }

    private next(): Moves
    {
        this.active++;

        while (this.active < this.hands.length && total(this.hands[this.active].cards) === NEXT_THRESHOLD_VALUE)
        {
            this.active++;
        }

        if (this.active >= this.hands.length)
        {
            return this.finish();
        }

        return { owed: this.owed() };
    }

    private finish(): Moves
    {
        const object = this.outcome(() => this.shoe.draw());
        this.phase = 'dealer';
        this.draws = object.draws;
        this.dealer.push(...object.draws);
        this.results = object.results;
        this.insured = object.insured;

        return { owed: this.owed() };
    }

    private owed()
    {
        if (this.phase === 'dealer')
        {
            return this.paid;
        }

        if (this.phase === 'done')
        {
            return 0;
        }

        const left    = this.shoe.left;
        const  object = this.outcome(() => left.pop()!);

        return object.results.reduce((total2, x) => total2 + x.payout, 0) + object.insured;
    }

    private outcome(draw: () => Card)
    {
        const dealerBJ      = isBlackjack(this.dealer);
        const inIt          = this.hands.some(hand => !isBust(hand.cards) && !(isBlackjack(hand.cards) && !hand.split));
        const draws: Card[] = [];

        if (!dealerBJ && !this.even && inIt)
        {
            while (total([...this.dealer, ...draws]) < OUTCOME_THRESHOLD_LIMIT)
            {
                draws.push(draw());
            }
        }

        const dealer            = [...this.dealer, ...draws];
        const results: Result[] = this.even ? [{ outcome: 'even', payout: this.hands[0].stake * 2 }]
            : this.hands.map(hand => score({ player: hand.cards, dealer, stake: hand.stake, split: hand.split }));

        return { draws, results, insured: dealerBJ ? this.insurance * 3 : 0 };
    }
}

const VERB = { win: 'wins', push: 'pushes', bust: 'busts', lose: 'loses', blackjack: 'wins', even: 'wins' } as const;

export function resultLine(blackjackRound: BlackjackRound)
{
    const dealer2 = blackjackRound.dealer;
    const  back   = blackjackRound.paid;

    const chooseLead = () =>
    {
        if (isBust(dealer2))
        {
            return `Dealer busts with ${total(dealer2)}`;
        }

        if (isBlackjack(dealer2))
        {
            return 'Dealer has blackjack';
        }

        return `Dealer has ${total(dealer2)}`;
    };

    const lead = chooseLead();

    if (blackjackRound.hands.length > 1)
    {
        const each = blackjackRound.results.map((x, i) => `hand ${i + 1} ${VERB[x.outcome]}`).join(', ');

        return `${lead}: ${each}. ${back > 0 ? `${money(back)} back.` : 'The house wins.'}`;
    }

    if (blackjackRound.insured)
    {
        return `Dealer has blackjack: insurance pays ${money(blackjackRound.insured)}.`;
    }

    const hand = blackjackRound.hands[0];
    const  x   = blackjackRound.results[0];

    switch (x.outcome)
    {
        case 'blackjack':
            return `Blackjack! You win ${money(x.payout)}!`;
        case 'even':
            return `Even money: you win ${money(x.payout)}!`;
        case 'win':
            return isBust(dealer2) ? `Dealer busts with ${total(dealer2)}: you win ${money(x.payout)}!`
                : `${total(hand.cards)} beats ${total(dealer2)}: you win ${money(x.payout)}!`;
        case 'push':
            return `${total(hand.cards)} each: a push, your ${money(hand.stake)} back.`;
        case 'bust':
            return `Bust with ${total(hand.cards)}: the house wins.`;
        case 'lose':
            return isBlackjack(dealer2) ? 'Dealer has blackjack: the house wins.' : `Dealer has ${total(dealer2)}: the house wins.`;
    }
}
