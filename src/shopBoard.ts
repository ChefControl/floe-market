import type { Square } from './shopState';
import { currentFight, MACH, practiceDue } from './fight';
import { boost, modCost, MODS, mods } from './economy';
import type { StageN } from './layout';
import { GATES, LANES, nextGate } from './shopTree';
import { offered } from './unlocks';
import { chips, price } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';
import { BOARD, EFFECT, LADDER, MOD_ROW_STAGE_N_VALUE, RING_EFFECT, WHAT_STAGE_N_VALUE, benchItems, boardMode, canBuy, div, elementById, gateLook, levelName, nodeEl, panel, pct, rows, shopItemsState, treeTiles, type Item } from './shopItems';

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

export function levelStrip(levels: Item[], board: boolean)
{
    const element = div('levels');
    element.append(...levels.map(it => nodeEl({ it, board })));

    return element;
}

export function boardEl(nodes: Item[])
{
    const end    = BOARD;
    const rowsOf = LANES.map(left2 =>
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
    const winner  = end.lane + GATES.length * end.col;
    const height2 = y;
    const head    = div('treeHead', { width: winner + 'px', height: end.head + 'px' });
    const body    = div('treeBody', { width: winner + 'px', height: height2 + 'px' });
    GATES.forEach((gate2, i) =>
    {
        const look    = i === 0 ? 'start' : gateLook(i);
        const x       = end.lane + i * end.col;
        const element = div(`gate ${look}`, { left: x + 4 + 'px', width: end.col - 8 + 'px', height: end.head - 6 + 'px' });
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
            const to   = at.get(it.tile!.id)!;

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
            const point  = at.get(it.tile!.id)!;
            const button = nodeEl({ it, board: true });
            Object.assign(button.style, { left: point.x + 'px', top: point.y + 'px', width: end.w + 'px', height: end.h + 'px' });
            body.append(button);
        }
    }

    tree0 = { w: winner, h: end.head + height2 };

    return { els:  [head, body], jump: () =>
    {} };
}

export function ladderEl(nodes: Item[])
{
    const loser = LADDER;
    const head  = div('treeHead');
    LANES.forEach((left2, i) =>
    {
        const element = div('laneName', { left: i * 20 + '%', width: '20%' });
        element.innerHTML = '<span class="ic" aria-hidden="true"></span><span></span>';
        element.children[0].textContent = left2.icon;
        element.children[1].textContent = left2.name;
        head.append(element);
    });
    const body           = div('treeBody');
    const band: number[] = [];
    const at             = new Map<string, { col: number; y: number }>();
    let y                = 6;
    GATES.forEach((gate2, i) =>
    {
        if (i > 0)
        {
            const look = gateLook(i);
            const bar  = div(`bar ${look}`, { top: y + 'px', height: loser.bar - 6 + 'px' });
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
        const to   = at.get(it.tile!.id)!;

        if (from)
        {
            body.append(edgeEl(it, { left: `calc(${to.col * 20 + 10}% - 1.5px)`, top: from.y + loser.h + 'px', width: '3px', height: to.y - from.y - loser.h + 'px' }));
        }
    }

    for (const it of nodes)
    {
        const point  = at.get(it.tile!.id)!;
        const button = nodeEl({ it, board: false });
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

export function fitBoard()
{
    const tree = rows.querySelector<HTMLElement>('.tree');

    if (!tree || !panel.classList.contains('board') || panel.hidden || !panel.offsetHeight)
    {
        return;
    }

    const top  = parseFloat(getComputedStyle(panel).top) || 76;
    const room = viewSize.h - top - 16;
    tree.style.display = 'none';
    const rest   = panel.getBoundingClientRect().height + 8;
    const across = panel.clientWidth - 20;
    tree.style.display = '';
    const factor = Math.min(1, (room - rest - 4) / tree0.h, across / tree0.w);
    tree.style.width = tree0.w + 'px';
    tree.style.zoom = String(Math.max(0.4, factor));
}

addEventListener('resize', fitBoard);

export function pickedItem(items: Item[])
{
    const want = boardMode() ? shopItemsState.hovered : shopItemsState.picked;

    return items.find(x => x.key === want) ?? (boardMode() ? items.find(canBuy) ?? items.find(x => x.state === 'open') : undefined);
}

export function syncCount(square: Square)
{
    const count = benchItems(square).items.filter(canBuy).length;
    const text  = count ? String(count) : '';

    if (countEl.textContent !== text)
    {
        countEl.textContent = text;
    }
}

export const craftEl = elementById('craft');
const countEl        = elementById('craftN');
export const shutEl  = elementById('shopShut');

export const treeKey = () => treeTiles().map(tile2 =>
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

export function modRow(mod2: (typeof MODS)[number], stageN: StageN)
{
    {
        const cost   = modCost(mod2.id);
        const now    = boost(mod2.id);
        const lv     = mods[mod2.id];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mod';
        button.dataset.mod = mod2.id;
        button.disabled = cost === null || wallet.money < cost;

        const applyMod2 = () =>
        {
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
        };

        applyMod2();

        return button;
    }
}
