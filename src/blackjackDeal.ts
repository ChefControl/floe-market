import { Group, Vector3 } from 'three';
import { BlackjackRound, DECKS, isBust, PLAYER_CUT, resultLine, Shoe, type Card } from './blackjack';
import { cheer, chipStack, greeting, slide, Stakes, tween } from './casinoKit';
import { mesh } from './render';
import { lose, push as pushSound, win } from './sfx';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V } from './util';
import { wallet } from './wallet';
import { scoreBet } from './worstBet';
import { AT, CARD, CARD_GAP, CARD_T, DEALER_ROW, FLIP, RACK, SLIDE, SLOW_FLIP, TABLE, TOP, TRAY, acts, apply, ask, betAt, blackjackFeltState, btn, cardAt, cutCardOut, cutEl, dblBtn, dealBtn, elementById, felt, fromShoe, handRow, label, luck, msg, panel, setCount, showPile, splitBtn, stackGeo, stackMats, sweep, turnOver, type Stack } from './blackjackFelt';

export const blackjackDealState = {
    get shoe()
    {
        return shoe;
    },
    get round()
    {
        return round;
    },
    set round(value)
    {
        round = value;
    },
    get waiting()
    {
        return waiting;
    },
    get queue()
    {
        return queue;
    },
    set queue(value)
    {
        queue = value;
    },
};
let shoe                                       = new Shoe(luck);
let round: BlackjackRound | null               = null;
let seen                                       = { dealer: 0, hole: false, hands: [0], down: new Set<number>() };
let waiting                                    = false;
let ending                                     = false;
let queue: { wait: number; run: () => void }[] = [];
export const hitBtn                            = btn('hit');
export const standBtn                          = btn('stand');
export const cutIn                             = elementById('cutAt') as HTMLInputElement;
cutIn.min = String(PLAYER_CUT.min);
cutIn.max = String(PLAYER_CUT.max);
export const live = () => !!round && round.phase !== 'done';
const busy        = () => !!blackjackFeltState.prep || (!!shoe.due && wallet.money > 0);
const stakes      = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: live, picked: () => refresh() });
export const turn = () => round?.phase === 'player' && !waiting;
// The hand being played, while it's the player's turn.
const playing = () => turn() ? round!.hands[round!.active] : null;

export function refresh()
{
    const blackjackRound = round;

    if (blackjackFeltState.table)
    {
        const time = blackjackFeltState.table;

        const placeBlackjackRound = () =>
        {
            if (blackjackRound)
            {
                const ds = blackjackRound.dealer.slice(0, seen.dealer);
                const up = ds.filter((_, i) => i !== 1 || seen.hole);
                time.dealerTotal.set(up.length ? label(up) : '');
                time.dealerTotal.sprite.position.set(DEALER_ROW.x - 0.22, TOP + 0.08, DEALER_ROW.z);
                blackjackRound.hands.forEach((hand, i) =>
                {
                    const row   = handRow(i, blackjackRound.hands.length);
                    const shown = hand.cards.slice(0, seen.hands[i]);
                    time.totals[i].set(shown.length ? label(shown) + (seen.down.has(i) ? ' + ?' : '') : '', turn() && i === blackjackRound.active);
                    time.totals[i].sprite.position.set(row.x - 0.22, TOP + 0.08, row.z);
                });
                time.totals.slice(blackjackRound.hands.length).forEach(second => second.set(''));
                const on = turn() && blackjackRound.hands.length > 1 ? blackjackRound.hands[blackjackRound.active] : null;
                time.ring.visible = !!on;

                if (on)
                {
                    const row   = handRow(blackjackRound.active, 2);
                    const count = Math.max(2, on.cards.length);
                    time.ring.position.set(row.x + (count - 1) * row.step / 2, TOP + 0.002, row.z);
                    time.ring.scale.set((count - 1) * row.step + CARD.w + 0.06, 1, CARD.h + 0.06);
                }
            }
            else
            {
                [time.dealerTotal, ...time.totals].forEach(second => second.set(''));
            }
        };

        placeBlackjackRound();
    }

    const hand = playing();
    acts.hidden = !hand;
    ask.hidden = blackjackRound?.phase !== 'ask';
    dealBtn.hidden = live() || busy();
    stakes.el.hidden = live() || busy();
    cutEl.hidden = blackjackFeltState.prep?.phase !== 'cut';
    stakes.refresh(live());
    state(dealBtn, stakes.play({ busy: false }));
    dealBtn.textContent = `Deal · ${stakes.label}`;

    if (hand)
    {
        const chooseState = () =>
        {
            if (blackjackRound!.canDouble(wallet.money))
            {
                return 'ok';
            }

            if (blackjackRound!.canDouble(Infinity))
            {
                return 'broke';
            }

            return 'busy';
        };

        state(dblBtn, chooseState());
        splitBtn.hidden = !blackjackRound!.canSplit(wallet.money);
        msg.textContent = `${blackjackRound!.hands.length > 1 ? `Hand ${blackjackRound!.active + 1}: ` : 'You have '}${label(hand.cards)}. Hit or stand?`;
    }
}

