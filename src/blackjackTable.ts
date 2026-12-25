import { Mesh, Vector3 } from 'three';
import { CUT_CARD, DECKS, PLAYER_CUT, rankName, type Shoe } from './ecs/blackjack';
import { cutShoe, GATHER, RIFFLE, SQUARE_UP, type ShuffleStep } from './ecs/blackjackShuffle';
import { easeOut } from './ecs/ease';
import { gamePad, greeting, slide, tween } from './casinoKit';

import { scene } from './render';
import { clack, deal as dealSound } from './sfx';
import { V } from './util';
import { wallet } from './wallet';
import { AT, CARD_T, CUT_SPOT, PACK, TABLE, TOP, TRAY, TRAY_FLOOR, backMat, blackjackFeltState, btn, buildTable, cardGeo, dblBtn, dealBtn, elementById, felt, lean, msg, panel, setCount, showPile, splitBtn, stackInShoe, sweep, topOf, type CardMesh, type Stack } from './blackjackFelt';
import { answerDealer, double, hit, isTheirs, split, stand } from './ecs/blackjackTable';
import { burn, cutIn, dealNow, dueMsg, FLICKS, hitBtn, refresh, stackOf, standBtn } from './blackjackDeal';
import { simulation } from './simulation';

export { stackShoe } from './blackjackDeal';

const { casino }          = simulation;
const { blackjack: game } = casino;

const CARDS = DECKS * 52;
const LOAD  = 0.5;
const ASIDE = CUT_SPOT.clone().setX(CUT_SPOT.x + 0.24);

const onTable = () => blackjackFeltState.table!;
const thePack = () => blackjackFeltState.prep!.pack;

// The dealer's shuffle, acted out as the rules get to each part of it.
function showShuffling(step: ShuffleStep)
{
    switch (step.does)
    {
        case 'sweep':
            clearTable(step.why);
            break;
        case 'gather':
            gather();
            break;
        case 'riffle':
            riffle(step.time);
            break;
        case 'square up':
            squareUp();
            break;
        case 'offer the cut':
            offerCut();
            break;
        case 'cut':
            liftTop(step.at);
            break;
        case 'bottom on top':
            putBottomOnTop();
            break;
        case 'cut card in':
            putCutCardIn();
            break;
        case 'into the shoe':
            loadShoe();
            break;
        case 'burn':
            msg.textContent = 'The dealer burns the top card…';
            burn(step.card);
            break;
        case 'ready':
            blackjackFeltState.prep = null;
            msg.textContent = greeting('Put a stake down and deal');
            refresh();
            break;
    }
}

function clearTable(why: Shoe['due'])
{
    const { cutCard } = onTable();
    msg.textContent = dueMsg(why);
    blackjackFeltState.prep = { pack: stackOf(0, PACK) };

    if (cutCard.visible)
    {
        slide({ object: cutCard, to:     PACK, dur:    0.4, lift:   0.06, done:   () =>
        {
            cutCard.visible = false;
        } });
    }

    sweep();
    refresh();
}

function gather()
{
    const { g: group, next } = onTable();
    const pack               = thePack();
    const used               = felt.discards;
    felt.discards = 0;
    showPile();
    next.visible = false; // the shoe's emptied out with the rest
    const fromTray = stackOf(used, TRAY.clone().setY(TOP + TRAY_FLOOR));
    const fromShoe = stackOf(CARDS - used, stackInShoe(CARDS - used));
    slide({ object: fromTray, to: PACK, dur: 0.5, lift: 0.08, done: () => group.remove(fromTray) });
    slide({ object: fromShoe, to:     PACK.clone().setY(TOP + used * CARD_T), dur:    GATHER, lift:   0.12, done:   () =>
    {
        group.remove(fromShoe);
        setCount(pack, CARDS);
    } });
    tween(GATHER, factor => lean(fromShoe, 1 - easeOut(factor)));
}

function riffle(time: number)
{
    const pack   = thePack();
    const height = CARDS / 2;
    const stack2 = stackOf(height, PACK);
    const stack3 = stackOf(height, PACK.clone().setY(TOP + height * CARD_T));
    setCount(pack, 0);
    msg.textContent = `The dealer riffles the cards… (${time} of ${RIFFLE.times})`;
    slide({ object: stack2, to: PACK.clone().setX(PACK.x - 0.2), dur: 0.3, lift: 0.03 });
    slide({ object: stack3, to: PACK.clone().setX(PACK.x + 0.2), dur: 0.3, lift: 0.07 });
    tween(RIFFLE.apart, () =>
    {}, () => flowTogether([stack2, stack3], pack));
}

function flowTogether(halves: [Stack, Stack], pack: Stack)
{
    tween(RIFFLE.flow, factor =>
    {
        halves.forEach(half => setCount(half, CARDS / 2 * (1 - factor)));
        setCount(pack, CARDS * factor);
    }, () =>
    {
        onTable().g.remove(...halves);
        setCount(pack, CARDS);
    });

    // a card at a time off each half in turn, onto the middle
    for (let i = 0; i < FLICKS; i++)
    {
        tween(i * RIFFLE.flow / FLICKS, () =>
        {}, () => flick(halves[(i + 1) % 2], pack));
    }
}

