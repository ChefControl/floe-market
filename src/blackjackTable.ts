import {
    BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, Shape, Vector2, Vector3,
    type Object3D,
} from 'three';
import {
    BlackjackRound, CUT_CARD, DECKS, handValue, isBust, isRed, PLAYER_CUT, rankName, resultLine, Shoe, type Card,
} from './blackjack';
import { badge, cheer, chipStack, easeInOut, easeOut, gamePad, greeting, settleTweens, slide, speaker, Stakes, tally, tween } from './casinoKit';
import { allYear, Person, SUITS } from './characters';
import { GAMES, pushOutOfBox } from './layout';
import { canvasTex, FONT, mesh, rr, scene } from './render';
import { cardLand, cardSlide, clack, deal as dealSound, lose, push as pushSound, win } from './sfx';
import type { Moves } from './round';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V, type XZ } from './util';
import { addMoney, wallet } from './wallet';
import { scoreBet } from './worstBet';

const LABEL_VALUE2_TOTAL_LIMIT = 21;

const AT    = GAMES.blackjack;
const TABLE = { x: AT.x, z: AT.z - 1.75 };

const TOP    = 0.68;
const  EDGE  = -0.45;
const  right = 0.98;

const SLIDE      = 0.4;
const  FLIP      = 0.3;
const  SLOW_FLIP = 0.65;

const PULL = 0.18;

const CARD_GAP = SLIDE + FLIP + 0.05;

// ---------- 3D table ----------
const CARD    = { w: 0.17, h: 0.24 };
const cardGeo = new PlaneGeometry(CARD.w, CARD.h).rotateX(-Math.PI / 2);

const SHOE_AT                       = V(0.62, TOP, -0.26);
const  SHOE_YAW                     = -Math.PI / 2 + 0.35;
const SHOE_SIDE: [number, number][] = [[-0.16, 0], [0.16, 0], [0.16, 0.028], [0.135, 0.045], [-0.1, 0.15], [-0.16, 0.15]];
const SLOPE                         = Math.atan2(0.15 - 0.045, 0.135 + 0.1);

const DOWNHILL   = V(0, -Math.sin(SLOPE), Math.cos(SLOPE));
const  OFF_SLOPE = V(0, Math.cos(SLOPE), Math.sin(SLOPE));

const NEXT  = V(0, 0.0975, 0.0175).addScaledVector(OFF_SLOPE, 0.004);
const  DOWN = V(0, 0.003, 0.3);

const shoeAt = (vector: Vector3) => vector.clone().applyAxisAngle(V(0, 1, 0), SHOE_YAW).add(SHOE_AT);

const SHOE  = shoeAt(V(0, 0.09, -0.02));
const  TRAY = V(-0.64, TOP + 0.02, -0.27);

const CARD_T = 0.0004;

const PACK      = V(0, TOP, -0.02);
const  CUT_SPOT = V(0, TOP, 0.14);
const  IN_SHOE  = shoeAt(V(0, 0.01, -0.03));

const CUT_OUT    = V(0.6, TOP + 0.003, 0.03);
const  TO_PLAYER = V(0.4, TOP + 0.012, 0.26);

const RACK = V(0, TOP, -0.36);

const drawCardFace = (card: Card) => (context: CanvasRenderingContext2D, width2: number, height: number) =>
{
    context.clearRect(0, 0, width2, height);
    context.fillStyle = '#FFFDF8';
    rr({ context, x: 2, y: 2, width: width2 - 4, height: height - 4, radius: 14 });
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,.18)';
    context.lineWidth = 2;
    context.stroke();
    const ink = isRed(card) ? '#C8323F' : '#1F2A33';
    context.fillStyle = ink;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `800 46px ${FONT}`;
    context.fillText(rankName(card), 30, 34);
    context.font = '36px serif';
    context.fillText(card.suit, 30, 74);
    context.font = '84px serif';
    context.fillText(card.suit, width2 / 2 + 10, height / 2 + 30);
};

const faces = new Map<string, MeshLambertMaterial>();

function faceMat(card: Card)
{
    const key    = rankName(card) + card.suit;
    let material = faces.get(key);

    if (!material)
    {
        faces.set(key, material = new MeshLambertMaterial({ map: canvasTex(128, 180, drawCardFace(card)).tex, alphaTest: 0.5 }));
    }

    return material;
}

