import { SHOPS, type Square, shop, modOffered } from './shopState';

export { SHOPS, atSquare, modOffered } from './shopState';

import { touchBuy } from './buy';
import { type MenuRoom } from './cellarPlan';
import { currentFight, MACH, NAME, practiceDue } from './fight';
import { repriceFish } from './counters';
import { decal, drawMenu } from './decals';
import { boost, MOD, modCost, MODS, mods, type ModId } from './economy';
import { buyHeld } from './input';
import { CELLAR_Y, level, SHED_YARD, shedYard, stage, type StageN } from './layout';
import { player } from './player';
import { demand } from './rating';
import { repriceSushi, sushiBoost } from './restaurant';
import { requestSave } from './deviceSave';
import { levelUp } from './sfx';
import { SHED_AT } from './shed';
import { spotOn } from './spotlight';
import { staging } from './stageView';
import { GATES, gateOf, gateOpen, LANES, levelGate, nextGate, type Place, PLACES } from './shopTree';
import { buyFromMenu, isDone, menuSeen, offered, type Tile, tiles } from './unlocks';
import { MAX_MACHINES } from './cellarPlan';
import { toast } from './ui';
import { chips, FY, price } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

const PADS_SQUARE_STAGE_VALUE            = 3;
const ACTIVE_SQUARE_STAGE_VALUE          = 3;
const MOD_OPEN_MOD_STAGE_VALUE           = 3;
const TREE_TILES_TILE2_STAGE_VALUE       = 3;
const WHAT_STAGE_N_VALUE                 = 3;
const MOD_ROW_STAGE_N_VALUE              = 3;
const MODIFIERS_STAGE_N_VALUE            = 3;
const RENDER_OVERVIEW_FACTOR_THRESHOLD   = 1.0005;
const RENDER_OVERVIEW_FACTOR_THRESHOLD_2 = 0.9995;

const MENU_ROOMS: MenuRoom[] = ['prep', 'grow', 'hearth', 'venue'];

const HALF = 0.95;

const SQUARES: Square[] = [
    { ...SHOPS[0], stage: 1, title: 'Market upgrades', shed: false },
    { ...SHOPS[1], stage: 2, title: 'Restaurant upgrades', shed: false },
    { ...SHED_AT, stage: 2, title: 'Fertilizer shed', shed: true },
    { ...SHOPS[2], stage: 3, title: 'Cookware shop', shed: false, bench: true, label: 'Shop' },
];
const pads = SQUARES.map(square =>
{
    const decal2 = decal(HALF * 2, (context, width2, height2) => square.shed ? drawMenu({ context, width: width2, height: height2, icon: '🌿', label: 'Fertilizer' }) : drawMenu({ context, width: width2, height: height2, icon: square.bench ? '🍳' : '📈', label: square.label ?? 'Upgrade' }));

    const chooseSet = () =>
    {
        if (square.shed)
        {
            return SHED_YARD.y;
        }

        if (square.stage === PADS_SQUARE_STAGE_VALUE)
        {
            return CELLAR_Y;
        }

        return FY;
    };

    decal2.mesh.position.set(square.x, (chooseSet()) + 0.01, square.z);

    return decal2;
});

const active = (square: Square) =>
    square.stage === stage.n && !(stage.n >= 2 && staging()) && (!square.shed || shedYard.open) && (square.stage === ACTIVE_SQUARE_STAGE_VALUE) === level.down;

export const modOpen = (id: ModId) => MOD[id].stage !== MOD_OPEN_MOD_STAGE_VALUE || gateOpen(levelGate(mods[id] + 1));

const sold = (square: Square) => MODS.filter(mod2 => mod2.stage === square.stage && !!mod2.shed === square.shed && modOffered(mod2.id));

const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('shop');
const  title      = elementById('shopTitle');
const  rows       = elementById('shopRows');
const  tabsEl     = elementById('shopTabs');
const pct         = (factor: number) => (factor >= 1 ? '+' : '−') + Math.round(Math.abs(factor - 1) * 100) + '%';
const EFFECT      = { price: 'Prices', customers: 'Customers', speed: 'Speed', growth: 'Rice growth' } as const;
const RING_EFFECT = { price: 'Bowl price', customers: 'Fans', speed: 'Crew', growth: 'Growth' } as const;

function levelName(id: ModId, count: number)
{
    const names = MOD[id].levels;

    return names ? names[Math.min(count, names.length) - 1] : `level ${count}`;
}

