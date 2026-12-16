import { Mesh, Vector3 } from 'three';
import { CUT_CARD, DECKS, PLAYER_CUT, rankName } from './ecs/blackjack';
import { gamePad, greeting, settleTweens, slide, tween } from './casinoKit';

import { scene } from './render';
import { clack, deal as dealSound } from './sfx';
import { V } from './util';
import { wallet } from './wallet';
import { AT, CARD_T, CUT_SPOT, IN_SHOE, PACK, SHOE, TABLE, TOP, TRAY, backMat, blackjackFeltState, btn, buildTable, cardGeo, dblBtn, dealBtn, elementById, felt, msg, panel, setCount, showPile, splitBtn, sweep, topOf, type CardMesh, type Stack } from './blackjackFelt';
import { answerDealer, double, hit, isPlaying, isTheirs, shuffleShoe, split, stand } from './ecs/blackjackTable';
import { burn, cutIn, dealNow, dueMsg, FLICKS, hitBtn, refresh, RIFFLE, stackOf, standBtn } from './blackjackDeal';
import { simulation } from './simulation';

export { stackShoe } from './blackjackDeal';

const { casino }          = simulation;
const { blackjack: game } = casino;

// The steps of the dealer's shuffle still to come.
let steps: { wait: number; run: () => void }[] = [];

const later = (gap: number, ...runs: (() => void)[]) => runs.forEach(run => steps.push({ wait: gap, run }));

function startShuffle()
{
    msg.textContent = dueMsg();
    shuffleShoe(game); // what comes out of the riffles below
    blackjackFeltState.prep = { phase: 'shuffle', pack: stackOf(0, PACK) };
    const cutCard2 = blackjackFeltState.table!.cutCard;

    if (cutCard2.visible)
    {
        slide({ object: cutCard2, to:     PACK, dur:    0.4, lift:   0.06, done:   () =>
        {
            cutCard2.visible = false;
        } });
    }

    later(sweep() + 0.15, gather);
    refresh();
}

function gather()
{
    const group = blackjackFeltState.table!.g;
    const pack  = blackjackFeltState.prep!.pack;
    const all   = DECKS * 52;
    const used  = felt.discards;
    felt.discards = 0;
    showPile();
    blackjackFeltState.table!.next.visible = false; // the shoe's emptied out with the rest
    const fromTray = stackOf(used, TRAY.clone().setY(TOP + 0.03));
    const fromShoe = stackOf(all - used, SHOE.clone());
    slide({ object: fromTray, to: PACK, dur: 0.5, lift: 0.08, done: () => group.remove(fromTray) });
    slide({ object: fromShoe, to:     PACK.clone().setY(TOP + used * CARD_T), dur:    0.55, lift:   0.12, done:   () =>
    {
        group.remove(fromShoe);
        setCount(pack, all);
        later(0.25, () => riffle(3));
    } });
}

function riffle(left: number)
{
    const group  = blackjackFeltState.table!.g;
    const pack   = blackjackFeltState.prep!.pack;
    const count  = pack.userData.n;
    const height = Math.floor(count / 2);
    const stack2 = stackOf(height, PACK);
    const stack3 = stackOf(count - height, PACK.clone().setY(TOP + height * CARD_T));
    setCount(pack, 0);
    msg.textContent = `The dealer riffles the cards… (${4 - left} of 3)`;
    slide({ object: stack2, to: PACK.clone().setX(PACK.x - 0.2), dur: 0.3, lift: 0.03 });
    slide({ object: stack3, to: PACK.clone().setX(PACK.x + 0.2), dur: 0.3, lift: 0.07 });
    later(0.35, () =>
    {
        tween(RIFFLE, factor =>
        {
            setCount(stack2, height * (1 - factor));
            setCount(stack3, (count - height) * (1 - factor));
            setCount(pack, count * factor);
        }, () =>
        {
            group.remove(stack2);
            group.remove(stack3);
            setCount(pack, count);
            later(0.2, left > 1 ? () => riffle(left - 1) : offerCut);
        });

        // a card at a time off each half in turn, onto the middle
        for (let i = 0; i < FLICKS; i++)
        {
            tween(i * RIFFLE / FLICKS, () =>
            {}, () => flick(i % 2 ? stack3 : stack2));
        }
    });
}