function drawBack(context: CanvasRenderingContext2D, width2: number, height: number)
{
    context.fillStyle = '#8E1F2F';
    context.fillRect(0, 0, width2, height);
    context.strokeStyle = '#B0283A';
    context.lineWidth = 6;

    for (let i = -height; i < width2 + height; i += 14)
    {
        context.beginPath();
        context.moveTo(i, 0);
        context.lineTo(i + height, height);
        context.moveTo(i + height, 0);
        context.lineTo(i, height);
        context.stroke();
    }
}

const backMat = new MeshLambertMaterial({
    alphaTest: 0.5,
    map:       canvasTex(128, 180, (context, width2, height) =>
    {
        context.fillStyle = '#FFFDF8';
        rr({ context, x: 2, y: 2, width: width2 - 4, height: height - 4, radius: 14 });
        context.fill();
        context.save();
        rr({ context, x: 10, y: 10, width: width2 - 20, height: height - 20, radius: 8 });
        context.clip();
        drawBack(context, width2, height);
        context.restore();
    }).tex,
});

const stackGeo  = new BoxGeometry(CARD.w, 1, CARD.h).translate(0, 0.5, 0);
const edgeMat   = new MeshLambertMaterial({ color: 0xF4EEE2 });
const stackMats = [edgeMat, edgeMat, new MeshLambertMaterial({
    map: canvasTex(128, 180, (context, width2, height) =>
    {
        context.fillStyle = '#FFFDF8';
        context.fillRect(0, 0, width2, height);
        context.save();
        context.beginPath();
        context.rect(10, 10, width2 - 20, height - 20);
        context.clip();
        drawBack(context, width2, height);
        context.restore();
    }).tex,
}), edgeMat, edgeMat, edgeMat];
type Stack = Mesh & { userData: { n: number } };

function setCount(stack2: Stack, count: number)
{
    count = Math.max(0, Math.round(count));
    stack2.userData.n = count;
    stack2.scale.y = Math.max(1e-4, count * CARD_T);
    stack2.visible = count > 0;
}

const topOf = (stack2: Stack) => stack2.position.clone().setY(stack2.position.y + stack2.userData.n * CARD_T);

// A card on the table: face down until it's turned over.
type CardMesh = Group & { userData: { card: Card; up: boolean } };

function cardMesh(card: Card)
{
    const cardMesh2 = new Group() as CardMesh;
    const back      = new Mesh(cardGeo, backMat);
    back.rotation.z = Math.PI;
    cardMesh2.add(new Mesh(cardGeo, faceMat(card)), back);
    cardMesh2.children.forEach(object =>
    {
        object.receiveShadow = true;
    });
    cardMesh2.rotation.z = Math.PI;
    cardMesh2.userData = { card, up: false };

    return cardMesh2;
}

const FELT_PX = 1024;

function drawFelt(context: CanvasRenderingContext2D, width2: number, height: number)
{
    context.clearRect(0, 0, width2, height);
    const factor = width2 / (2 * right);
    const  cx    = width2 / 2;

    const arc = (text: string, radius: number, size: number) =>
    {
        context.font = `800 ${size}px ${FONT}`;
        const span = context.measureText(text).width / (radius * factor);
        let angle  = Math.PI / 2 + span / 2;

        for (const ch of text)
        {
            const cw = context.measureText(ch).width / (radius * factor);
            angle -= cw / 2;
            context.save();
            context.translate(cx + Math.cos(angle) * radius * factor, Math.sin(angle) * radius * factor);
            context.rotate(angle - Math.PI / 2);
            context.fillText(ch, 0, 0);
            context.restore();
            angle -= cw / 2;
        }
    };

    context.fillStyle = 'rgba(242,193,78,.75)';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    arc('BLACKJACK PAYS 3 TO 2', 0.52, 30);
    context.fillStyle = 'rgba(255,248,236,.45)';
    arc('INSURANCE PAYS 2 TO 1', 0.43, 22);
    context.strokeStyle = 'rgba(255,248,236,.55)';
    context.lineWidth = 5;
    context.beginPath();
    context.arc(cx, 0, right * factor - 14, 0, Math.PI);
    context.stroke();

    for (const x of [0])
    {
        context.beginPath();
        context.arc(cx + x * factor, (0.42 - EDGE) * factor, 0.075 * factor, 0, Math.PI * 2);
        context.stroke();
    }
}