export function buyMod(id: ModId)
{
    const cost = modCost(id);

    if (cost === null || wallet.money < cost || !modOffered(id) || !modOpen(id))
    {
        return false;
    }

    wallet.money -= cost;
    mods[id]++;
    repriceFish();
    repriceSushi();
    toast(`${MOD[id].name}: ${levelName(id, mods[id])}`, 'shop');
    levelUp();
    shown = '';
    requestSave();

    return true;
}

type NodeState = 'done' | 'open' | 'needs' | 'boss';

function gateWhy(group: number)
{
    const { face } = GATES[group];

    return { tag: `🔒 ${face}`, lock: group === 1 ? '🔒 Practice fight' : `🔒 Beat ${face}` };
}

interface Item {
    key: string; icon: string; name: string; desc: string; tag: string; sale: boolean; done?: boolean; cost: number | null; buy: () => boolean;
    // Behind a fight not won: what the Buy button says instead.
    lock?: string;
    state: NodeState;

    label: string;

    level?: number;

    pips?: [number, number];

    tile?: Tile; place?: Place; gate?: number;
}

function modItem(mod2: (typeof MODS)[number]): Item
{
    const cost  = modCost(mod2.id);
    const  now  = boost(mod2.id);
    const  lv   = mods[mod2.id];
    const then  = mod2.add ? now + mod2.per - 1 : now * mod2.per;
    const  what = mod2.kind === 'speed' ? 'Crew' : RING_EFFECT[mod2.kind];
    // (its next level behind a boss not beaten yet: locked, saying who)
    const shut  = cost !== null && !modOpen(mod2.id);
    const  gate = levelGate(lv + 1);
    const next  = `${mod2.levels ? levelName(mod2.id, lv + 1) + ': ' : ''}${what} ${pct(now)} → ${pct(then)}`;

    const chooseState = (): NodeState =>
    {
        if (cost === null)
        {
            return 'done';
        }

        if (shut)
        {
            return 'boss';
        }

        return 'open';
    };

    const chooseTag = (): string =>
    {
        if (cost === null)
        {
            return 'Max';
        }

        if (shut)
        {
            return gateWhy(gate).tag;
        }

        return chips({ dollars: cost, up: true });
    };

    return {
        key:   'mod:' + mod2.id, icon:  mod2.icon, name:  cost === null ? `${mod2.name} · ${levelName(mod2.id, lv)}` : `${mod2.name} ${lv + 1}`, label: what, level: lv,
        desc:  cost === null ? `${what} ${pct(now)} · fully upgraded` : next,
        tag:   chooseTag(), lock:  shut ? gateWhy(gate).lock : undefined,
        sale:  cost !== null && !shut, done:  cost === null, cost, buy:   () => buyMod(mod2.id),
        state: chooseState(),
    };
}

function tileItem(tile2: Tile): Item
{
    const place  = PLACES[tile2.id] ?? {};
    const  gate  = gateOf(tile2);
    const  count = tile2.line ? currentFight().lines[tile2.line].n : 0;
    const  label = place.label ?? tile2.name;

    const chooseState2 = (): NodeState =>
    {
        if (tile2.done)
        {
            return 'done';
        }

        if (!gateOpen(gate))
        {
            return 'boss';
        }

        if (tile2.needs && !isDone(tile2.needs))
        {
            return 'needs';
        }

        if (offered(tile2))
        {
            return 'open';
        }

        return 'boss';
    };

    const state: NodeState = chooseState2();
    const need             = tile2.needs ? tiles.find(x => x.id === tile2.needs) : undefined;
    const  needName        = need ? PLACES[need.id]?.label ?? need.name : '';
    const lower            = (text2: string) => text2.charAt(0).toLowerCase() + text2.slice(1);

    const chooseTag2 = (): string =>
    {
        if (state === 'done')
        {
            if (tile2.line)
            {
                return 'Max';
            }

            return '✓';
        }

        if (state === 'boss')
        {
            return gateWhy(gate).tag;
        }

        return chips({ dollars: tile2.cost, up: true });
    };

    const chooseDesc = (): string =>
    {
        if (state === 'done')
        {
            if (tile2.line)
            {
                return `The ${NAME[tile2.line]} line is full`;
            }

            return tile2.desc;
        }

        if (state === 'needs')
        {
            return `Buy the ${lower(needName)} first`;
        }

        if (state === 'open' && tile2.gold)
        {
            return "At Mr. Fugu's office";
        }

        return tile2.desc;
    };

    return {
        key:  'tile:' + tile2.id, icon: tile2.icon, name: tile2.line ? `${label} ${count}/${MAX_MACHINES}` : label, label, tile: tile2, place, gate, state,
        desc: chooseDesc(),
        tag:  chooseTag2(),
        lock: state === 'boss' ? gateWhy(gate).lock : undefined,
        sale: state === 'open' && !tile2.gold, done: state === 'done', cost: tile2.cost,
        buy:  () =>
        {
            if (tile2.gold)
            {
                return false;
            }

            const ok = buyFromMenu(tile2);

            if (ok)
            {
                requestSave();
            }

            return ok;
        },
        pips: tile2.line ? [count, MAX_MACHINES] : undefined,
    };
}

