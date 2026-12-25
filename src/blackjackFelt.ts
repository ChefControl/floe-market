import { BLACKJACK_TABLE as TABLE } from './ecs/salonPlan';

export { BLACKJACK_TABLE as TABLE } from './ecs/salonPlan';
import { BoxGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, type Vector3, type Object3D } from 'three';
import { handValue, isRed, rankName, type Card } from './ecs/blackjack';
import { badge, slide, speaker, tween } from './casinoKit';
import { easeInOut, easeOut } from './ecs/ease';
import { allYear, Person, SUITS } from './characters';
import { apart, dice } from './kit';
import { GAMES } from './layout';
import { placed, still } from './models/places';
import { copyOf } from './models';
import { canvasTex, FONT, mesh, rr } from './render';
import { cardLand, cardSlide, deal as dealSound } from './sfx';
import { V } from './util';
import { CUT_CARD_OUT, SLIDE, SWEEP } from './ecs/blackjackShuffle';
import { simulation } from './simulation';

export const blackjackFeltState = {
    get table()
    {
        return table;
    },
    set table(value)
    {
        table = value;
    },
    get prep()
    {
        return prep;
    },
    set prep(value)
    {
        prep = value;
    },
};
const LABEL_VALUE2_TOTAL_LIMIT = 21;
export const AT                = GAMES.blackjack;
export const TOP               = 0.68;
const EDGE                     = -0.45;
const right                    = 0.98;
const PULL                     = 0.18;
const TABLE_LUCK               = 0xB1AC;
// ---------- 3D table ----------
export const CARD    = { w: 0.17, h: 0.24 };
export const cardGeo = new PlaneGeometry(CARD.w, CARD.h).rotateX(-Math.PI / 2);
const SHOE_AT        = V(0.62, TOP, -0.26);
const SHOE_YAW       = -Math.PI / 2 + 0.35;
// The tray's floor and the shoe's slope are in the models: these have to match.
export const TRAY_FLOOR = 0.03;
const SLOPE             = Math.atan2(0.15 - 0.045, 0.135 + 0.1);
const DOWNHILL          = V(0, -Math.sin(SLOPE), Math.cos(SLOPE));
const OFF_SLOPE         = V(0, Math.cos(SLOPE), Math.sin(SLOPE));
const NEXT              = V(0, 0.0975, 0.0175).addScaledVector(OFF_SLOPE, 0.004);
const DOWN              = V(0, 0.003, 0.3);
const shoeAt            = (vector: Vector3) => vector.clone().applyAxisAngle(V(0, 1, 0), SHOE_YAW).add(SHOE_AT);
export const TRAY       = V(-0.64, TOP + 0.02, -0.27);
export const CARD_T     = 0.0004;
export const PACK       = V(0, TOP, -0.02);
export const CUT_SPOT   = V(0, TOP, 0.14);
const CUT_OUT           = V(0.6, TOP + 0.003, 0.03);
const TO_PLAYER         = V(0.4, TOP + 0.012, 0.26);
// On top of the dealer's middle stack, which is in the table's model.
export const RACK = V(0, TOP + 0.091, -0.4);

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