function buildTable()
{
    const group = new Group();
    group.position.set(TABLE.x, AT.y, TABLE.z);
    const half = ({ radius, height, color: color2, y }: { radius: number; height: number; color: number; y: number }) =>
        mesh({ geo: new CylinderGeometry(radius, radius, height, 36, 1, false, -Math.PI / 2, Math.PI), material: color2, x: 0, y, z: EDGE, cast: true });
    group.add(half({ radius: 0.95, height: 0.58, color: 0x6B3E26, y: 0.29 }));
    group.add(half({ radius: right + 0.1, height: 0.08, color: 0x8A5A3B, y: 0.62 }));
    group.add(half({ radius: right, height: 0.09, color: 0x2E7D4F, y: 0.63 }));
    const print = new Mesh(new PlaneGeometry(2 * right, right).rotateX(-Math.PI / 2),
        new MeshLambertMaterial({ map: canvasTex(FELT_PX, FELT_PX / 2, drawFelt).tex, transparent: true, depthWrite: false }));
    print.position.set(0, TOP + 0.001, EDGE + right / 2);
    print.receiveShadow = true;
    group.add(print);
    // the shoe, and the discard tray across from it
    const shoe = new Group();
    shoe.position.copy(SHOE_AT);
    shoe.rotation.y = SHOE_YAW;
    const side = new Shape(SHOE_SIDE.map(([z, y]) => new Vector2(z, y)));
    shoe.add(mesh({ geo: new ExtrudeGeometry(side, { depth: 0.24, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.12, 0, 0), material: 0x8E1F2F, x: 0, y: 0, z: 0, cast: true }));

    // the next card on the slope, between two rails, its lower end tucked behind the lip at the mouth
    return finishAlong();

function finishAlong()
{
const along = (object: Object3D, at: Vector3) =>
    {
        object.position.copy(at);
        object.rotation.x = SLOPE;
        shoe.add(object);
    };

    const next = new Mesh(cardGeo, backMat);
    next.receiveShadow = true;
    along(next, NEXT);
    const mid = V(0, 0.0975, 0.0175);

    for (const x of [-1, 1])
    {
        along(mesh({ geo: new BoxGeometry(0.024, 0.03, 0.26), material: 0x6E1824, x: 0, y: 0, z: 0, cast: true }), mid.clone().setX(x * 0.108).addScaledVector(OFF_SLOPE, 0.012));
    }

    return finishCutCard();

function finishCutCard()
{
shoe.add(mesh({ geo: new BoxGeometry(0.24, 0.02, 0.03), material: 0x6E1824, x: 0, y: 0.047, z: 0.147, cast: true }));
    shoe.add(mesh({ geo: new BoxGeometry(0.17, 0.006, 0.004), material: 0x1F1012, x: 0, y: 0.03, z: 0.161 }));
    // the weight behind the cards, that keeps the next one up at the mouth, with a brass knob to lift it by
    shoe.add(mesh({ geo: new BoxGeometry(0.17, 0.03, 0.05), material: 0x2A1A1C, x: 0, y: 0.165, z: -0.13, cast: true }));
    shoe.add(mesh({ geo: new CylinderGeometry(0.014, 0.014, 0.022, 10), material: 0xD4A548, x: 0, y: 0.19, z: -0.13, cast: true }));
    group.add(shoe);
    group.add(mesh({ geo: new BoxGeometry(0.24, 0.03, 0.32), material: 0x5A1420, x: TRAY.x, y: TOP + 0.015, z: TRAY.z, cast: true }));
    const pile = mesh({ geo: stackGeo, material: stackMats, x: TRAY.x, y: TOP + 0.03, z: TRAY.z }) as Stack;
    setCount(pile, 0);
    group.add(pile);
    // the yellow plastic cut card: in the shoe until it comes out, or in the stack for the cut
    const cutCard = mesh({ geo: new BoxGeometry(CARD.w + 0.004, 0.003, CARD.h), material: 0xF5D03A, x: 0, y: 0, z: 0, cast: true });
    cutCard.visible = false;
    group.add(cutCard);
    // the dealer's chip rack
    const chip = new CylinderGeometry(0.05, 0.05, 1, 14);
    [[-0.24, 0xC8323F, 6], [-0.12, 0x22874A, 4], [0, 0x1F2A33, 7], [0.12, 0x6A3FA0, 3], [0.24, 0xC8323F, 5]].forEach(([x, color2, count]) =>
    {
        const mesh2 = mesh({ geo: chip, material: color2, x, y: TOP + count * 0.0065, z: RACK.z - 0.04, cast: true });
        mesh2.scale.y = count * 0.013;
        group.add(mesh2);
    });
    const dealer = allYear(new Person(SUITS[0], 'fancy')).standStill();
    dealer.position.set(0, 0, -0.95);
    group.add(dealer);
    // close up, smaller than most: the dealer's top hat reaches the top of the view, and their bubble comes down over it
    const voice = speaker(group, 2.0, 0.22);

    return { g: group, voice, next, pile, cutCard, dealerTotal: badge(group), totals: [badge(group), badge(group)], ring: activeRing(group) };
}
}
}

function activeRing(on: Object3D)
{
    const canvasTex2 = canvasTex(128, 64, (context, width2, height) =>
    {
        context.strokeStyle = '#F2C14E';
        context.lineWidth = 6;
        rr({ context, x: 4, y: 4, width: width2 - 8, height: height - 8, radius: 12 });
        context.stroke();
    });
    const mesh2 = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: canvasTex2.tex, transparent: true, depthWrite: false }));
    mesh2.visible = false;
    on.add(mesh2);

    return mesh2;
}