const treeTiles = () => tiles.filter(tile2 => tile2.stage === TREE_TILES_TILE2_STAGE_VALUE && PLACES[tile2.id]);

function benchItems(square: Square): { levels: Item[]; nodes: Item[]; items: Item[] }
{
    const levels = sold(square).map(modItem);
    const  nodes = treeTiles().map(tileItem);

    return { levels, nodes, items: [...levels, ...nodes] };
}

const boardMode = () => !touchBuy();

const BOARD = { lane: 64, col: 156, w: 148, h: 54, head: 50, gap: 6 };

const LADDER = { h: 80, bar: 30, gap: 8 };

let hovered = '';

let picked    = '';
const canBuy  = (it: Item) => it.sale && it.cost !== null && wallet.money >= it.cost;
const purseEl = elementById('shopPurse');
const  keysEl = elementById('shopKeys');
const  pickEl = elementById('shopPick');

const gateLook = (group: number) =>
{
    const chooseGateLook = () =>
    {
        if (gateOpen(group))
        {
            return 'won';
        }

        if (group === nextGate())
        {
            return 'next';
        }

        return 'later';
    };

    return (chooseGateLook());
};

const div = (cls: string, css: Partial<CSSStyleDeclaration> = {}) =>
{
    const element = document.createElement('div');
    element.className = cls;
    Object.assign(element.style, css);

    return element;
};

function nodeEl({ it, board }: { it: Item; board: boolean })
{
    const button = document.createElement(board ? 'div' : 'button');

    if (!board)
    {
        (button as HTMLButtonElement).type = 'button';
        button.setAttribute('aria-pressed', String(it.key === picked));
    }

    button.className = `node ${it.state}${it.state === 'boss' || it.state === 'needs' ? ' locked' : ''}${it.tile?.gold ? ' gold' : ''}${it.level !== undefined ? ' lv' : ''}`;
    button.dataset.key = it.key;

    applyApplyName();

function applyApplyName()
{
if (it.tile)
    {
        button.dataset.tile = it.tile.id;
    }
    else
    {
        button.dataset.mod = it.key.slice(4);
    }

    applyName();

function applyName()
{
button.innerHTML = `<span class="ic" aria-hidden="true"></span><span class="txt"><b></b></span><span class="foot">${board ? '<button type="button" class="cost"></button>' : '<span class="cost"></span>'}</span>`;
    button.children[0].textContent = it.icon;
    const name = button.children[1].children[0] as HTMLElement;
    name.textContent = it.label;

    if (it.level !== undefined)
    {
        const element = document.createElement('small');
        element.textContent = `Level ${it.level}`;
        button.children[1].append(element);
    }

    if (it.pips)
    {
        const [count, max] = it.pips;
        const  dots        = document.createElement('span');
        dots.className = 'pips';
        dots.setAttribute('role', 'img');
        dots.setAttribute('aria-label', `${count} of ${max}`);

        for (let i = 0; i < max; i++)
        {
            const element2 = document.createElement('i');

            if (i < count)
            {
                element2.className = 'on';
            }

            dots.append(element2);
        }

        button.children[2].append(dots);
    }
}

    if (it.state === 'done' && !it.pips && it.level === undefined)
    {
        const tick = document.createElement('span');
        tick.className = 'tick';
        tick.textContent = '✓';
        tick.setAttribute('aria-hidden', 'true');
        button.append(tick);
    }
}

    const element3 = button.querySelector('.cost')!;
    element3.textContent = it.tag;

    if (board)
    {
        const second = element3 as HTMLButtonElement;
        second.dataset.key = it.key;
        second.disabled = !canBuy(it);
        second.setAttribute('aria-label', it.sale ? `Buy ${it.name}, ${it.tag}` : `${it.name}: ${it.tag}`);
    }
    else
    {
        button.setAttribute('aria-label', `${it.name}: ${it.tag}`);
    }

    button.classList.toggle('can', canBuy(it));

    return button;
}

