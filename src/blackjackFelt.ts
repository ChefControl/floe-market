import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, Shape, Vector2, Vector3, type Object3D } from 'three';
import { handValue, isRed, rankName, type Card } from './blackjack';
import { badge, easeInOut, easeOut, slide, speaker, tally, tween } from './casinoKit';
import { allYear, Person, SUITS } from './characters';
import { GAMES } from './layout';
import { canvasTex, FONT, mesh, rr } from './render';
import { cardLand, cardSlide, deal as dealSound } from './sfx';
import type { Moves } from './round';
import { V } from './util';
import { addMoney, wallet } from './wallet';

export const blackjackFeltState = {
    get table()
    {
        return table;
    },
    set table(value)
    {
        table = value;
    },
    get shuffleIn()
    {
        return shuffleIn;
    },
    set shuffleIn(value)
    {
        shuffleIn = value;
    },
    get presenting()
    {
        return presenting;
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
export const TABLE             = { x: AT.x, z: AT.z - 1.75 };
export const TOP               = 0.68;
const EDGE                     = -0.45;
const right                    = 0.98;
export const SLIDE             = 0.4;
export const FLIP              = 0.3;
export const SLOW_FLIP         = 0.65;
const PULL                     = 0.18;
export const CARD_GAP          = SLIDE + FLIP + 0.05;
// ---------- 3D table ----------
export const CARD                   = { w: 0.17, h: 0.24 };
export const cardGeo                = new PlaneGeometry(CARD.w, CARD.h).rotateX(-Math.PI / 2);
const SHOE_AT                       = V(0.62, TOP, -0.26);
const SHOE_YAW                      = -Math.PI / 2 + 0.35;
const SHOE_SIDE: [number, number][] = [[-0.16, 0], [0.16, 0], [0.16, 0.028], [0.135, 0.045], [-0.1, 0.15], [-0.16, 0.15]];
const SLOPE                         = Math.atan2(0.15 - 0.045, 0.135 + 0.1);
const DOWNHILL                      = V(0, -Math.sin(SLOPE), Math.cos(SLOPE));
const OFF_SLOPE                     = V(0, Math.cos(SLOPE), Math.sin(SLOPE));
const NEXT                          = V(0, 0.0975, 0.0175).addScaledVector(OFF_SLOPE, 0.004);
const DOWN                          = V(0, 0.003, 0.3);
const shoeAt                        = (vector: Vector3) => vector.clone().applyAxisAngle(V(0, 1, 0), SHOE_YAW).add(SHOE_AT);
export const SHOE                   = shoeAt(V(0, 0.09, -0.02));
export const TRAY                   = V(-0.64, TOP + 0.02, -0.27);
export const CARD_T                 = 0.0004;
export const PACK                   = V(0, TOP, -0.02);
export const CUT_SPOT               = V(0, TOP, 0.14);
export const IN_SHOE                = shoeAt(V(0, 0.01, -0.03));
const CUT_OUT                       = V(0.6, TOP + 0.003, 0.03);
const TO_PLAYER                     = V(0.4, TOP + 0.012, 0.26);
export const RACK                   = V(0, TOP, -0.36);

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
export const luck = () => Math.random();
// Seconds until the dealer starts shuffling, once it's due and the player's at the table with cash to play.
let shuffleIn                                                                     = 0;
let presenting                                                                    = false;
let prep: { phase: 'shuffle' | 'cut' | 'load'; pack: Stack; over?: Stack } | null = null;
let owed                                                                          = 0;

// Applies the money a round moves to the wallet. What it owes is in flight, so a save mid-hand keeps it.
export function apply(moves2: Moves)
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
            time.next.visible = !prep || prep.phase === 'load';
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
    const ms = [...felt.dealer, ...felt.hands.flat()];
    ms.forEach((cardMesh2, i) => slide({ object: cardMesh2, to: TRAY.clone().setY(TOP + 0.05 + i * 0.002), dur: 0.35 + i * 0.03, lift: 0.06, done: () => table!.g.remove(cardMesh2) }));
    felt.discards += ms.length;
    tween(0.35 + ms.length * 0.03, () =>
    {}, showPile);
    felt.dealer = [];
    felt.hands = [[]];

    return ms.length ? 0.35 + ms.length * 0.03 : 0;
}

const ACROSS = 1.1;
const SHOWN  = 1.2;

export function cutCardOut()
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