function flick(from: Stack)
{
    const group = blackjackFeltState.table!.g;
    const pack  = blackjackFeltState.prep!.pack;
    const mesh2 = new Mesh(cardGeo, backMat);
    mesh2.position.copy(topOf(from)).setY(mesh2.position.y + 0.003);
    group.add(mesh2);
    clack();
    slide({ object: mesh2, to: topOf(pack).setY(topOf(pack).y + 0.004), dur: 0.12, lift: 0.03, done: () => group.remove(mesh2) });
}

function offerCut()
{
    const pack = blackjackFeltState.prep!.pack;
    cutIn.value = String(Math.round((PLAYER_CUT.min + PLAYER_CUT.max) / 2));
    msg.textContent = 'The dealer squares the cards up…';
    slide({ object: pack, to:     CUT_SPOT, dur:    0.45, lift:   0.05, done:   () =>
    {
        blackjackFeltState.prep!.phase = 'cut';
        blackjackFeltState.table!.voice.say('Your cut!');
        msg.textContent = 'Your cut: slide the yellow card into the stack, then cut.';
        blackjackFeltState.table!.cutCard.visible = true;
        placeCutCard();
        refresh();
    } });
}

const GAP     = 0.016;
const inStack = (at: Vector3, y: number) => V(at.x + 0.05, y, at.z + 0.01);

function placeCutCard()
{
    if (blackjackFeltState.prep?.phase !== 'cut')
    {
        return;
    }

    const pr     = blackjackFeltState.prep;
    const count  = DECKS * 52;
    const factor = Number(cutIn.value);
    const point  = pr.pack.position;
    const below  = point.y + (count - factor) * CARD_T;
    pr.over ??= stackOf(0, point);
    setCount(pr.pack, count - factor);
    setCount(pr.over, factor);
    pr.over.position.set(point.x, below + GAP, point.z);
    blackjackFeltState.table!.cutCard.position.copy(inStack(point, below + GAP / 2));
}

function cutAt(factor: number)
{
    const pr = blackjackFeltState.prep;

    if (pr?.phase !== 'cut')
    {
        return;
    }

    factor = game.shoe!.cut(factor);
    cutIn.value = String(factor);
    placeCutCard();
    pr.phase = 'load';
    const group    = blackjackFeltState.table!.g;
    const cutCard2 = blackjackFeltState.table!.cutCard;
    const pack     = pr.pack;
    const top      = pr.over!;
    const count    = DECKS * 52;
    const aside    = pack.position.clone().setX(pack.position.x + 0.24);
    pr.over = undefined;
    msg.textContent = 'Cut! The top goes to the bottom…';
    dealSound();
    slide({ object: top, to: aside, dur: 0.4, lift: 0.08 }); // the cards above the cut card, off to one side
    later(0.5, () =>
    {
    // ...and the rest goes on top of them, the cut card riding along
        slide({ object: pack, to:     aside.clone().setY(aside.y + factor * CARD_T), dur:    0.5, lift:   0.1, done:   () =>
        {
            group.remove(top);
            pack.position.copy(aside);
            setCount(pack, count);
        } });
        slide({ object: cutCard2, to: inStack(aside, aside.y + count * CARD_T), dur: 0.5, lift: 0.1 });
    }, () =>
    {
        msg.textContent = 'The cut card goes in a deck from the back…';
        slide({ object: cutCard2, to: inStack(aside, aside.y + CUT_CARD * CARD_T), dur: 0.6, lift: 0.03 });
    });
    later(0.8, () =>
    {
        msg.textContent = 'Into the shoe…';
        slide({ object: pack, to:     IN_SHOE, dur:    0.5, lift:   0.12, done:   () =>
        {
            group.remove(pack);
            blackjackFeltState.table!.next.visible = true;
        } });
        slide({ object: cutCard2, to:     IN_SHOE.clone().setY(IN_SHOE.y + CUT_CARD * CARD_T), dur:    0.5, lift:   0.12, done:   () =>
        {
            cutCard2.visible = false;
        } });
    }, () =>
    {
        msg.textContent = 'The dealer burns the top card…';
        burn();
    }, () =>
    {
        blackjackFeltState.prep = null;
        msg.textContent = greeting('Put a stake down and deal');
        refresh();
    });
    refresh();
}

