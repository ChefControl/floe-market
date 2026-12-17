export { SHOPS } from './ecs/shopPlan';
export { atSquare, modOffered } from './shopState';
import { type Square, shop, modOffered } from './shopState';
import { modCost, MODS, mods, type ModId } from './economy';
import { buyHeld } from './input';
import { player } from './player';
import { spotOn } from './spotlight';
import { menuSeen, offered, type Tile } from './unlocks';
import { chips } from './util';
import { wallet } from './wallet';
import { HALF, MENU_ROOMS, SQUARES, active, benchItems, boardMode, buyMod, canBuy, div, keysEl, pads, panel, pickEl, purseEl, renderOverview, rows, shopItemsState, sold, tabsEl, title } from './shopItems';

export { modOpen, buyMod } from './shopItems';
import { boardEl, craftEl, fitBoard, ladderEl, levelStrip, modRow, pickedItem, shutEl, syncCount, treeKey } from './shopBoard';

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

    applyBuy2();

    function applyTree()
    {
        if (!board && !items.some(it => it.key === shopItemsState.picked))
        {
            shopItemsState.picked = (items.find(canBuy) ?? items.find(x => x.state === 'open') ?? items[0])?.key ?? '';
        }

        const old   = rows.querySelector<HTMLElement>('.tree');
        const keep  = old && !jump ? [old.scrollTop, old.scrollLeft] : null;
        const tree  = div('tree');
        const drawn = board ? boardEl(nodes) : ladderEl(nodes);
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

// What the line under the tree shows, to rewrite it only when it changes.
let shownPick = '';

function syncBench(square: Square)
{
    const { items } = benchItems(square);
    const byKey     = new Map(items.map(it => [it.key, it]));

    for (const element of rows.querySelectorAll<HTMLElement>('.node[data-key]'))
    {
        const it  = byKey.get(element.dataset.key!);
        const can = !!it && canBuy(it);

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

    const it  = pickedItem(items);
    const buy = pickEl.querySelector<HTMLButtonElement>('.buy');
    const key = it ? `${it.key}|${it.name}|${it.desc}|${it.tag}|${it.lock}|${it.state}` : '';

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
    const node    = element.closest<HTMLElement>('.node[data-key]');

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

    shopItemsState.picked = node.dataset.key!;
    built = '';
    syncRows(shop.current);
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
let unfolded = false;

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

let built = '';

function syncRows(square: Square)
{
    const key = square.title + (square.bench ? (boardMode() ? 'board' : 'ladder' + shopItemsState.picked) + treeKey() : '') + MODS.map(mod2 => modOffered(mod2.id) ? mods[mod2.id] : '-').join();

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

    if (shop.current)
    {
        syncRows(shop.current);
    }

    renderOverview();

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
                const want      = boardMode() ? shopItemsState.hovered : shopItemsState.picked;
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
}