function edgeEl(it: Item, css: Partial<CSSStyleDeclaration>)
{
    const chooseDiv = () =>
    {
        if (it.state === 'done')
        {
            return 'gold';
        }

        if (it.state === 'open')
        {
            return 'lit';
        }

        return 'dim';
    };

    return div(`edge ${chooseDiv()}`, css);
}

function levelStrip(levels: Item[], board: boolean)
{
    const element = div('levels');
    element.append(...levels.map(it => nodeEl({ it, board })));

    return element;
}

function boardEl(nodes: Item[])
{
    const end     = BOARD;
    const  rowsOf = LANES.map(left2 =>
    {
        const collectMap = () =>
        {
            const result = [];

            for (const i of nodes.filter(i => i.place?.lane === left2.id))
            {
                result.push(i.place?.sub ?? 0);
            }

            return result;
        };

        return 1 + Math.max(0, ...collectMap());
    });
    const top: number[] = [];
    let y               = 6;
    rowsOf.forEach((count, i) =>
    {
        top[i] = y;
        y += count * (end.h + end.gap) + 6;
    });
    const winner   = end.lane + GATES.length * end.col;
    const  height2 = y;
    const head     = div('treeHead', { width: winner + 'px', height: end.head + 'px' });
    const  body    = div('treeBody', { width: winner + 'px', height: height2 + 'px' });
    GATES.forEach((gate2, i) =>
    {
        const look     = i === 0 ? 'start' : gateLook(i);
        const  x       = end.lane + i * end.col;
        const  element = div(`gate ${look}`, { left: x + 4 + 'px', width: end.col - 8 + 'px', height: end.head - 6 + 'px' });
        element.dataset.gate = String(i);
        element.innerHTML = '<span class="face" aria-hidden="true"></span><span class="nm"></span>';
        element.children[0].textContent = gate2.face;

        const chooseTextContent = (): string | null =>
        {
            if (look === 'next')
            {
                return `Next: ${gate2.name}`;
            }

            if (look === 'later')
            {
                return `🔒 ${gate2.name}`;
            }

            return gate2.name;
        };

        element.children[1].textContent = chooseTextContent();

        if (look === 'won')
        {
            const hTMLSpanElement = document.createElement('span');
            hTMLSpanElement.className = 'hanko';
            hTMLSpanElement.textContent = '勝';
            hTMLSpanElement.setAttribute('aria-label', 'beaten');
            element.children[0].append(hTMLSpanElement);
        }

        head.append(element);

        if (look === 'next' || look === 'later')
        {
            body.append(div('shade', { left: x + 3 + 'px', width: end.col - 6 + 'px', top: '2px', height: height2 - 4 + 'px' }));
        }

        if (i > 0)
        {
            body.append(div(`gateLine${look === 'next' ? ' next' : ''}`, { left: x + 'px', top: '0', height: height2 + 'px' }));
        }
    });
    LANES.forEach((left2, i) =>
    {
        const element = div('laneName', { left: '0', width: end.lane - 6 + 'px', top: top[i] + (rowsOf[i] * (end.h + end.gap) - end.gap) / 2 - 18 + 'px' });
        element.innerHTML = '<span class="ic" aria-hidden="true"></span><span></span>';
        element.children[0].textContent = left2.icon;
        element.children[1].textContent = left2.name;
        body.append(element);
    });
    const at = new Map<string, { x: number; y: number }>();

    applyFrom();

function applyFrom()
{
for (const it of nodes)
    {
        const li = it.place?.lane ? LANES.findIndex(left2 => left2.id === it.place!.lane) : 2;
        const x  = end.lane + it.gate! * end.col + (end.col - end.w) / 2;
        const yy = it.place?.lane ? top[li] + (it.place.sub ?? 0) * (end.h + end.gap) : top[li] + (rowsOf[li] * (end.h + end.gap) - end.gap - end.h) / 2;
        at.set(it.tile!.id, { x, y: yy });
    }

    for (const it of nodes)
    {
        const from = it.place?.from && at.get(it.place.from);
        const  to  = at.get(it.tile!.id)!;

        if (!from)
        {
            continue;
        }

        body.append(from.x === to.x
            ? edgeEl(it, { left: from.x + end.w / 2 - 1.5 + 'px', top: from.y + end.h + 'px', width: '3px', height: to.y - from.y - end.h + 'px' })
            : edgeEl(it, { left: from.x + end.w + 'px', top: to.y + end.h / 2 - 1.5 + 'px', width: to.x - from.x - end.w + 'px', height: '3px' }));
    }

    for (const it of nodes)
    {
        const point   = at.get(it.tile!.id)!;
        const  button = nodeEl({ it, board: true });
        Object.assign(button.style, { left: point.x + 'px', top: point.y + 'px', width: end.w + 'px', height: end.h + 'px' });
        body.append(button);
    }
}

    tree0 = { w: winner, h: end.head + height2 };

    return { els:  [head, body], jump: () =>
    {} };
}