// They've gone for good: the dealer cuts, and the shoe is ready by the time they're back.
function finishShuffle()
{
    while (blackjackFeltState.prep)
    {
        if (blackjackFeltState.prep.phase === 'cut')
        {
            cutAt(game.shoe!.dealerCut());
        }

        const rest = steps;
        steps = [];
        rest.forEach(({ run }) => run());
        settleTweens();
    }
}

dealBtn.addEventListener('click', dealNow);
hitBtn.addEventListener('click', () => hit(casino));
standBtn.addEventListener('click', () => stand(casino));
dblBtn.addEventListener('click', () => double(casino));
splitBtn.addEventListener('click', () => split(casino));
btn('insureYes').addEventListener('click', () => answerDealer(casino, { yes: true }));
btn('insureNo').addEventListener('click', () => answerDealer(casino, { yes: false }));
cutIn.addEventListener('input', placeCutCard);
btn('cutBtn').addEventListener('click', () => cutAt(Number(cutIn.value)));
const pad = gamePad({
    seat: game.seat, at:   AT, icon: '🃏', panel,
    game: {
        opened()
        {
            if (game.shoe!.due && wallet.money > 0)
            {
                blackjackFeltState.shuffleIn = 0.4;
                msg.textContent = dueMsg();
            }
            else if (!game.round)
            {
                msg.textContent = greeting('Put a stake down and deal');
            }

            refresh();
        },
        greet()
        {
            blackjackFeltState.table!.voice.say('Good luck!');
        },
        say:  text => blackjackFeltState.table!.voice.say(text),
        away: "I'll wait!",
        ask:  elementById('blackjackAsk'),
    },
    view: {
        at: V(TABLE.x, AT.y + TOP + 0.3, TABLE.z - 0.12), from: V(0, 1.05, 1).normalize(), wide: 1.45, tall: 1.2,
    } });

export function enableBlackjack()
{
    blackjackFeltState.table = buildTable();
    simulation.obstacles.boxes.blackjack = [{ x: TABLE.x, z: TABLE.z - 0.2, hx: 1.08 + 0.3, hz: 0.6 + 0.3 }];
    scene.add(blackjackFeltState.table.g);
    pad.enable();

    return blackjackFeltState.table.g;
}

game.watch.playedOut = finishShuffle;

game.watch.turning = dt =>
{
    if (!blackjackFeltState.table)
    {
        return;
    }

    blackjackFeltState.table.voice.upd(dt);
    shuffleWhenDue(dt);
    takeSteps(dt);
};

function shuffleWhenDue(dt: number)
{
    if (game.seat.taken && game.shoe!.due && !blackjackFeltState.prep && !blackjackFeltState.presenting && !isPlaying(game) && wallet.money > 0)
    {
        blackjackFeltState.shuffleIn -= dt;

        if (blackjackFeltState.shuffleIn <= 0)
        {
            startShuffle();
        }
    }
}

function takeSteps(dt: number)
{
    if (!steps.length)
    {
        return;
    }

    steps[0].wait -= dt;

    while (steps.length && steps[0].wait <= 0)
    {
        const step = steps.shift()!;

        if (steps.length)
        {
            steps[0].wait += step.wait;
        }

        step.run();
    }
}

export const dealerSays = () => blackjackFeltState.table?.voice.text ?? '';

export function onFelt()
{
    const name = (cardMesh2: CardMesh) => cardMesh2.userData.up ? rankName(cardMesh2.userData.card) + cardMesh2.userData.card.suit : '?';

    const collectFilter = () =>
    {
        const mapped = blackjackFeltState.table?.totals.map(second => second.text);

        return mapped?.filter(Boolean);
    };

    return {
        dealer:      felt.dealer.map(name), hands:       felt.hands.map(cardMesh2 => cardMesh2.map(name)),
        dealerTotal: blackjackFeltState.table?.dealerTotal.text ?? '', totals:      collectFilter() ?? [],
        active:      isTheirs(game) ? game.round!.active : -1, discards:    felt.discards,
        chips:       felt.bets.length, insurance:   !!felt.insurance,
        shuffle:     blackjackFeltState.prep?.phase ?? (game.shoe!.due ? 'due' : ''), stack:       (blackjackFeltState.prep?.pack.userData.n ?? 0) + (blackjackFeltState.prep?.over?.userData.n ?? 0), cutCard:     !!blackjackFeltState.table?.cutCard.visible,
        presenting:  blackjackFeltState.presenting,
    };
}

export const inShoe = () => game.shoe!.left;
