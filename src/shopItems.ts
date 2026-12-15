import { SHOPS, type Square, modOffered } from './shopState';
import { touchBuy } from './buy';
import type { MenuRoom } from './cellarPlan';
import { currentFight, NAME } from './fight';
import { repriceFish } from './counters';
import { decal, drawMenu } from './decals';
import { boost, MOD, modCost, MODS, mods, type ModId } from './economy';
import { CELLAR_Y, level, SHED_YARD, shedYard, stage } from './layout';
import { demand } from './rating';
import { repriceSushi, sushiBoost } from './restaurant';
import { requestSave } from './deviceSave';
import { levelUp } from './sfx';
import { SHED_AT } from './shed';
import { staging } from './stageView';
import { GATES, gateOf, gateOpen, levelGate, nextGate, type Place, PLACES } from './shopTree';
import { buyFromMenu, isDone, offered, type Tile, tiles } from './unlocks';
import { MAX_MACHINES } from './cellarPlan';
import { toast } from './ui';
import { chips, FY } from './util';
import { wallet } from './wallet';

export const shopItemsState = {
    get hovered()
    {
        return hovered;
    },
    get picked()
    {
        return picked;
    },
    set picked(value)
    {
        picked = value;
    },
};
export { SHOPS, atSquare, modOffered } from './shopState';
const PADS_SQUARE_STAGE_VALUE            = 3;
const ACTIVE_SQUARE_STAGE_VALUE          = 3;
const MOD_OPEN_MOD_STAGE_VALUE           = 3;
const TREE_TILES_TILE2_STAGE_VALUE       = 3;
export const WHAT_STAGE_N_VALUE          = 3;
export const MOD_ROW_STAGE_N_VALUE       = 3;
const MODIFIERS_STAGE_N_VALUE            = 3;
const RENDER_OVERVIEW_FACTOR_THRESHOLD   = 1.0005;
const RENDER_OVERVIEW_FACTOR_THRESHOLD_2 = 0.9995;
export const MENU_ROOMS: MenuRoom[]      = ['prep', 'grow', 'hearth', 'venue'];
export const HALF                        = 0.95;

export const SQUARES: Square[] = [
    { ...SHOPS[0], stage: 1, title: 'Market upgrades', shed: false },
    { ...SHOPS[1], stage: 2, title: 'Restaurant upgrades', shed: false },
    { ...SHED_AT, stage: 2, title: 'Fertilizer shed', shed: true },
    { ...SHOPS[2], stage: 3, title: 'Cookware shop', shed: false, bench: true, label: 'Shop' },
];

export const pads = SQUARES.map(square =>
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

export const active = (square: Square) =>
    square.stage === stage.n && !(stage.n >= 2 && staging()) && (!square.shed || shedYard.open) && (square.stage === ACTIVE_SQUARE_STAGE_VALUE) === level.down;
export const modOpen     = (id: ModId) => MOD[id].stage !== MOD_OPEN_MOD_STAGE_VALUE || gateOpen(levelGate(mods[id] + 1));
export const sold        = (square: Square) => MODS.filter(mod2 => mod2.stage === square.stage && !!mod2.shed === square.shed && modOffered(mod2.id));
export const elementById = (id: string) => document.getElementById(id)!;
export const panel       = elementById('shop');
export const title       = elementById('shopTitle');
export const rows        = elementById('shopRows');
export const tabsEl      = elementById('shopTabs');
export const pct         = (factor: number) => (factor >= 1 ? '+' : '−') + Math.round(Math.abs(factor - 1) * 100) + '%';
export const EFFECT      = { price: 'Prices', customers: 'Customers', speed: 'Speed', growth: 'Rice growth' } as const;
export const RING_EFFECT = { price: 'Bowl price', customers: 'Fans', speed: 'Crew', growth: 'Growth' } as const;

export function levelName(id: ModId, count: number)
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

export interface Item {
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
    const cost = modCost(mod2.id);
    const now  = boost(mod2.id);
    const lv   = mods[mod2.id];
    const then = mod2.add ? now + mod2.per - 1 : now * mod2.per;
    const what = mod2.kind === 'speed' ? 'Crew' : RING_EFFECT[mod2.kind];
    // (its next level behind a boss not beaten yet: locked, saying who)
    const shut = cost !== null && !modOpen(mod2.id);
    const gate = levelGate(lv + 1);
    const next = `${mod2.levels ? levelName(mod2.id, lv + 1) + ': ' : ''}${what} ${pct(now)} → ${pct(then)}`;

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
    const place = PLACES[tile2.id] ?? {};
    const gate  = gateOf(tile2);
    const count = tile2.line ? currentFight().lines[tile2.line].n : 0;
    const label = place.label ?? tile2.name;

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
    const needName         = need ? PLACES[need.id]?.label ?? need.name : '';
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

export const treeTiles = () => tiles.filter(tile2 => tile2.stage === TREE_TILES_TILE2_STAGE_VALUE && PLACES[tile2.id]);

export function benchItems(square: Square): { levels: Item[]; nodes: Item[]; items: Item[] }
{
    const levels = sold(square).map(modItem);
    const nodes  = treeTiles().map(tileItem);

    return { levels, nodes, items: [...levels, ...nodes] };
}

export const boardMode = () => !touchBuy();
export const BOARD     = { lane: 64, col: 156, w: 148, h: 54, head: 50, gap: 6 };
export const LADDER    = { h: 80, bar: 30, gap: 8 };
let hovered            = '';
let picked             = '';
export const canBuy    = (it: Item) => it.sale && it.cost !== null && wallet.money >= it.cost;
export const purseEl   = elementById('shopPurse');
export const keysEl    = elementById('shopKeys');
export const pickEl    = elementById('shopPick');

export const gateLook = (group: number) =>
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

export const div = (cls: string, css: Partial<CSSStyleDeclaration> = {}) =>
{
    const element = document.createElement('div');
    element.className = cls;
    Object.assign(element.style, css);

    return element;
};

export function nodeEl({ it, board }: { it: Item; board: boolean })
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
                const dots         = document.createElement('span');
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

rows.addEventListener('pointerover', event =>
{
    hovered = (event.target as HTMLElement).closest<HTMLElement>('.node[data-key]')?.dataset.key ?? '';
});
rows.addEventListener('pointerleave', () =>
{
    hovered = '';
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

export function renderOverview()
{
    const list = modifiers();
    const key  = list.map(radius => radius.join()).join('|');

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