function flick(from: Stack, pack: Stack)
{
    const { g: group } = onTable();
    const mesh2        = new Mesh(cardGeo, backMat);
    mesh2.position.copy(topOf(from)).setY(mesh2.position.y + 0.003);
    group.add(mesh2);
    clack();
    slide({ object: mesh2, to: topOf(pack).setY(topOf(pack).y + 0.004), dur: 0.12, lift: 0.03, done: () => group.remove(mesh2) });
}

function squareUp()
{
    cutIn.value = String(Math.round((PLAYER_CUT.min + PLAYER_CUT.max) / 2));
    msg.textContent = 'The dealer squares the cards up…';
    slide({ object: thePack(), to: CUT_SPOT, dur: SQUARE_UP, lift: 0.05 });
}

function offerCut()
{
    thePack().position.copy(CUT_SPOT);
    onTable().voice.say('Your cut!');
    msg.textContent = 'Your cut: slide the yellow card into the stack, then cut.';
    onTable().cutCard.visible = true;
    placeCutCard();
    refresh();
}

const GAP     = 0.016;
const inStack = (at: Vector3, y: number) => V(at.x + 0.05, y, at.z + 0.01);

function placeCutCard()
{
    if (game.shuffle?.phase === 'cut')
    {
        splitPack(Number(cutIn.value));
    }
}

// The stack in two, with the cut card between: `above` cards over it.
function splitPack(above: number)
{
    const pr    = blackjackFeltState.prep!;
    const point = pr.pack.position;
    const below = point.y + (CARDS - above) * CARD_T;
    pr.over ??= stackOf(0, point);
    setCount(pr.pack, CARDS - above);
    setCount(pr.over, above);
    pr.over.position.set(point.x, below + GAP, point.z);
    onTable().cutCard.position.copy(inStack(point, below + GAP / 2));
}

// The cards above the cut card go off to one side...
function liftTop(above: number)
{
    const pr = blackjackFeltState.prep!;
    cutIn.value = String(above);
    splitPack(above);
    msg.textContent = 'Cut! The top goes to the bottom…';
    dealSound();
    pr.top = pr.over;
    pr.over = undefined;
    slide({ object: pr.top!, to: ASIDE, dur: 0.4, lift: 0.08 });
    refresh();
}

// ...and the rest goes on top of them, the cut card riding along.
function putBottomOnTop()
{
    const { pack, top }         = blackjackFeltState.prep!;
    const { g: group, cutCard } = onTable();
    slide({ object: pack, to:     ASIDE.clone().setY(ASIDE.y + top!.userData.n * CARD_T), dur:    0.5, lift:   0.1, done:   () =>
    {
        group.remove(top!);
        pack.position.copy(ASIDE);
        setCount(pack, CARDS);
    } });
    slide({ object: cutCard, to: inStack(ASIDE, ASIDE.y + CARDS * CARD_T), dur: 0.5, lift: 0.1 });
}

function putCutCardIn()
{
    msg.textContent = 'The cut card goes in a deck from the back…';
    slide({ object: onTable().cutCard, to: inStack(ASIDE, ASIDE.y + CUT_CARD * CARD_T), dur: 0.6, lift: 0.03 });
}

function loadShoe()
{
    const pack                        = thePack();
    const { g: group, next, cutCard } = onTable();
    msg.textContent = 'Into the shoe…';
    slide({ object: pack, to:     stackInShoe(CARDS), dur:    LOAD, lift:   0.12, done:   () =>
    {
        group.remove(pack);
        next.visible = true;
    } });
    slide({ object: cutCard, to:     stackInShoe(CARDS - CUT_CARD), dur:    LOAD, lift:   0.12, done:   () =>
    {
        cutCard.visible = false;
        lean(cutCard, 0);
    } });
    tween(LOAD, factor =>
    {
        lean(pack, easeOut(factor));
        lean(cutCard, easeOut(factor));
    });
}

dealBtn.addEventListener('click', dealNow);
hitBtn.addEventListener('click', () => hit(casino));
standBtn.addEventListener('click', () => stand(casino));
dblBtn.addEventListener('click', () => double(casino));
splitBtn.addEventListener('click', () => split(casino));
btn('insureYes').addEventListener('click', () => answerDealer(casino, { yes: true }));
btn('insureNo').addEventListener('click', () => answerDealer(casino, { yes: false }));
cutIn.addEventListener('input', placeCutCard);
btn('cutBtn').addEventListener('click', () => cutShoe(game, Number(cutIn.value)));
const pad = gamePad({
    seat: game.seat, at:   AT, icon: '🃏', panel,
    game: {
        opened()
        {
            if (game.shoe.due && wallet.money > 0)
            {
                msg.textContent = dueMsg(game.shoe.due);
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
    scene.add(blackjackFeltState.table.g);
    pad.enable();

    return blackjackFeltState.table.g;
}

game.watch.shuffling = showShuffling;
game.watch.turning = dt => blackjackFeltState.table?.voice.upd(dt);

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
        shuffle:     game.shuffle?.phase ?? (game.shoe.due ? 'due' : ''), stack:       (blackjackFeltState.prep?.pack.userData.n ?? 0) + (blackjackFeltState.prep?.over?.userData.n ?? 0), cutCard:     !!blackjackFeltState.table?.cutCard.visible,
        presenting:  game.cutCardOut > 0,
    };
}

export const inShoe = () => game.shoe.left;