// ---------- state ----------
let table: ReturnType<typeof buildTable> | null = null;
// The game's luck, read at each draw (so the shoe shuffles with whatever Math.random is then).
const luck = () => Math.random();
let shoe   = new Shoe(luck);
// Seconds until the dealer starts shuffling, once it's due and the player's at the table with cash to play.
let shuffleIn = 0;

let presenting = false;

let prep: { phase: 'shuffle' | 'cut' | 'load'; pack: Stack; over?: Stack } | null = null;
let round: BlackjackRound | null                                                  = null;

let seen = { dealer: 0, hole: false, hands: [0], down: new Set<number>() };

let waiting = false;

let ending = false;

let queue: { wait: number; run: () => void }[] = [];

let owed = 0;

// Applies the money a round moves to the wallet. What it owes is in flight, so a save mid-hand keeps it.
function apply(moves2: Moves)
{
    tally(moves2);

    if (moves2.take)
    {
        wallet.money -= moves2.take;
    }

    if (moves2.owed !== undefined)
    {
        wallet.inFlight += moves2.owed - owed;
        owed = moves2.owed;
    }

    if (moves2.pay)
    {
        addMoney(moves2.pay);
    }
}

const felt = { dealer: [] as CardMesh[], hands: [[]] as CardMesh[][], bets: [] as Group[], insurance: null as Group | null, discards: 0 };

// ---------- controls ----------
const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('blackjack');
const  msg        = elementById('bjMsg');
const dealBtn     = elementById('deal') as HTMLButtonElement;
const  acts       = elementById('bjActs');
const  ask        = elementById('bjAsk');
const btn         = (id: string) => elementById(id) as HTMLButtonElement;
const hitBtn      = btn('hit');
const  standBtn   = btn('stand');
const  dblBtn     = btn('double');
const  splitBtn   = btn('split');
const cutEl       = elementById('bjCut');
const  cutIn      = elementById('cutAt') as HTMLInputElement;
cutIn.min = String(PLAYER_CUT.min);
cutIn.max = String(PLAYER_CUT.max);

const live = () => !!round && round.phase !== 'done';

const busy   = () => !!prep || (!!shoe.due && wallet.money > 0);
const stakes = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: live, picked: () => refresh() });

const label = (cards: Card[]) =>
{
    const value2 = handValue(cards);

    return value2.soft && value2.total < LABEL_VALUE2_TOTAL_LIMIT && cards.length > 1 ? `soft ${value2.total}` : String(value2.total);
};

const turn = () => round?.phase === 'player' && !waiting;
// The hand being played, while it's the player's turn.
const playing = () => turn() ? round!.hands[round!.active] : null;

// ---------- where things go on the felt ----------
const STEP = 0.11;

const handRow    = (i: number, count: number) => count > 1 ? { x: i ? 0.1 : -0.5, z: 0.2, step: 0.09 } : { x: -0.2, z: 0.2, step: STEP };
const DEALER_ROW = { x: -0.2, z: -0.13, step: STEP };
const cardAt     = (row: { x: number; z: number; step: number }, j: number) => V(row.x + j * row.step, TOP + 0.003 + j * 0.002, row.z);
const betAt      = (i: number, count: number) => count > 1 ? V(i ? 0.3 : -0.32, TOP, 0.42) : V(0, TOP, 0.42);