function ladderEl(nodes: Item[])
{
    const loser = LADDER;
    const  head = div('treeHead');
    LANES.forEach((left2, i) =>
    {
        const element = div('laneName', { left: i * 20 + '%', width: '20%' });
        element.innerHTML = '<span class="ic" aria-hidden="true"></span><span></span>';
        element.children[0].textContent = left2.icon;
        element.children[1].textContent = left2.name;
        head.append(element);
    });
    const body            = div('treeBody');
    const  band: number[] = [];
    const  at             = new Map<string, { col: number; y: number }>();
    let y                 = 6;
    GATES.forEach((gate2, i) =>
    {
        if (i > 0)
        {
            const look = gateLook(i);
            const  bar = div(`bar ${look}`, { top: y + 'px', height: loser.bar - 6 + 'px' });
            bar.dataset.gate = String(i);

            const chooseTextContent2 = (): string | null =>
            {
                if (look === 'won')
                {
                    return `${gate2.face} ${gate2.name}`;
                }

                if (look === 'next')
                {
                    if (i === 1)
                    {
                        return `🔒 Win the practice fight ${gate2.face}`;
                    }

                    return `🔒 Beat ${gate2.name} ${gate2.face}`;
                }

                return `🔒 ${gate2.name} ${gate2.face}`;
            };

            bar.textContent = chooseTextContent2();

            if (look === 'won')
            {
                const hTMLSpanElement = document.createElement('span');
                hTMLSpanElement.className = 'hanko';
                hTMLSpanElement.textContent = '勝';
                hTMLSpanElement.setAttribute('aria-label', 'beaten');
                bar.append(hTMLSpanElement);
            }

            body.append(bar);
            y += loser.bar;
        }

        band[i] = y;
        const here = nodes.filter(item => item.gate === i);

        for (const it of here)
        {
            at.set(it.tile!.id, { col: it.place?.lane ? LANES.findIndex(left2 => left2.id === it.place!.lane) : -1, y: y + (it.place?.sub ?? 0) * (loser.h + loser.gap) });
        }

        y += (here.length ? 1 + Math.max(0, ...here.map(item => item.place?.sub ?? 0)) : 0) * (loser.h + loser.gap) + 4;
    });
    body.style.height = y + 'px';

    for (const it of nodes)
    {
        const from = it.place?.from && at.get(it.place.from);
        const  to  = at.get(it.tile!.id)!;

        if (from)
        {
            body.append(edgeEl(it, { left: `calc(${to.col * 20 + 10}% - 1.5px)`, top: from.y + loser.h + 'px', width: '3px', height: to.y - from.y - loser.h + 'px' }));
        }
    }

    for (const it of nodes)
    {
        const point   = at.get(it.tile!.id)!;
        const  button = nodeEl({ it, board: false });
        Object.assign(button.style, point.col < 0 ? { left: 'calc(30% + 3px)', width: 'calc(40% - 6px)' } : { left: `calc(${point.col * 20}% + 3px)`, width: 'calc(20% - 6px)' }, { top: point.y + 'px', height: loser.h + 'px' });
        body.append(button);
    }

    // (it opens at the newest band, with the bar above it in view)
    return { els:  [head, body], jump: (tree: HTMLElement) =>
    {
        tree.scrollTop = Math.max(0, band[Math.max(0, nextGate() - 1)] - loser.bar - 34);
    } };
}

let tree0 = { w: 0, h: 0 };

function fitBoard()
{
    const tree = rows.querySelector<HTMLElement>('.tree');

    if (!tree || !panel.classList.contains('board') || panel.hidden || !panel.offsetHeight)
    {
        return;
    }

    const top   = parseFloat(getComputedStyle(panel).top) || 76;
    const  room = viewSize.h - top - 16;
    tree.style.display = 'none';
    const rest    = panel.getBoundingClientRect().height + 8;
    const  across = panel.clientWidth - 20;
    tree.style.display = '';
    const factor = Math.min(1, (room - rest - 4) / tree0.h, across / tree0.w);
    tree.style.width = tree0.w + 'px';
    tree.style.zoom = String(Math.max(0.4, factor));
}

addEventListener('resize', fitBoard);

let jump = true;