export const later = (gap: number, ...steps: (() => void)[]) => steps.forEach(run => queue.push({ wait: gap, run }));

export function burn()
{
    const card = shoe.draw();
    felt.discards++;
    const cardMesh2 = fromShoe({ card, to:   TRAY.clone().setY(TOP + 0.05 + felt.discards * CARD_T), done: () =>
    {
        blackjackFeltState.table!.g.remove(cardMesh2);
        showPile();
    } });
}

const show = ({ index: i, sideways = false, down = false }: { index: number | 'dealer'; sideways?: boolean; down?: boolean }) => () =>
{
    const blackjackRound = round!;
    const dealer         = i === 'dealer';
    const row            = dealer ? felt.dealer : felt.hands[i];
    const j              = row.length;
    const card           = dealer ? blackjackRound.dealer[j] : blackjackRound.hands[i].cards[j];
    const at             = dealer ? cardAt(DEALER_ROW, j) : cardAt(handRow(i, blackjackRound.hands.length), j);

    if (sideways)
    {
        at.x += 0.03;
    }

    const cardMesh2 = fromShoe({ card, to:   at, done: down ? refresh : () => turnOver(cardMesh2, dealer && j > 1 ? SLOW_FLIP : FLIP, () =>
    {
        if (dealer)
        {
            seen.dealer++;
        }
        else
        {
            seen.hands[i]++;
        }

        refresh();
    }), yaw: sideways ? Math.PI / 2 : 0 });
    row.push(cardMesh2);
};

// The dealer's second card: face down, until they play.
function holeCard()
{
    felt.dealer.push(fromShoe({ card: round!.dealer[1], to:   cardAt(DEALER_ROW, 1), done: () =>
    {
        seen.dealer++;
        refresh();
    } }));
}

function putDown(amount: number, at: Vector3)
{
    const group = chipStack(amount);
    group.position.set(at.x, at.y, 0.75);
    blackjackFeltState.table!.g.add(group);
    slide({ object: group, to: at, dur: 0.3, lift: 0.05 });

    return group;
}

export function deal()
{
    if (live() || busy())
    {
        return;
    }

    const started = BlackjackRound.deal(shoe, stakes.value, wallet.money);

    if (!started)
    {
        return;
    }

    const activeStarted = started;
    applyRound2();

    function applyRound2()
    {
        const round2 = activeStarted.round;
        apply(activeStarted.moves);
        round = round2;
        queue = [];
        const tidy = felt.dealer.length > 0;
        sweep();
        felt.bets = [putDown(round2.hands[0].stake, betAt(0, 1))];
        felt.hands = [[]];
        seen = { dealer: 0, hole: false, hands: [0], down: new Set() };
        waiting = true;
        ending = false;
        msg.textContent = 'Dealing…';
        later(tidy ? 0.8 : 0.35, show({ index: 0 }));
        later(CARD_GAP, show({ index: 'dealer' }), show({ index: 0 }), holeCard);
        later(CARD_GAP, afterDeal);
        refresh();
    }
}

