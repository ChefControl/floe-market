import { Group, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { atTable } from './casinoKit';
import { byTheStall } from './casinoRestroom';
import { cloud, onCloud, postShame, publicName, topShame, type Shame } from './cloud';
import { decal, drawPad } from './decals';
import { inSalon, SALON, SHIP, UPPER } from './layout';
import { player } from './player';
import { canvasTex, FONT, G, mesh } from './render';
import { panel as kitPanel } from './uiKit';
import { d2xz, money } from './util';
import { betOn, onWorse, worstBet } from './worstBet';

export const TOP = 10;

export const SHAME_WALL = { x: SALON.x0 + 0.74, z: 2.5, w: 1.3, h: 0.84, y: 1.66 };
const CARD              = { w: 390, h: 252 };

export const SHAME_PAD = { x: SALON.x0 + 2.6, z: 2.34 };
const REACH            = 0.6;
// Seconds between fetches of the wall while the player's in the salon.
const FETCH_EVERY = 60;
const GOLD        = 0xE3B23C;
const WOOD        = 0x4A2416;

export type Entry = Omit<Shame, 'uid'> & { mine: boolean };

let top: Shame[] | null = null;
// A made-up wall, put up instead of the cloud's (the demo build's &shame, fuguDemo.ts; and the tests).
let standIn: Shame[] | null = null;

export function fakeWall(shame: Shame[] | null)
{
    standIn = shame;
    top = shame;
    updBoard();
}

export function entries(): Entry[]
{
    const uid  = cloud.user?.uid;
    const mine = worstBet();

    const collectMap = (): Entry[] =>
    {
        const result = [];

        for (const { uid: who, ...scale2 } of (top ?? []).filter(shame => shame.uid !== uid || !mine || shame.lost >= mine.lost))
        {
            result.push(({ ...scale2, mine: who === uid }));
        }

        return result;
    };

    const list: Entry[] = collectMap();

    if (mine && !list.some(entry => entry.mine))
    {
        list.push({ ...mine, name: cloud.user ? publicName(cloud.user.name) : 'You', mine: true });
    }

    return list.sort((entry, second) => second.lost - entry.lost).slice(0, TOP);
}

function line({ context, text, y, size, colour, weight = 800, pad = 40 }: { context: CanvasRenderingContext2D; text: string; y: number; size: number; colour: string; weight?: number; pad?: number })
{
    context.font = `${weight} ${size}px ${FONT}`;
    const factor = Math.min(1, (CARD.w - pad * 2) / Math.max(1, context.measureText(text).width));
    context.save();
    context.translate(CARD.w / 2, y);
    context.scale(factor, factor);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = colour;
    context.fillText(text, 0, 0);
    context.restore();
}

function drawBoard(context: CanvasRenderingContext2D, width2: number, height: number)
{
    const worst = entries()[0];
    const INK   = '#2A0F16';
    const RED   = '#8E1F2F';
    context.fillStyle = '#F4EFE6';
    context.fillRect(0, 0, width2, height);
    context.strokeStyle = '#E3B23C';
    context.lineWidth = 6;
    context.strokeRect(12, 12, width2 - 24, height - 24);
    line({ context, text: 'WALL OF SHAME', y: 50, size: 46, colour: RED, weight: 800, pad: 30 });
    line({ context, text: worst ? money(worst.lost) : '$0', y: 128, size: 96, colour: INK });
    line({ context, text: worst ? worst.name : 'Nobody yet', y: 202, size: 44, colour: INK, weight: 700 });
}

let board: { card: ReturnType<typeof canvasTex>; says: string } | null = null;

export function buildShame(group: Group)
{
    const { x, z, w, h, y } = SHAME_WALL;
    const top               = y + h / 2;
    const card              = canvasTex(CARD.w, CARD.h, drawBoard);
    // a dark wooden board in a gold frame, the card on its window side, hung on two short rods from a gold bracket
    const back = mesh({ geo: G.box, material: WOOD, x, y: UPPER + y, z, cast: true });
    back.scale.set(w + 0.12, h + 0.12, 0.05);
    const frame = mesh({ geo: G.box, material: GOLD, x, y: UPPER + y, z: z + 0.02 });
    frame.scale.set(w + 0.04, h + 0.04, 0.03);
    const face = new Mesh(new PlaneGeometry(w, h), new MeshLambertMaterial({ map: card.tex }));
    face.position.set(x, UPPER + y, z + 0.037);
    const arm = mesh({ geo: G.box, material: GOLD, x: (SALON.x0 + x + w / 2 + 0.1) / 2, y: UPPER + top + 0.2, z });
    arm.scale.set(x + w / 2 + 0.1 - SALON.x0, 0.04, 0.04);
    group.add(back, frame, face, arm);

    addCyl();

    const pad = decal(1.15, (context, cw, ch) => drawPad({ context, width: cw, height: ch, icon: '💔' }));
    pad.mesh.position.set(SHAME_PAD.x, UPPER + 0.01, SHAME_PAD.z);
    group.add(pad.mesh);
    board = { card, says: '' };

    onWorse(() =>
    {
        updBoard();
        void postShame().catch(() =>
        {
            // it goes up at the next sync
        });
    });
    onCloud(updBoard);

    function addCyl()
    {
        for (const dx of [-0.5, 0.5])
        {
            const rod = mesh({ geo: G.cyl, material: GOLD, x: x + dx, y: UPPER + top + 0.11, z });
            rod.scale.set(0.012, 0.18, 0.012);
            group.add(rod);
        }
    }
}

function updBoard()
{
    if (!board)
    {
        return;
    }

    const worst = entries()[0];
    const says  = worst ? `${worst.name}|${worst.lost}|${worst.game}|${worst.on ?? ''}` : '';

    if (says === board.says)
    {
        return;
    }

    board.says = says;
    drawBoard(board.card.ctx, CARD.w, CARD.h);
    board.card.tex.needsUpdate = true;
}

let asked = 0;

async function fetchWall()
{
    const count = ++asked;

    try
    {
        const got = standIn ?? await topShame(TOP);

        if (count === asked)
        {
            top = got;
        }
    }
    catch
    {
        if (count === asked)
        {
            top = null;
        }
    }

    updBoard();

    return top !== null;
}

// ---------- the card and the dialog ----------
const elementById = (id: string) => document.getElementById(id)!;
const cardEl      = elementById('shameCard');
const cardMsg     = elementById('shameCardMsg');
const openBtn     = elementById('shameOpen') as HTMLButtonElement;
const dialog      = elementById('shame');
const list        = elementById('shameList');
const me          = elementById('shameMe');
const join        = elementById('shameJoin') as HTMLButtonElement;
const card        = kitPanel(cardEl, { place: 'card', skin: 'casino' });
kitPanel(dialog, { place: 'dialog', skin: 'casino', close: closeWall });

const day = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function row(entry: Entry, rank: number)
{
    const li = document.createElement('li');
    li.classList.toggle('me', entry.mine);

    const span = (cls: string, text: string) =>
    {
        const hTMLSpanElement = document.createElement('span');
        hTMLSpanElement.className = cls;
        hTMLSpanElement.textContent = text;

        return hTMLSpanElement;
    };

    li.append(
        span('rank', String(rank)), span('name', entry.mine && cloud.user ? `${entry.name} (you)` : entry.name), span('lost', money(entry.lost)),
        span('what', `${betOn(entry)}${entry.broke ? ' · all in' : ''} · ${day(entry.at)}`),
    );

    return li;
}

let showing = 0;

async function fill()
{
    const count = ++showing;
    list.replaceChildren();
    list.setAttribute('aria-busy', 'true');
    me.textContent = 'Loading…';
    join.hidden = true;

    // so a signed-in player's latest is up before the wall's read
    if (cloud.user)
    {
        await postShame().catch(() =>
        {});
    }

    const ok = await fetchWall();

    if (count !== showing)
    {
        return;
    }

    const all  = entries();
    const mine = worstBet();
    list.replaceChildren(...all.map((entry, i) => row(entry, i + 1)));
    list.removeAttribute('aria-busy');

    const chooseTextContent = (): string | null =>
    {
        if (!ok)
        {
            return "Can't reach the wall right now.";
        }

        if (!all.length)
        {
            return 'Nobody on the wall yet.';
        }

        if (mine && !all.some(entry => entry.mine))
        {
            return `Your worst: ${money(mine.lost)} ${betOn(mine)}`;
        }

        if (!mine)
        {
            return 'Nothing lost yet. Give it time.';
        }

        return '';
    };

    me.textContent = chooseTextContent();
    // (a made-up wall is the demo's, which never goes online)
    join.hidden = !!cloud.user || !ok || !!standIn;
}

export function openWall()
{
    dialog.hidden = false;
    (elementById('shameClose') as HTMLButtonElement).focus();
    void fill();
}

function closeWall()
{
    if (dialog.hidden)
    {
        return;
    }

    dialog.hidden = true;

    if (!cardEl.hidden)
    {
        openBtn.focus();
    }
}

openBtn.addEventListener('click', openWall);
elementById('shameClose').addEventListener('click', closeWall);
dialog.addEventListener('click', event =>
{
    if (event.target === dialog)
    {
        closeWall();
    }
});
join.addEventListener('click', () =>
{
    closeWall();
    elementById('cloud').click();
});

export function atTheWall()
{
    const point = player.g.position;

    return !!board && inSalon(point) && d2xz(point, { x: SHIP.x + SHAME_PAD.x, z: SHIP.z + SHAME_PAD.z }) < REACH * REACH;
}

function refresh()
{
    const mine = worstBet();
    const say  = mine ? `Your worst: ${money(mine.lost)}` : 'The worst bets ever made here';

    if (cardMsg.textContent !== say)
    {
        cardMsg.textContent = say;
    }
}

// Runs the wall: its card on the pad, and fetching it now and then while the player's in the salon.
let fetchT = 0;

export function updShame(dt: number)
{
    if (!board)
    {
        return;
    }

    const point = player.g.position;

    if (inSalon(point))
    {
        if ((fetchT -= dt) <= 0)
        {
            fetchT = FETCH_EVERY;
            void fetchWall();
        }
    }
    else
    {
        fetchT = 0;
    }

    const near = card.near(atTheWall() && !atTable() && !byTheStall());

    if (near !== !cardEl.hidden)
    {
        cardEl.hidden = !near;
    }

    if (near)
    {
        refresh();
    }
}