function renderBench(square: Square)
{
    const board = boardMode();
    panel.classList.toggle('board', board);
    panel.classList.toggle('ladder', !board);
    title.textContent = square.title;
    tabsEl.hidden = true;
    rows.classList.remove('cards');
    const { levels, nodes, items } = benchItems(square);

    applyTree();

function applyTree()
{
if (!board && !items.some(it => it.key === picked))
    {
        picked = (items.find(canBuy) ?? items.find(x => x.state === 'open') ?? items[0])?.key ?? '';
    }

    const old    = rows.querySelector<HTMLElement>('.tree');
    const  keep  = old && !jump ? [old.scrollTop, old.scrollLeft] : null;
    const tree   = div('tree');
    const  drawn = board ? boardEl(nodes) : ladderEl(nodes);
    tree.append(...drawn.els);
    rows.replaceChildren(levelStrip(levels, board), tree);

    if (board)
    {
        fitBoard();
    }
    else if (keep)
    {
        tree.scrollTop = keep[0];
        tree.scrollLeft = keep[1];
    }
    else
    {
        drawn.jump(tree);
    }
}

    applyBuy2();

function applyBuy2()
{
jump = false;
    pickEl.hidden = false;
    pickEl.replaceChildren();
    const txt = document.createElement('div');
    txt.className = 'what';
    txt.innerHTML = '<b></b><span></span>';
    const buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'buy';
    pickEl.append(txt, buy);
    shownPick = '';
    syncBench(square);
}
}

function pickedItem(items: Item[])
{
    const want = boardMode() ? hovered : picked;

    return items.find(x => x.key === want) ?? (boardMode() ? items.find(canBuy) ?? items.find(x => x.state === 'open') : undefined);
}

// What the line under the tree shows, to rewrite it only when it changes.
let shownPick = '';

function syncBench(square: Square)
{
    const { items } = benchItems(square);
    const  byKey    = new Map(items.map(it => [it.key, it]));

    for (const element of rows.querySelectorAll<HTMLElement>('.node[data-key]'))
    {
        const it   = byKey.get(element.dataset.key!);
        const  can = !!it && canBuy(it);

        if (element.classList.contains('can') !== can)
        {
            element.classList.toggle('can', can);
        }

        const button = element.querySelector<HTMLButtonElement>('button.cost');

        if (button && button.disabled === can)
        {
            button.disabled = !can;
        }
    }

    const purse = chips({ dollars: wallet.money });

    if (purseEl.textContent !== purse)
    {
        purseEl.textContent = purse;
    }

    const it   = pickedItem(items);
    const  buy = pickEl.querySelector<HTMLButtonElement>('.buy');
    const key  = it ? `${it.key}|${it.name}|${it.desc}|${it.tag}|${it.lock}|${it.state}` : '';

    applyBuy();

function applyBuy()
{
if (key !== shownPick && buy)
    {
        shownPick = key;
        const what = pickEl.querySelector('.what')!;
        what.children[0].textContent = it?.name ?? '';
        what.children[1].textContent = it?.desc ?? '';

        const chooseTextContent3 = (): string | null =>
        {
            if (!it)
            {
                return '';
            }

            if (it.state === 'done')
            {
                if (it.pips || it.level !== undefined)
                {
                    return 'Max';
                }

                return 'Done ✓';
            }

            if (it.tile?.gold && it.state === 'open')
            {
                return 'At his office';
            }

            if (it.sale)
            {
                return `Buy · ${it.tag}`;
            }

            if (it.state === 'needs')
            {
                return '🔒';
            }

            return it.lock ?? it.tag;
        };

        buy.textContent = chooseTextContent3();
        buy.hidden = !it;
    }

    if (buy)
    {
        const off = !it || !canBuy(it);

        if (buy.disabled !== off)
        {
            buy.disabled = off;
        }
    }
}
}

rows.addEventListener('click', event =>
{
    if (!shop.current?.bench)
    {
        return;
    }

    const element = event.target as HTMLElement;
    const  node   = element.closest<HTMLElement>('.node[data-key]');

    if (!node)
    {
        return;
    }

    if (boardMode())
    {
        const it = benchItems(shop.current).items.find(x => x.key === node.dataset.key);

        if (it && canBuy(it) && it.buy())
        {
            built = '';
            syncRows(shop.current);
        }

        return;
    }

    picked = node.dataset.key!;
    built = '';
    syncRows(shop.current);
});
rows.addEventListener('pointerover', event =>
{
    hovered = (event.target as HTMLElement).closest<HTMLElement>('.node[data-key]')?.dataset.key ?? '';
});
rows.addEventListener('pointerleave', () =>
{
    hovered = '';
});
pickEl.addEventListener('click', event =>
{
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.buy');

    if (!button || button.disabled || !shop.current?.bench)
    {
        return;
    }

    const it = pickedItem(benchItems(shop.current).items);

    if (it && canBuy(it) && it.buy())
    {
        built = '';
        syncRows(shop.current);
    }
});