function afterDeal()
{
    const blackjackRound = round!;
    apply(blackjackRound.afterDeal(wallet.money));

    if (blackjackRound.phase !== 'ask')
    {
        carryOn();

        return;
    }

    waiting = false;
    const natural = blackjackRound.natural;
    const cost    = money(blackjackRound.insuranceCost);
    blackjackFeltState.table!.voice.say(natural ? 'Even money?' : 'Insurance?');
    msg.textContent = natural ? 'Blackjack! Take even money?' : `Dealer shows an ace. Insurance for ${cost}?`;
    btn('insureYes').textContent = natural ? 'Even money' : `Insure · ${cost}`;
    refresh();
}

export function carryOn()
{
    waiting = false;

    if (round!.phase === 'dealer' && !ending)
    {
        finish();
    }
    else
    {
        refresh();
    }
}

export function answer(yes: boolean)
{
    const blackjackRound = round;

    if (blackjackRound?.phase !== 'ask')
    {
        return;
    }

    const insure = yes && !blackjackRound.natural;
    apply(blackjackRound.answer({ yes }));

    if (insure)
    {
        felt.insurance = putDown(blackjackRound.insurance, V(0.3, TOP, 0.0));
    }

    carryOn();
}

export function hit()
{
    if (!playing())
    {
        return;
    }

    const blackjackRound = round!;
    const i              = blackjackRound.active;
    apply(blackjackRound.hit());
    waiting = true;
    later(0, show({ index: i }));
    later(CARD_GAP, carryOn);
    refresh();
}

export function stand()
{
    if (!playing())
    {
        return;
    }

    apply(round!.stand());
    carryOn();
}

export function double()
{
    const hand           = playing();
    const blackjackRound = round!;

    if (!hand || !blackjackRound.canDouble(wallet.money))
    {
        return;
    }

    const i = blackjackRound.active;
    apply(blackjackRound.double(wallet.money));
    const bet  = felt.bets[i];
    const more = putDown(hand.stake / 2, bet.position.clone().setX(bet.position.x + 0.12));
    more.userData.with = bet;
    bet.userData.more = more;

    // on 10 or 11 the card comes face down, as some casinos deal it, and waits for the dealer
    if (hand.down)
    {
        seen.down.add(i);
    }

    waiting = true;
    later(0, show({ index: i, sideways: true, down: hand.down }));
    later(CARD_GAP, carryOn);
    refresh();
}

export function split()
{
    const blackjackRound = round!;

    if (!playing() || !blackjackRound.canSplit(wallet.money))
    {
        return;
    }

    const stake = blackjackRound.hands[0].stake;
    apply(blackjackRound.split(wallet.money));
    waiting = true;
    seen.hands = [1, 1];
    const [ma, mb] = felt.hands[0];
    felt.hands = [[ma], [mb]];
    slide({ object: ma, to: cardAt(handRow(0, 2), 0), dur: 0.35, lift: 0.03 });
    slide({ object: mb, to: cardAt(handRow(1, 2), 0), dur: 0.35, lift: 0.03 });
    slide({ object: felt.bets[0], to: betAt(0, 2), dur: 0.35, lift: 0.03 });
    felt.bets.push(putDown(stake, betAt(1, 2)));
    later(0.5, show({ index: 0 }));
    later(CARD_GAP, show({ index: 1 }), carryOn);
    refresh();
}

function finish()
{
    const blackjackRound = round!;
    ending = true;
    msg.textContent = 'Dealer plays…';

    if (blackjackRound.results.some(x => x.outcome === 'blackjack' || x.outcome === 'even'))
    {
        blackjackFeltState.table!.voice.say('Blackjack!');
    }
    else if (blackjackRound.hands.length === 1 && isBust(blackjackRound.hands[0].cards))
    {
        blackjackFeltState.table!.voice.say('Bust!');
    }

    later(0.6, () =>
    {
        const hole = felt.dealer[1];
        turnOver(hole, SLOW_FLIP, () =>
        {
            seen.hole = true;
            refresh();
        });
    });
    let wait = SLOW_FLIP + 0.5;
    blackjackRound.draws.forEach(() =>
    {
        later(wait, () =>
        {
            msg.textContent = 'Dealer draws…';
            show({ index: 'dealer' })();
        });
        wait = SLIDE + SLOW_FLIP + 0.35;
    });
    // then any double that went down face down is turned over
    const downs = blackjackRound.hands.filter(hand => hand.down);

    if (downs.length)
    {
        later(wait, () =>
        {
            msg.textContent = downs.length > 1 ? 'Your double cards…' : 'Your double card…';
            blackjackRound.hands.forEach((hand, i) =>
            {
                if (hand.down)
                {
                    turnOver(felt.hands[i][hand.cards.length - 1], SLOW_FLIP, () =>
                    {
                        seen.down.delete(i);
                        seen.hands[i]++;
                        refresh();
                    });
                }
            });
        });
        wait = SLOW_FLIP + 0.45;
    }

    later(wait, payOut);
    refresh();
}

