import { Group, Vector3 } from 'three';
import { blackjackLine } from './casinoWords';
import { DECKS, isBust, PLAYER_CUT, Shoe, type BlackjackRound, type Card } from './ecs/blackjack';
import { dealHand, FLIP, handInPlay, isPlaying, isTheirs, SLOW_FLIP } from './ecs/blackjackTable';
import { takeOutShoe } from './ecs/casino';
import { simulation } from './simulation';
import { cheer, chipStack, greeting, settleTweens, slide, Stakes, tween } from './casinoKit';
import { mesh } from './render';
import { lose, push as pushSound, win } from './sfx';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V } from './util';
import { wallet } from './wallet';
import { scoreBet } from './worstBet';
import { AT, CARD, CARD_T, DEALER_ROW, RACK, TABLE, TOP, TRAY, acts, ask, betAt, blackjackFeltState, btn, cardAt, cutCardOut, cutEl, dblBtn, dealBtn, elementById, felt, fromShoe, handRow, label, msg, panel, setCount, showPile, splitBtn, stackGeo, stackMats, sweep, turnOver, type Stack } from './blackjackFelt';

const { casino }           = simulation;
const { blackjack: table } = casino;
takeOutShoe(casino);

let seen              = { dealer: 0, hole: false, hands: [0], down: new Set<number>() };
export const hitBtn   = btn('hit');
export const standBtn = btn('stand');
export const cutIn    = elementById('cutAt') as HTMLInputElement;
cutIn.min = String(PLAYER_CUT.min);
cutIn.max = String(PLAYER_CUT.max);
const busy   = () => table.shuffling || (!!table.shoe!.due && wallet.money > 0);
const stakes = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: () => isPlaying(table), picked: () => refresh() });

export function refresh()
{
    const blackjackRound = table.round;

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
                    time.totals[i].set(shown.length ? label(shown) + (seen.down.has(i) ? ' + ?' : '') : '', isTheirs(table) && i === blackjackRound.active);
                    time.totals[i].sprite.position.set(row.x - 0.22, TOP + 0.08, row.z);
                });
                time.totals.slice(blackjackRound.hands.length).forEach(second => second.set(''));
                const on = isTheirs(table) && blackjackRound.hands.length > 1 ? blackjackRound.hands[blackjackRound.active] : null;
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

    const hand = handInPlay(table);
    acts.hidden = !hand;
    ask.hidden = blackjackRound?.phase !== 'ask';
    dealBtn.hidden = isPlaying(table) || busy();
    stakes.el.hidden = isPlaying(table) || busy();
    cutEl.hidden = blackjackFeltState.prep?.phase !== 'cut';
    stakes.refresh(isPlaying(table));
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

export function burn()
{
    const card = table.shoe!.draw();
    felt.discards++;
    const cardMesh2 = fromShoe({ card, to:   TRAY.clone().setY(TOP + 0.05 + felt.discards * CARD_T), done: () =>
    {
        blackjackFeltState.table!.g.remove(cardMesh2);
        showPile();
    } });
}

function showCard({ hand: i, sideways = false, down = false }: { hand: number | 'dealer'; sideways?: boolean; down?: boolean })
{
    const blackjackRound = table.round!;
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
}