function syncCount(square: Square)
{
    const count = benchItems(square).items.filter(canBuy).length;
    const  text = count ? String(count) : '';

    if (countEl.textContent !== text)
    {
        countEl.textContent = text;
    }
}

let unfolded   = false;
const craftEl  = elementById('craft');
const  countEl = elementById('craftN');
const  shutEl  = elementById('shopShut');

function fold(open: boolean)
{
    unfolded = open;
    panel.hidden = !open;
    craftEl.hidden = open;
    shutEl.hidden = !open;
    built = '';
    jump = true;
}

craftEl.addEventListener('click', () => fold(true));
shutEl.addEventListener('click', () => fold(false));
window.addEventListener('keydown', event =>
{
    if (event.key === 'Escape' && shop.current?.bench && unfolded)
    {
        fold(false);
    }
});

const treeKey = () => treeTiles().map(tile2 =>
{
    const chooseMap = () =>
    {
        if (tile2.done)
        {
            return '+';
        }

        if (offered(tile2))
        {
            return '';
        }

        return '-';
    };

    return `${tile2.id}${chooseMap()}${tile2.cost}`;
}).join() + currentFight().beaten + practiceDue() + MACH.rice[0].cap;

function renderRows(square: Square)
{
    purseEl.hidden = !square.bench;
    keysEl.hidden = !(square.bench && boardMode());

    if (square.bench)
    {
        renderBench(square);

        return;
    }

    panel.classList.remove('board', 'ladder');
    rows.classList.remove('cards');
    pickEl.hidden = true;
    title.textContent = square.title;
    rows.replaceChildren(...sold(square).map(mod2 => modRow(mod2, square.stage)));
}

function modRow(mod2: (typeof MODS)[number], stageN: StageN)
{
    {
        const cost   = modCost(mod2.id);
        const  now   = boost(mod2.id);
        const  lv    = mods[mod2.id];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mod';
        button.dataset.mod = mod2.id;
        button.disabled = cost === null || wallet.money < cost;

        const chooseWhat = () =>
        {
            if (mod2.kind === 'speed')
            {
                return ['Fish, chop, runners', 'Kitchen', 'Training'][stageN - 1];
            }

            if (stageN === WHAT_STAGE_N_VALUE)
            {
                return RING_EFFECT[mod2.kind];
            }

            return EFFECT[mod2.kind];
        };

        const what = chooseWhat();
        const then = mod2.add ? now + mod2.per - 1 : now * mod2.per;
        const next = cost === null ? `${what} ${pct(now)} · fully upgraded` : `${what} ${pct(now)} → ${pct(then)}`;
        const head = cost === null ? `${mod2.name} · ${levelName(mod2.id, lv)}` : `${mod2.name} · ${mod2.levels ? 'next: ' + levelName(mod2.id, lv + 1) : 'level ' + (lv + 1)}`;
        button.innerHTML = '<span class="ic"></span><span class="txt"><b></b><span></span></span><span class="cost"></span>';
        button.children[0].textContent = mod2.icon;
        button.children[1].children[0].textContent = head;
        button.children[1].children[1].textContent = next;

        const chooseTextContent4 = (): string | null =>
        {
            if (cost === null)
            {
                return 'Max';
            }

            if (stageN === MOD_ROW_STAGE_N_VALUE)
            {
                return chips({ dollars: cost, up: true });
            }

            return price(cost);
        };

        button.children[2].textContent = chooseTextContent4();

        return button;
    }
}

let built = '';

function syncRows(square: Square)
{
    const key = square.title + (square.bench ? (boardMode() ? 'board' : 'ladder' + picked) + treeKey() : '') + MODS.map(mod2 => modOffered(mod2.id) ? mods[mod2.id] : '-').join();

    if (square.bench)
    {
        syncCount(square);
    }

    if (key !== built)
    {
        built = key;
        renderRows(square);

        return;
    }

    if (square.bench)
    {
        syncBench(square);

        return;
    }

    const tiles: Tile[] = [];

    applyButton();

function applyButton()
{
for (const button of rows.children as HTMLCollectionOf<HTMLButtonElement>)
    {
        let off: boolean;

        if (button.dataset.tile)
        {
            const tile2 = tiles.find(x => x.id === button.dataset.tile)!;
            off = tile2.done || !offered(tile2) || wallet.money < tile2.cost;
        }
        else if (button.dataset.mod)
        {
            const cost = modCost(button.dataset.mod as ModId);
            off = cost === null || wallet.money < cost;
        }
        else
        {
            continue;
        }

        if (button.disabled !== off)
        {
            button.disabled = off;
        }
    }
}
}