function payChips(blackjackRound: BlackjackRound)
{
    const group    = blackjackFeltState.table!.g;
    const toPlayer = (group2: Group) => slide({ object: group2, to: group2.position.clone().setZ(0.9), dur: 0.45, lift: 0.05, done: () => group.remove(group2) });
    const toRack   = (group2: Group) => slide({ object: group2, to: RACK, dur: 0.45, lift: 0.05, done: () => group.remove(group2) });
    const stacks   = (group2: Group) => [group2, ...(group2.userData.more ? [group2.userData.more as Group] : [])];
    felt.bets.forEach((bet, i) =>
    {
        const x = blackjackRound.results[i];

        if (x.payout === 0)
        {
            stacks(bet).forEach(toRack);

            return;
        }

        if (x.payout > blackjackRound.hands[i].stake)
        {
            const won = chipStack(x.payout - blackjackRound.hands[i].stake);
            won.position.copy(RACK);
            group.add(won);
            slide({ object: won, to:     bet.position.clone().setX(bet.position.x - 0.12), dur:    0.4, lift:   0.05, done:   () => tween(0.4, () =>
            {}, () => toPlayer(won)) });
        }

        tween(0.4, () =>
        {}, () => stacks(bet).forEach(toPlayer));
    });
    const ins = felt.insurance;

    if (ins)
    {
        if (blackjackRound.insured)
        {
            tween(0.4, () =>
            {}, () => toPlayer(ins));
        }
        else
        {
            toRack(ins);
        }
    }

    felt.bets = [];
    felt.insurance = null;
}

function payOut()
{
    const blackjackRound = round!;
    const back           = blackjackRound.paid;
    const staked         = blackjackRound.staked;
    apply(blackjackRound.settle());
    scoreBet({ game: 'blackjack', staked, paid: back });
    payChips(blackjackRound);

    applyTable();

    function applyTable()
    {
        if (back > staked)
        {
            popText('+' + money(back), { x: TABLE.x, y: AT.y + 1.2, z: TABLE.z });
            win();
            cheer();
        }
        else if (back === staked)
        {
            pushSound();
        }
        else
        {
            lose();
        }

        if (back >= 5 * staked)
        {
            blackjackFeltState.table!.voice.say('Big win!');
        }
        else if (isBust(blackjackRound.dealer))
        {
            blackjackFeltState.table!.voice.say('I bust!');
        }
    }

    msg.textContent = resultLine(blackjackRound);

    if (shoe.due)
    {
        cutCardOut();
    }

    refresh();
}

export const dueMsg = () => shoe.due === 'out' ? "The cut card's out: the dealer shuffles…" : 'A fresh shoe: the dealer shuffles…';

export function stackOf(count: number, at: Vector3)
{
    const stack2 = mesh({ geo: stackGeo, material: stackMats, x: at.x, y: at.y, z: at.z, cast: true }) as Stack;
    setCount(stack2, count);
    blackjackFeltState.table!.g.add(stack2);

    return stack2;
}

export const RIFFLE = 0.8;
export const FLICKS = 12;

export function stackShoe(cards: Card[], under = DECKS * 52)
{
    shoe = Shoe.of([...cards, ...new Shoe(luck).left.slice(0, under).reverse()], luck);
    msg.textContent = greeting('Put a stake down and deal');
    refresh();
}