export const backMat = new MeshLambertMaterial({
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
export const stackGeo = new BoxGeometry(CARD.w, 1, CARD.h).translate(0, 0.5, 0);
const edgeMat         = new MeshLambertMaterial({ color: 0xF4EEE2 });

export const stackMats = [edgeMat, edgeMat, new MeshLambertMaterial({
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
export type Stack = Mesh & { userData: { n: number } };

export function setCount(stack2: Stack, count: number)
{
    count = Math.max(0, Math.round(count));
    stack2.userData.n = count;
    stack2.scale.y = Math.max(1e-4, count * CARD_T);
    stack2.visible = count > 0;
}

// Where a stack goes in the shoe for its top card to be the next one out.
export const stackInShoe = (count: number) => shoeAt(NEXT.clone().addScaledVector(OFF_SLOPE, -count * CARD_T));

// From 0, flat on the table, to 1, on the shoe's slope.
export const lean = (object: Object3D, factor: number) => object.rotation.set(SLOPE * factor, SHOE_YAW * factor, 0, 'YXZ');

export const topOf = (stack2: Stack) => stack2.position.clone().setY(stack2.position.y + stack2.userData.n * CARD_T);
// A card on the table: face down until it's turned over.
export type CardMesh = Group & { userData: { card: Card; up: boolean } };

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
    const cx     = width2 / 2;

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

export function buildTable()
{
    const group = new Group();
    group.position.set(TABLE.x, AT.y, TABLE.z);
    const next    = nextCard();
    const pile    = mesh({ geo: stackGeo, material: stackMats, x: TRAY.x, y: TOP + TRAY_FLOOR, z: TRAY.z }) as Stack;
    const cutCard = mesh({ geo: new BoxGeometry(CARD.w + 0.004, 0.003, CARD.h), material: 0xF5D03A, x: 0, y: 0, z: 0, cast: true });
    const dealer  = allYear(new Person(SUITS[0], 'fancy')).standStill();
    setCount(pile, 0);
    cutCard.visible = false;
    dealer.position.set(0, 0, -0.95);
    group.add(apart(furniture, dice(TABLE_LUCK)), print(), atShoe(next), pile, cutCard, dealer);
    // close up, smaller than most: the dealer's top hat reaches the top of the view, and their bubble comes down over it
    const voice = speaker(group, 2.0, 0.22);

    return { g: group, voice, next, pile, cutCard, dealerTotal: badge(group), totals: [badge(group), badge(group)], ring: activeRing(group) };
}

// The dealer's own chips are part of the table.
function furniture()
{
    const shoe = placed(copyOf('cardShoe'), { ...SHOE_AT, turn: SHOE_YAW });
    const tray = placed(copyOf('discardTray'), { x: TRAY.x, y: TOP, z: TRAY.z });

    return still([copyOf('blackjackTable'), shoe, tray]);
}

function print()
{
    const words = new Mesh(new PlaneGeometry(2 * right, right).rotateX(-Math.PI / 2),
        new MeshLambertMaterial({ map: canvasTex(FELT_PX, FELT_PX / 2, drawFelt).tex, transparent: true, depthWrite: false }));
    words.position.set(0, TOP + 0.001, EDGE + right / 2);
    words.receiveShadow = true;

    return words;
}

// The top one in the shoe, face down on its slope.
function nextCard()
{
    const next = new Mesh(cardGeo, backMat);
    next.receiveShadow = true;
    next.rotation.x = SLOPE;
    next.position.copy(NEXT);

    return next;
}

function atShoe(card: Mesh)
{
    const shoe = new Group().add(card);
    shoe.position.copy(SHOE_AT);
    shoe.rotation.y = SHOE_YAW;

    return shoe;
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
let table: ReturnType<typeof buildTable> | null             = null;
let prep: { pack: Stack; over?: Stack; top?: Stack } | null = null;

export const felt = { dealer: [] as CardMesh[], hands: [[]] as CardMesh[][], bets: [] as Group[], insurance: null as Group | null, discards: 0 };
// ---------- controls ----------
export const elementById = (id: string) => document.getElementById(id)!;
export const panel       = elementById('blackjack');
export const msg         = elementById('bjMsg');
export const dealBtn     = elementById('deal') as HTMLButtonElement;
export const acts        = elementById('bjActs');
export const ask         = elementById('bjAsk');
export const btn         = (id: string) => elementById(id) as HTMLButtonElement;
export const dblBtn      = btn('double');
export const splitBtn    = btn('split');
export const cutEl       = elementById('bjCut');

export const label = (cards: Card[]) =>
{
    const value2 = handValue(cards);

    return value2.soft && value2.total < LABEL_VALUE2_TOTAL_LIMIT && cards.length > 1 ? `soft ${value2.total}` : String(value2.total);
};

// ---------- where things go on the felt ----------
const STEP              = 0.11;
export const handRow    = (i: number, count: number) => count > 1 ? { x: i ? 0.1 : -0.5, z: 0.2, step: 0.09 } : { x: -0.2, z: 0.2, step: STEP };
export const DEALER_ROW = { x: -0.2, z: -0.13, step: STEP };
export const cardAt     = (row: { x: number; z: number; step: number }, j: number) => V(row.x + j * row.step, TOP + 0.003 + j * 0.002, row.z);
export const betAt      = (i: number, count: number) => count > 1 ? V(i ? 0.3 : -0.32, TOP, 0.42) : V(0, TOP, 0.42);
const easeIn            = (factor: number) => factor * factor * factor;
const easeOutBack       = (factor: number, scale2 = 1.2) => 1 + (scale2 + 1) * Math.pow(factor - 1, 3) + scale2 * Math.pow(factor - 1, 2);
const PATH              = [NEXT, NEXT.clone().addScaledVector(DOWNHILL, 0.2), DOWN].map(shoeAt);

function drawOut({ object, to, yaw = 0, done }: { object: Object3D; to: Vector3; yaw?: number; done?: () => void })
{
    const time              = table!;
    const [from, lip, down] = PATH;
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
            time.next.visible = !prep || simulation.casino.blackjack.shuffle?.phase === 'load';
            tween(0.14, factor =>
            {
                time.next.position.copy(NEXT).addScaledVector(DOWNHILL, -0.05 * (1 - easeOut(factor)));
            });
        });
    }

    tween(PULL, factor =>
    {
        const entry = easeIn(factor);
        const first = 1 - entry;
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

export function fromShoe({ card, to, done, yaw = 0 }: { card: Card; to: Vector3; done?: () => void; yaw?: number })
{
    const cardMesh2 = cardMesh(card);
    table!.g.add(cardMesh2);
    drawOut({ object: cardMesh2, to, yaw, done });

    return cardMesh2;
}

export function turnOver(cardMesh2: CardMesh, dur: number, done?: () => void)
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

export const showPile = () => setCount(table!.pile, felt.discards);

export function sweep()
{
    const before = felt.discards;
    const cards  = [...felt.dealer, ...felt.hands.flat()];
    felt.discards += cards.length;
    felt.dealer = [];
    felt.hands = [[]];

    for (const [i, card] of cards.entries())
    {
        slide({ object: card, to:     TRAY.clone().setY(TOP + 0.05 + i * 0.002), dur:    SWEEP.first + i * SWEEP.each, lift:   0.06, done:   () =>
        {
            table!.g.remove(card);
            setCount(table!.pile, before + i + 1);
        } });
    }
}

export function cutCardOut()
{
    const cutCard2 = table!.cutCard;
    cutCard2.visible = true;
    drawOut({ object: cutCard2, to:     CUT_OUT, yaw:    0, done:   () =>
    {
        tween(CUT_CARD_OUT.across, factor => cutCard2.position.lerpVectors(CUT_OUT, TO_PLAYER, easeInOut(factor)), () =>
        {
            table!.voice.say('Cut card!');
        });
    } });
}
