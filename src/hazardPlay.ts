import { DISHES, TASTES, letGo, newRun, press, reload, shove, startServe, step, throwDish, type Dir, type DishId, type GunId, type Run } from './hazard';
import { chime, clack, pop, throwSound } from './sfx';
import { panel } from './uiKit';
import { SLOTS, aim, canvas, draw, elementById, finish, held, hud, mode, root, toStreet } from './hazardView';

panel(root, { place: 'full', close: closeHazard });
// ---------- the loadout ----------
let gun: GunId       = 'spud';
let dishes: DishId[] = ['chiliPot', 'syrup'];

function showPick()
{
    for (const second of root.querySelectorAll<HTMLButtonElement>('[data-gun]'))
    {
        second.setAttribute('aria-pressed', String(second.dataset.gun === gun));
    }

    for (const button2 of root.querySelectorAll<HTMLButtonElement>('[data-dish]'))
    {
        button2.setAttribute('aria-pressed', String(dishes.includes(button2.dataset.dish as DishId)));
    }

    elementById<HTMLButtonElement>('.hz-start').disabled = dishes.length !== 2;
}

root.addEventListener('click', event =>
{
    const second = (event.target as Element).closest<HTMLButtonElement>('button');

    if (!second)
    {
        return;
    }

    if (second.dataset.gun)
    {
        gun = second.dataset.gun as GunId;
    }

    if (second.dataset.dish)
    {
        const dishId = second.dataset.dish as DishId;
        // two at a time: a third replaces the older of the two
        dishes = dishes.includes(dishId) ? dishes.filter(x => x !== dishId) : [...dishes, dishId].slice(-2);
    }

    if (second.classList.contains('hz-start') || second.classList.contains('hz-again'))
    {
        startRun();
    }

    if (second.classList.contains('hz-change'))
    {
        mode('pick');
    }

    showPick();
});
// ---------- screens ----------
let run: Run | null    = null;
export const hazardRun = () => run;

export function openHazard()
{
    root.hidden = false;
    mode('pick');
    showPick();
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
}

export function closeHazard()
{
    root.hidden = true;
    run = null;
    held.clear();
    firing = false;
    cancelAnimationFrame(raf);
}

function startRun()
{
    run = newRun({ gun, dishes: [...dishes] });
    seen = { cooked: 0, servings: run.servings.join() };
    mode('play');
    dishBar();
}

let firing                      = false;
const DIRS: Record<string, Dir> = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

const slotKey = (code: string) =>
{
    const regExpExecArray = /^(?:Digit|Numpad)([1-4])$/.exec(code);

    return regExpExecArray ? Number(regExpExecArray[1]) - 1 : -1;
};

window.addEventListener('keydown', event =>
{
    if (root.hidden || root.dataset.mode !== 'play' || !run || run.over)
    {
        return;
    }

    const dir  = DIRS[event.code];
    const slot = slotKey(event.code);

    if (dir || slot >= 0 || event.code === 'KeyF' || event.code === 'KeyR')
    {
        event.preventDefault();
    }

    if (event.repeat)
    {
        return;
    }

    if (dir && run.serving && !run.serving.ready)
    {
        const got = press(run, dir);

        if (got === 'done')
        {
            chime();
        }
        else
        {
            clack();
        }

        return;
    }

    const activeRun = run;
    addEvent();

    function addEvent()
    {
        if (dir)
        {
            held.add(event.code);
        }

        if (slot >= 0)
        {
            startServe(activeRun, slot);
        }

        if (event.code === 'KeyF')
        {
            shove(activeRun);
        }

        if (event.code === 'KeyR')
        {
            reload(activeRun);
        }
    }
});
window.addEventListener('keyup', event =>
{
    held.delete(event.code);

    if (run && slotKey(event.code) >= 0)
    {
        letGo(run);
    }
});
window.addEventListener('blur', () =>
{
    held.clear();
    firing = false;
});
canvas.addEventListener('pointermove', toStreet);
canvas.addEventListener('pointerdown', event =>
{
    if (!run || event.button !== 0)
    {
        return;
    }

    toStreet(event);

    if (run.serving?.ready)
    {
        if (throwDish(run, aim))
        {
            throwSound(0);
        }

        return;
    }

    firing = true;
});
window.addEventListener('pointerup', () =>
{
    firing = false;
});

function input()
{
    const x = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
    const y = (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) - (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0);

    return { move: { x, y }, aim, fire: firing };
}

// ---------- the loop ----------
let raf  = 0;
let last = 0;
let seen = { cooked: 0, servings: '' };

function frame(now: number)
{
    if (root.hidden)
    {
        return;
    }

    advance(Math.min(0.05, Math.max(0, (now - last) / 1000)));
    last = now;
    raf = requestAnimationFrame(frame);
}

export function advance(dt: number)
{
    if (!run || root.dataset.mode !== 'play')
    {
        return;
    }

    step(run, dt, input());

    if (run.cooked > seen.cooked)
    {
        pop();
    }

    seen.cooked = run.cooked;
    draw(run);
    hud(run);

    if (seen.servings !== run.servings.join() || run.serving)
    {
        dishBar();
    }

    if (run.over)
    {
        finish(run);
    }
}

function dishBar()
{
    if (!run)
    {
        return;
    }

    const run2 = run;
    seen.servings = run2.servings.join();
    elementById('.hz-dishes').innerHTML = Array.from({ length: SLOTS }, (_, i) =>
    {
        const id = run2.loadout.dishes[i];

        if (!id)
        {
            return `<div class="hz-slot locked"><span>🔒</span>Slot ${i + 1}</div>`;
        }

        const dish2     = DISHES[id];
        const tasteInfo = TASTES[dish2.taste];
        const count     = run2.servings[i];

        const chooseCls = () =>
        {
            if (count <= 0)
            {
                return ' empty';
            }

            if (run2.serving?.slot === i)
            {
                return ' on';
            }

            return '';
        };

        const cls = chooseCls();
        const ink = dish2.taste === 'spicy' || dish2.taste === 'bitter' || dish2.taste === 'umami' ? '#fff' : 'var(--ink)';

        return `<div class="hz-slot${cls}" style="--c:${tasteInfo.color};--c-ink:${ink}"><span>${dish2.emoji}</span>${dish2.name.split(' ')[0]}<b>${count}</b></div>`;
    }).join('');
}