function refresh()
{
    const blackjackRound = round;

    if (table)
    {
        const time = table;

        const placeBlackjackRound = () =>
{
if (blackjackRound)
        {
            const ds  = blackjackRound.dealer.slice(0, seen.dealer);
            const  up = ds.filter((_, i) => i !== 1 || seen.hole);
            time.dealerTotal.set(up.length ? label(up) : '');
            time.dealerTotal.sprite.position.set(DEALER_ROW.x - 0.22, TOP + 0.08, DEALER_ROW.z);
            blackjackRound.hands.forEach((hand, i) =>
            {
                const row    = handRow(i, blackjackRound.hands.length);
                const  shown = hand.cards.slice(0, seen.hands[i]);
                time.totals[i].set(shown.length ? label(shown) + (seen.down.has(i) ? ' + ?' : '') : '', turn() && i === blackjackRound.active);
                time.totals[i].sprite.position.set(row.x - 0.22, TOP + 0.08, row.z);
            });
            time.totals.slice(blackjackRound.hands.length).forEach(second => second.set(''));
            const on = turn() && blackjackRound.hands.length > 1 ? blackjackRound.hands[blackjackRound.active] : null;
            time.ring.visible = !!on;

            if (on)
            {
                const row    = handRow(blackjackRound.active, 2);
                const  count = Math.max(2, on.cards.length);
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
    cutEl.hidden = prep?.phase !== 'cut';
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

const later = (gap: number, ...steps: (() => void)[]) => steps.forEach(run => queue.push({ wait: gap, run }));

const easeIn = (factor: number) => factor * factor * factor;

const easeOutBack = (factor: number, scale2 = 1.2) => 1 + (scale2 + 1) * Math.pow(factor - 1, 3) + scale2 * Math.pow(factor - 1, 2);

const PATH = [NEXT, NEXT.clone().addScaledVector(DOWNHILL, 0.2), DOWN].map(shoeAt);

function drawOut({ object, to, yaw = 0, done }: { object: Object3D; to: Vector3; yaw?: number; done?: () => void })
{
    const time               = table!;
    const  [from, lip, down] = PATH;
    object.rotation.order = 'YXZ';
    object.position.copy(from);
    object.rotation.x = SLOPE;
    object.rotation.y = SHOE_YAW;
    cardSlide();

    if (time.next.visible)
    {
        time.next.visible = false;
        tween(PULL, () =>
        {}, () =>
        {
            time.next.visible = !prep || prep.phase === 'load';
            tween(0.14, factor =>
            {
                time.next.position.copy(NEXT).addScaledVector(DOWNHILL, -0.05 * (1 - easeOut(factor)));
            });
        });
    }

    tween(PULL, factor =>
    {
        const entry  = easeIn(factor);
        const  first = 1 - entry;
        // a curve down the slope, out past the lip, onto the felt
        object.position.set(first * first * from.x + 2 * first * entry * lip.x + entry * entry * down.x, first * first * from.y + 2 * first * entry * lip.y + entry * entry * down.y,
            first * first * from.z + 2 * first * entry * lip.z + entry * entry * down.z);
        object.rotation.x = SLOPE * (1 - entry);
    }, () =>
    {
        object.rotation.x = 0;
        tween(SLIDE - PULL, factor =>
        {
            object.position.lerpVectors(down, to, easeOutBack(factor, 0.6));
            object.rotation.y = SHOE_YAW + (yaw - SHOE_YAW) * easeOutBack(factor, 1.2);
        }, () =>
        {
            object.position.copy(to);
            object.rotation.y = yaw;
            cardLand();
            done?.();
        });
    });
}

function fromShoe({ card, to, done, yaw = 0 }: { card: Card; to: Vector3; done?: () => void; yaw?: number })
{
    const cardMesh2 = cardMesh(card);
    table!.g.add(cardMesh2);
    drawOut({ object: cardMesh2, to, yaw, done });

    return cardMesh2;
}

function turnOver(cardMesh2: CardMesh, dur: number, done?: () => void)
{
    const y = cardMesh2.position.y;
    dealSound();
    tween(dur, factor =>
    {
        const entry = easeInOut(factor);
        cardMesh2.rotation.z = Math.PI * (1 - entry);
        cardMesh2.position.y = y + Math.sin(Math.PI * entry) * 0.07;
    }, () =>
    {
        cardMesh2.userData.up = true;
        done?.();
    });
}

const showPile = () => setCount(table!.pile, felt.discards);

function burn()
{
    const card = shoe.draw();
    felt.discards++;
    const cardMesh2 = fromShoe({ card, to:   TRAY.clone().setY(TOP + 0.05 + felt.discards * CARD_T), done: () =>
    {
        table!.g.remove(cardMesh2);
        showPile();
    } });
}

const show = ({ index: i, sideways = false, down = false }: { index: number | 'dealer'; sideways?: boolean; down?: boolean }) => () =>
{
    const blackjackRound = round!;
    const  dealer        = i === 'dealer';
    const  row           = dealer ? felt.dealer : felt.hands[i];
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

function sweep()
{
    const ms = [...felt.dealer, ...felt.hands.flat()];
    ms.forEach((cardMesh2, i) => slide({ object: cardMesh2, to: TRAY.clone().setY(TOP + 0.05 + i * 0.002), dur: 0.35 + i * 0.03, lift: 0.06, done: () => table!.g.remove(cardMesh2) }));
    felt.discards += ms.length;
    tween(0.35 + ms.length * 0.03, () =>
    {}, showPile);
    felt.dealer = [];
    felt.hands = [[]];

    return ms.length ? 0.35 + ms.length * 0.03 : 0;
}

function putDown(amount: number, at: Vector3)
{
    const group = chipStack(amount);
    group.position.set(at.x, at.y, 0.75);
    table!.g.add(group);
    slide({ object: group, to: at, dur: 0.3, lift: 0.05 });

    return group;
}

function deal()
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
    const  cost   = money(blackjackRound.insuranceCost);
    table!.voice.say(natural ? 'Even money?' : 'Insurance?');
    msg.textContent = natural ? 'Blackjack! Take even money?' : `Dealer shows an ace. Insurance for ${cost}?`;
    btn('insureYes').textContent = natural ? 'Even money' : `Insure · ${cost}`;
    refresh();
}

function carryOn()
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

function answer(yes: boolean)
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

function hit()
{
    if (!playing())
    {
        return;
    }

    const blackjackRound = round!;
    const  i             = blackjackRound.active;
    apply(blackjackRound.hit());
    waiting = true;
    later(0, show({ index: i }));
    later(CARD_GAP, carryOn);
    refresh();
}

function stand()
{
    if (!playing())
    {
        return;
    }

    apply(round!.stand());
    carryOn();
}

function double()
{
    const hand            = playing();
    const  blackjackRound = round!;

    if (!hand || !blackjackRound.canDouble(wallet.money))
    {
        return;
    }

    const i = blackjackRound.active;
    apply(blackjackRound.double(wallet.money));
    const bet   = felt.bets[i];
    const  more = putDown(hand.stake / 2, bet.position.clone().setX(bet.position.x + 0.12));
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

function split()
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
        table!.voice.say('Blackjack!');
    }
    else if (blackjackRound.hands.length === 1 && isBust(blackjackRound.hands[0].cards))
    {
        table!.voice.say('Bust!');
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
    const group     = table!.g;
    const  toPlayer = (group2: Group) => slide({ object: group2, to: group2.position.clone().setZ(0.9), dur: 0.45, lift: 0.05, done: () => group.remove(group2) });
    const toRack    = (group2: Group) => slide({ object: group2, to: RACK, dur: 0.45, lift: 0.05, done: () => group.remove(group2) });
    const stacks    = (group2: Group) => [group2, ...(group2.userData.more ? [group2.userData.more as Group] : [])];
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
    const  back          = blackjackRound.paid;
    const  staked        = blackjackRound.staked;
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
        table!.voice.say('Big win!');
    }
    else if (isBust(blackjackRound.dealer))
    {
        table!.voice.say('I bust!');
    }
}

    msg.textContent = resultLine(blackjackRound);

    if (shoe.due)
    {
        cutCardOut();
    }

    refresh();
}

const ACROSS = 1.1;
const  SHOWN = 1.2;

function cutCardOut()
{
    const cutCard2 = table!.cutCard;
    presenting = true;
    cutCard2.visible = true;
    drawOut({ object: cutCard2, to:     CUT_OUT, yaw:    0, done:   () =>
    {
        tween(ACROSS, factor => cutCard2.position.lerpVectors(CUT_OUT, TO_PLAYER, easeInOut(factor)), () =>
        {
            table!.voice.say('Cut card!');
            tween(SHOWN, () =>
            {}, () =>
            {
                presenting = false;
                shuffleIn = 0.4;
            });
        });
    } });
}

const dueMsg = () => shoe.due === 'out' ? "The cut card's out: the dealer shuffles…" : 'A fresh shoe: the dealer shuffles…';

function stackOf(count: number, at: Vector3)
{
    const stack2 = mesh({ geo: stackGeo, material: stackMats, x: at.x, y: at.y, z: at.z, cast: true }) as Stack;
    setCount(stack2, count);
    table!.g.add(stack2);

    return stack2;
}

function startShuffle()
{
    msg.textContent = dueMsg();
    round = null;
    shoe.shuffle(); // what comes out of the riffles below
    prep = { phase: 'shuffle', pack: stackOf(0, PACK) };
    const cutCard2 = table!.cutCard;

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
    const group = table!.g;
    const  pack = prep!.pack;
    const  all  = DECKS * 52;
    const  used = felt.discards;
    felt.discards = 0;
    showPile();
    table!.next.visible = false; // the shoe's emptied out with the rest
    const fromTray  = stackOf(used, TRAY.clone().setY(TOP + 0.03));
    const  fromShoe = stackOf(all - used, SHOE.clone());
    slide({ object: fromTray, to: PACK, dur: 0.5, lift: 0.08, done: () => group.remove(fromTray) });
    slide({ object: fromShoe, to:     PACK.clone().setY(TOP + used * CARD_T), dur:    0.55, lift:   0.12, done:   () =>
    {
        group.remove(fromShoe);
        setCount(pack, all);
        later(0.25, () => riffle(3));
    } });
}

const RIFFLE  = 0.8;
const  FLICKS = 12;

function riffle(left: number)
{
    const group   = table!.g;
    const  pack   = prep!.pack;
    const  count  = pack.userData.n;
    const  height = Math.floor(count / 2);
    const stack2  = stackOf(height, PACK);
    const  stack3 = stackOf(count - height, PACK.clone().setY(TOP + height * CARD_T));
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
    const group  = table!.g;
    const  pack  = prep!.pack;
    const  mesh2 = new Mesh(cardGeo, backMat);
    mesh2.position.copy(topOf(from)).setY(mesh2.position.y + 0.003);
    group.add(mesh2);
    clack();
    slide({ object: mesh2, to: topOf(pack).setY(topOf(pack).y + 0.004), dur: 0.12, lift: 0.03, done: () => group.remove(mesh2) });
}

function offerCut()
{
    const pack = prep!.pack;
    cutIn.value = String(Math.round((PLAYER_CUT.min + PLAYER_CUT.max) / 2));
    msg.textContent = 'The dealer squares the cards up…';
    slide({ object: pack, to:     CUT_SPOT, dur:    0.45, lift:   0.05, done:   () =>
    {
        prep!.phase = 'cut';
        table!.voice.say('Your cut!');
        msg.textContent = 'Your cut: slide the yellow card into the stack, then cut.';
        table!.cutCard.visible = true;
        placeCutCard();
        refresh();
    } });
}

const GAP = 0.016;

const inStack = (at: Vector3, y: number) => V(at.x + 0.05, y, at.z + 0.01);

function placeCutCard()
{
    if (prep?.phase !== 'cut')
    {
        return;
    }

    const pr      = prep;
    const  count  = DECKS * 52;
    const  factor = Number(cutIn.value);
    const  point  = pr.pack.position;
    const  below  = point.y + (count - factor) * CARD_T;
    pr.over ??= stackOf(0, point);
    setCount(pr.pack, count - factor);
    setCount(pr.over, factor);
    pr.over.position.set(point.x, below + GAP, point.z);
    table!.cutCard.position.copy(inStack(point, below + GAP / 2));
}

function cutAt(factor: number)
{
    const pr = prep;

    if (pr?.phase !== 'cut')
    {
        return;
    }

    factor = shoe.cut(factor);
    cutIn.value = String(factor);
    placeCutCard();
    pr.phase = 'load';
    const group     = table!.g;
    const  cutCard2 = table!.cutCard;
    const  pack     = pr.pack;
    const  top      = pr.over!;
    const  count    = DECKS * 52;
    const aside     = pack.position.clone().setX(pack.position.x + 0.24);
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
            table!.next.visible = true;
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
        prep = null;
        msg.textContent = greeting('Put a stake down and deal');
        refresh();
    });
    refresh();
}

function finishNow()
{
    while (live() || prep)
    {
        if (!waiting && (round?.phase === 'ask' || round?.phase === 'player'))
        {
            apply(round.walkAway());
            carryOn();
        }

        if (prep?.phase === 'cut')
        {
            cutAt(shoe.dealerCut());
        }

        const other = queue;
        queue = [];
        other.forEach(scale2 => scale2.run());
        settleTweens();
    }
}

dealBtn.addEventListener('click', deal);
hitBtn.addEventListener('click', hit);
standBtn.addEventListener('click', stand);
dblBtn.addEventListener('click', double);
splitBtn.addEventListener('click', split);
btn('insureYes').addEventListener('click', () => answer(true));
btn('insureNo').addEventListener('click', () => answer(false));
cutIn.addEventListener('input', placeCutCard);
btn('cutBtn').addEventListener('click', () => cutAt(Number(cutIn.value)));

const pad = gamePad({ at:     AT, icon:   '🃏', panel, height: {
    opened()
    {
        if (shoe.due && wallet.money > 0)
        {
            shuffleIn = 0.4;
            msg.textContent = dueMsg();
        }
        else if (!round)
        {
            msg.textContent = greeting('Put a stake down and deal');
        }

        refresh();
    },
    closed: finishNow,
    greet()
    {
        table!.voice.say('Good luck!');
    },
    live: () => live() || !!prep,
    say:  text => table!.voice.say(text),
    away: "I'll wait!",
    ask:  elementById('blackjackAsk'),
}, view: {
    at: V(TABLE.x, AT.y + TOP + 0.3, TABLE.z - 0.12), from: V(0, 1.05, 1).normalize(), wide: 1.45, tall: 1.2,
} });

export function enableBlackjack()
{
    table = buildTable();
    scene.add(table.g);
    pad.enable();

    return table.g;
}

export function collideBlackjack(point: XZ)
{
    if (table)
    {
        pushOutOfBox({ point, cx: TABLE.x, cz: TABLE.z - 0.2, hx: 1.08 + 0.3, hz: 0.6 + 0.3 });
    }
}

export function updBlackjack(dt: number)
{
    if (!table)
    {
        return;
    }

    const open = pad.upd(dt);
    table.voice.upd(dt);

    if (open && shoe.due && !prep && !presenting && !live() && wallet.money > 0)
    {
        shuffleIn -= dt;

        if (shuffleIn <= 0)
        {
            startShuffle();
        }
    }

    if (!queue.length)
    {
        return;
    }

    queue[0].wait -= dt;

    while (queue.length && queue[0].wait <= 0)
    {
        const scale2 = queue.shift()!;

        if (queue.length)
        {
            queue[0].wait += scale2.wait;
        }

        scale2.run();
    }
}

export const dealerSays = () => table?.voice.text ?? '';

export function onFelt()
{
    const name = (cardMesh2: CardMesh) => cardMesh2.userData.up ? rankName(cardMesh2.userData.card) + cardMesh2.userData.card.suit : '?';

    const collectFilter = () =>
    {
        const mapped = table?.totals.map(second => second.text);

        return mapped?.filter(Boolean);
    };

    return {
        dealer:      felt.dealer.map(name), hands:       felt.hands.map(cardMesh2 => cardMesh2.map(name)),
        dealerTotal: table?.dealerTotal.text ?? '', totals:      collectFilter() ?? [],
        active:      turn() ? round!.active : -1, discards:    felt.discards,
        chips:       felt.bets.length, insurance:   !!felt.insurance,
        shuffle:     prep?.phase ?? (shoe.due ? 'due' : ''), stack:       (prep?.pack.userData.n ?? 0) + (prep?.over?.userData.n ?? 0), cutCard:     !!table?.cutCard.visible,
        presenting,
    };
}

export const inShoe = () => shoe.left;

export function stackShoe(cards: Card[], under = DECKS * 52)
{
    shoe = Shoe.of([...cards, ...new Shoe(luck).left.slice(0, under).reverse()], luck);
    msg.textContent = greeting('Put a stake down and deal');
    refresh();
}