// The dealer's second card: face down, until they play.
function holeCard()
{
    felt.dealer.push(fromShoe({ card: table.round!.dealer[1], to:   cardAt(DEALER_ROW, 1), done: () =>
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

Object.assign(table.watch, {
    dealt: round =>
    {
        sweep();
        felt.bets = [putDown(round.hands[0].stake, betAt(0, 1))];
        felt.hands = [[]];
        seen = { dealer: 0, hole: false, hands: [0], down: new Set() };
        msg.textContent = 'Dealing…';
        refresh();
    },
    beat: beat =>
    {
        switch (beat.does)
        {
            case 'card':
                showCard(beat);
                break;
            case 'hole card':
                holeCard();
                break;
            case 'turn hole card':
                turnHoleCard();
                break;
            case 'draw':
                msg.textContent = 'Dealer draws…';
                showCard({ hand: 'dealer' });
                break;
            case 'turn doubles':
                turnDoubles(table.round!);
                break;
            case 'look':
            case 'go on':
            case 'pay':
                break;
        }
    },
    changed: refresh,
    asked:   askAboutAce,
    insured: amount =>
    {
        felt.insurance = putDown(amount, V(0.3, TOP, 0.0));
    },
    doubled:  putDownDouble,
    splitUp:  pullApart,
    dealerOn: round =>
    {
        msg.textContent = 'Dealer plays…';
        callHand(round);
        refresh();
    },
    paidOut: payOut,
    hurried: settleTweens,
} satisfies typeof table.watch);

// The dealer shows an ace.
function askAboutAce(round: BlackjackRound)
{
    const { natural } = round;
    const cost        = money(round.insuranceCost);
    blackjackFeltState.table!.voice.say(natural ? 'Even money?' : 'Insurance?');
    msg.textContent = natural ? 'Blackjack! Take even money?' : `Dealer shows an ace. Insurance for ${cost}?`;
    btn('insureYes').textContent = natural ? 'Even money' : `Insure · ${cost}`;
    refresh();
}

function putDownDouble(i: number)
{
    const hand = table.round!.hands[i];
    const bet  = felt.bets[i];
    const more = putDown(hand.stake / 2, bet.position.clone().setX(bet.position.x + 0.12));
    more.userData.with = bet;
    bet.userData.more = more;

    // on 10 or 11 the card comes face down, as some casinos deal it, and waits for the dealer
    if (hand.down)
    {
        seen.down.add(i);
    }
}

function pullApart(stake: number)
{
    seen.hands = [1, 1];
    const [ma, mb] = felt.hands[0];
    felt.hands = [[ma], [mb]];
    slide({ object: ma, to: cardAt(handRow(0, 2), 0), dur: 0.35, lift: 0.03 });
    slide({ object: mb, to: cardAt(handRow(1, 2), 0), dur: 0.35, lift: 0.03 });
    slide({ object: felt.bets[0], to: betAt(0, 2), dur: 0.35, lift: 0.03 });
    felt.bets.push(putDown(stake, betAt(1, 2)));
}

function callHand({ results, hands }: BlackjackRound)
{
    if (results.some(x => x.outcome === 'blackjack' || x.outcome === 'even'))
    {
        blackjackFeltState.table!.voice.say('Blackjack!');
    }
    else if (hands.length === 1 && isBust(hands[0].cards))
    {
        blackjackFeltState.table!.voice.say('Bust!');
    }
}

function turnHoleCard()
{
    turnOver(felt.dealer[1], SLOW_FLIP, () =>
    {
        seen.hole = true;
        refresh();
    });
}

function turnDoubles({ hands }: BlackjackRound)
{
    const downs = hands.filter(hand => hand.down);
    msg.textContent = downs.length > 1 ? 'Your double cards…' : 'Your double card…';
    hands.forEach((hand, i) =>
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

function payOut(blackjackRound: BlackjackRound, { back, staked }: { back: number; staked: number })
{
    scoreBet({ game: 'blackjack', staked, paid: back });
    payChips(blackjackRound);

    applyTable();

    msg.textContent = blackjackLine(blackjackRound);

    if (table.shoe!.due)
    {
        cutCardOut();
    }

    refresh();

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
}

export const dueMsg = () => table.shoe!.due === 'out' ? "The cut card's out: the dealer shuffles…" : 'A fresh shoe: the dealer shuffles…';

export function stackOf(count: number, at: Vector3)
{
    const stack2 = mesh({ geo: stackGeo, material: stackMats, x: at.x, y: at.y, z: at.z, cast: true }) as Stack;
    setCount(stack2, count);
    blackjackFeltState.table!.g.add(stack2);

    return stack2;
}

export const RIFFLE = 0.8;
export const FLICKS = 12;

export const dealNow = () => dealHand(casino, stakes.value);

export function stackShoe(cards: Card[], under = DECKS * 52)
{
    const { luck } = casino;
    table.shoe = Shoe.of([...cards, ...new Shoe(luck).left.slice(0, under).reverse()], luck);
    msg.textContent = greeting('Put a stake down and deal');
    refresh();
}