rows.addEventListener('click', event =>
{
    if (shop.current?.bench)
    {
        return;
    }

    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-mod]');

    if (button && !button.disabled && shop.current && buyMod(button.dataset.mod as ModId))
    {
        syncRows(shop.current);
    }
});

// ---------- overview ----------
const overview = elementById('mods');
let shown      = '';

function modifiers(): [icon: string, label: string, factor: number][]
{
    if (stage.n === 1)
    {
        return [['🐟', 'Prices', boost('fillets')], ['📣', 'Customers', boost('marketing') * demand()], ['💪', 'Speed', boost('training')]];
    }

    // stage 3 has no rating: fixing up the arena alone brings the fans
    if (stage.n === MODIFIERS_STAGE_N_VALUE)
    {
        return [['🏷️', 'Bowl price', boost('bowls')], ['📣', 'Fans', boost('street')], ['🧑‍🍳', 'Crew', boost('cellarcrew')]];
    }

    const out: [string, string, number][] = [['🍣', 'Prices', sushiBoost()], ['📣', 'Customers', boost('promo') * demand()], ['🧑‍🍳', 'Kitchen', boost('crew')]];

    if (shedYard.open)
    {
        out.push(['🌿', 'Rice growth', boost('fertilizer')]);
    }

    return out;
}

function renderOverview()
{
    const list = modifiers();
    const  key = list.map(radius => radius.join()).join('|');

    if (key === shown)
    {
        return;
    }

    shown = key;
    overview.replaceChildren(...list.map(([icon, label, factor]) =>
    {
        const row = document.createElement('div');
        row.className = 'row';
        row.innerHTML = '<span class="i"></span><span></span><b></b>';
        row.children[0].textContent = icon;
        row.children[1].textContent = label;
        row.children[2].textContent = pct(factor);

        const chooseClassName = (): string =>
        {
            if (factor > RENDER_OVERVIEW_FACTOR_THRESHOLD)
            {
                return 'up';
            }

            if (factor < RENDER_OVERVIEW_FACTOR_THRESHOLD_2)
            {
                return 'down';
            }

            return '';
        };

        row.children[2].className = chooseClassName();

        return row;
    }));
}

let held = false;

export function updShop()
{
    const point             = player.g.position;
    let here: Square | null = null;
    SQUARES.forEach((square, i) =>
    {
        const live = active(square);
        pads[i].mesh.visible = live;

        if (live && Math.abs(point.x - square.x) < HALF && Math.abs(point.z - square.z) < HALF)
        {
            here = square;
        }
    });

    if (here !== shop.current)
    {
        shop.current = here;
        panel.hidden = !shop.current;
        // (the bench's menu leaves the camera where it is: ui.ts's keepInSight slides the view for the rest)
        panel.dataset.still = (shop.current as Square | null)?.bench ? '1' : '';
        tabsEl.hidden = true;

        if ((shop.current as Square | null)?.bench)
        {
            fold(boardMode());
        }
        else
        {
            craftEl.hidden = shutEl.hidden = true;
            unfolded = false;
        }

        built = '';
        jump = true;
    }

    const bench = !!(shop.current as Square | null)?.bench;

    addAway();

function addAway()
{
if (bench)
    {
        for (const menuRoom of MENU_ROOMS)
        {
            menuSeen.add(menuRoom);
        }
    }

    const away = spotOn();
    panel.classList.toggle('away', away);
    craftEl.classList.toggle('away', away);
    const press = buyHeld() && !held;
    held = buyHeld();

    if (shop.current && press)
    {
        if (bench && !unfolded)
        {
            fold(true);
        }
        else if (bench)
        {
            // E buys the picked node (with a mouse, the one under it), or else the first there are the chips for
            const { items } = benchItems(shop.current);
            const  want     = boardMode() ? hovered : picked;
            const it        = items.find(x => x.key === want && canBuy(x)) ?? items.find(canBuy);

            if (it && it.buy())
            {
                built = '';
            }
        }
        else
        {
            const only = sold(shop.current);

            if (only.length === 1)
            {
                buyMod(only[0].id);
            }
        }
    }
}

    if (shop.current)
    {
        syncRows(shop.current);
    }

    renderOverview();
}
