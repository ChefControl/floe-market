import './hazard.css';
import {
    DISHES, GUNS, H, LEVELS, MOVES, TASTES, W, letGo, newRun, press, reload, shove, startServe, step, stripPos, throwDish,
    type Dir, type DishId, type GunId, type Run,
} from './hazard';
import { chime, clack, lose, pop, throwSound } from './sfx';
import { panel } from './uiKit';

const BEST     = 'floe-market-hazard-best';
const GUN_IDS  = Object.keys(GUNS) as GunId[];
const DISH_IDS = Object.keys(DISHES) as DishId[];
const SLOTS    = 4;

const root = document.createElement('div');
root.id = 'hazard';
root.hidden = true;
root.innerHTML = `
  <div class="hz-pick">
    <h2 class="k-title">🕹️ Cooking Hazard</h2>
    <p class="k-cap">Pick a gun and two dishes</p>
    <div class="k-row k-keys hz-guns">${GUN_IDS.map(gunId => `<button class="k-btn k-choice" data-gun="${gunId}">${GUNS[gunId].emoji} ${GUNS[gunId].name}</button>`).join('')}</div>
    <div class="k-row k-keys hz-dish-pick">${DISH_IDS.map(dishId => `<button class="k-btn k-choice" data-dish="${dishId}">${DISHES[dishId].emoji} ${DISHES[dishId].name} · ${TASTES[DISHES[dishId].taste].icon}</button>`).join('')}</div>
    <div class="k-row"><button class="k-btn k-main hz-start">Start run</button></div>
  </div>
  <div class="hz-play" hidden>
    <canvas></canvas>
    <div class="hz-hud">
      <div class="pill"><span class="hz-ic" style="background:var(--hot)">❤️</span><span class="hz-bar"><i class="hz-hp"></i></span><span class="hz-hpn"></span></div>
      <div class="pill"><span class="hz-ic" style="background:#e0702a">⏱️</span><span class="hz-time"></span>
        <span class="hz-strip"><span class="hz-track">${LEVELS.map(left2 => `<b>${left2 === 'BIOHAZARD' ? '☣️ ' : ''}${left2}</b>`).join('')}</span><span class="hz-mark"></span></span></div>
      <div class="pill"><span class="hz-ic hz-gun"></span><span class="hz-ammo"></span></div>
      <div class="pill"><span class="hz-ic" style="background:#49c25b">🧟</span><span class="hz-score"></span></div>
      <div class="pill hz-boost" hidden><span class="hz-ic" style="background:#49c25b">🌿</span><span class="hz-boostn"></span></div>
    </div>
    <div class="hz-dishes"></div>
  </div>
  <div class="hz-over" hidden>
    <h2 class="k-title">The horde got you</h2>
    <div class="hz-stats"></div>
    <div class="k-row">
      <button class="k-btn k-plain hz-change">Change loadout</button>
      <button class="k-btn k-main hz-again">Run again</button>
    </div>
  </div>`;
document.body.append(root);
panel(root, { place: 'full', close: closeHazard });

const elementById = <Item extends HTMLElement>(sel: string) => root.querySelector<Item>(sel)!;
const pick        = elementById('.hz-pick');
const  play       = elementById('.hz-play');
const  over       = elementById('.hz-over');
const canvas      = elementById<HTMLCanvasElement>('canvas');
const ctx         = canvas.getContext('2d')!;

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
let run: Run | null = null;

function mode(model: 'pick' | 'play' | 'over')
{
    root.dataset.mode = model;
    pick.hidden = model !== 'pick';
    play.hidden = model !== 'play';
    over.hidden = model !== 'over';
}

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

function finish(run2: Run)
{
    lose();
    let best = 0;

    try
    {
        best = Number(localStorage.getItem(BEST)) || 0;
    }
    catch
    {
        // no storage: no best
    }

    const time    = Math.floor(run2.t);
    const  isBest = time > best;

    if (isBest)
    {
        try
        {
            localStorage.setItem(BEST, String(time));
        }
        catch
        {
            // kept for this visit only
        }
    }

    const chip = (text2: string) => `<span class="pill">${text2}</span>`;
    elementById('.hz-stats').innerHTML = [
        chip(`⏱️ ${clock(time)} · ${LEVELS[Math.min(3, Math.floor(stripPos(run2.t)))]}`),
        chip(`🧟 ${run2.kills}`), chip(`🍳 ${run2.cooked} cooked`),
        chip(isBest ? '🏆 New best' : `🏆 Best ${clock(best)}`),
    ].join('');
    mode('over');
}

const clock = (scale: number) => `${Math.floor(scale / 60)}:${String(Math.floor(scale % 60)).padStart(2, '0')}`;

// ---------- keys and mouse ----------
const held                      = new Set<string>();
let firing                      = false;
const aim                       = { x: W / 2, y: H / 2 };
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

    const dir   = DIRS[event.code];
    const  slot = slotKey(event.code);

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

function toStreet(entry: { clientX: number; clientY: number })
{
    const rect           = canvas.getBoundingClientRect();
    const  { s, ox, oy } = fit();
    aim.x = (entry.clientX - rect.left - ox) / s;
    aim.y = (entry.clientY - rect.top - oy) / s;
}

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
let raf   = 0;
let  last = 0;
let seen  = { cooked: 0, servings: '' };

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

// ---------- the HUD ----------
function hud(run2: Run)
{
    const gun2 = GUNS[run2.loadout.gun];
    elementById('.hz-hp').style.width = `${run2.player.hp}%`;
    elementById('.hz-hpn').textContent = String(Math.ceil(run2.player.hp));
    elementById('.hz-time').textContent = clock(run2.t);
    // the words slide left past the marker, 120px a word
    elementById('.hz-track').style.transform = `translateX(${60 - stripPos(run2.t) * 120}px)`;
    const ic = elementById('.hz-gun');
    ic.textContent = gun2.emoji;
    ic.style.background = gun2.taste ? TASTES[gun2.taste].color : '';
    elementById('.hz-ammo').textContent = run2.reloadT > 0 ? 'Reloading' : `${run2.ammo} / ${gun2.mag}`;
    elementById('.hz-score').textContent = `${run2.kills} · 🍳 ${run2.cooked}`;
    elementById('.hz-boost').hidden = run2.boost <= 0;
    elementById('.hz-boostn').textContent = `Boost ×${run2.boost}`;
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

        const dish2      = DISHES[id];
        const  tasteInfo = TASTES[dish2.taste];
        const  count     = run2.servings[i];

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

function fit()
{
    const cw     = canvas.clientWidth || W;
    const  ch    = canvas.clientHeight || H;
    const  scale = Math.min(cw / W, ch / H);

    return { s: scale, ox: (cw - W * scale) / 2, oy: (ch - H * scale) / 2, cw, ch };
}

const emoji = ({ label, x, y, size }: { label: string; x: number; y: number; size: number }) =>
{
    ctx.font = `${size}px "Floe Emoji", system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
};

const disc = ({ x, y, radius, fill }: { x: number; y: number; radius: number; fill: string }) =>
{
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
};

const ring = ({ x, y, radius, stroke, width: width2, from = 0, to = Math.PI * 2 }: { x: number; y: number; radius: number; stroke: string; width: number; from?: number; to?: number }) =>
{
    ctx.beginPath();
    ctx.arc(x, y, radius, from, to);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width2;
    ctx.stroke();
};

function draw(run2: Run)
{
    const { s, ox, oy, cw, ch } = fit();
    const  dpr                  = window.devicePixelRatio || 1;

    drawCtx3();

function drawCtx3()
{
if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr))
    {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1b2430';
    ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);

    // the street: asphalt between two pavements, a dashed line down the middle
    ctx.fillStyle = '#2c3a47';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#5b6b78';
    ctx.fillRect(0, 0, W, 110);
    ctx.fillRect(0, H - 110, W, 110);
    ctx.fillStyle = '#c9a66b';

    for (let x = 20; x < W; x += 120)
    {
        ctx.fillRect(x, H / 2 - 4, 70, 8);
    }

    for (const z of run2.zones)
    {
        const chooseColor2 = () =>
        {
            if (z.kind === 'smoke')
            {
                return 'rgba(106,63,160,.35)';
            }

            if (z.kind === 'caramel')
            {
                return 'rgba(224,57,43,.3)';
            }

            if (z.kind === 'battery')
            {
                return 'rgba(127,196,224,.3)';
            }

            return 'rgba(240,139,176,.35)';
        };

        const color2 = chooseColor2();
        disc({ x: z.x, y: z.y, radius: z.r, fill: color2 });
    }
}

    drawDrawCtx4();

function drawDrawCtx4()
{
for (const garnishe of run2.garnishes)
    {
        emoji({ label: '🌿', x: garnishe.x, y: garnishe.y, size: 26 });
    }

    drawCtx4();

function drawCtx4()
{
for (const z of run2.zombies)
    {
    // shadow, then the coat's ring at the feet (and how full a building taste's ring is)
        ctx.beginPath();
        ctx.ellipse(z.x, z.y + z.r * 0.8, z.r, z.r * 0.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.fill();

        if (z.coat)
        {
            const tasteInfo = TASTES[z.coat];
            const  fade     = Math.min(1, z.coatT);
            ctx.globalAlpha = 0.35 + 0.65 * fade;
            ring({ x: z.x, y: z.y, radius: z.r + 6, stroke: tasteInfo.color, width: 3 });

            if (tasteInfo.builds)
            {
                ring({ x: z.x, y: z.y, radius: z.r + 11, stroke: tasteInfo.color, width: 4, from: -Math.PI / 2, to: -Math.PI / 2 + z.meter * Math.PI * 2 });
            }

            emoji({ label: tasteInfo.icon, x: z.x, y: z.y - z.r - 14, size: 16 });
            ctx.globalAlpha = 1;
        }

        const chooseBody = () =>
        {
            if (z.freezeT > 0)
            {
                return '#f08bb0';
            }

            if (z.ticket)
            {
                return '#7a8a6a';
            }

            return '#8a9a7a';
        };

        const body = chooseBody();
        disc({ x: z.x, y: z.y, radius: z.r, fill: body });

        const drawCtx = () =>
{
if (z.burnT > 0)
        {
            ring({ x: z.x, y: z.y, radius: z.r - 2, stroke: '#e0702a', width: 3 });
        }

        if (z.poison > 0)
        {
            ring({ x: z.x, y: z.y, radius: z.r - 5, stroke: '#6a3fa0', width: 2 });
        }

        if (z.meltT > 0)
        {
            ring({ x: z.x, y: z.y, radius: z.r - 8 > 2 ? z.r - 8 : 2, stroke: '#6fa83a', width: 2 });
        }

        emoji({ label: '🧟', x: z.x, y: z.y, size: z.r * 1.5 });

        if (z.ticket)
        {
            // its order ticket: done tastes ticked
            const width2 = 74;
            ctx.fillStyle = '#fff8ec';
            ctx.fillRect(z.x - width2 / 2, z.y - z.r - 44, width2, 28);
            ctx.fillStyle = '#c93f25';
            ctx.fillRect(z.x - width2 / 2, z.y - z.r - 44, width2, 4);
            z.ticket.forEach((taste2, i) =>
            {
                ctx.globalAlpha = i < z.step ? 0.35 : 1;
                emoji({ label: TASTES[taste2].icon, x: z.x - 16 + i * 32, y: z.y - z.r - 28, size: 18 });
                ctx.globalAlpha = 1;
            });
        }

        if (z.hp < z.maxHp)
        {
            ctx.fillStyle = 'rgba(0,0,0,.4)';
            ctx.fillRect(z.x - z.r, z.y + z.r + 6, z.r * 2, 4);
            ctx.fillStyle = '#c93f25';
            ctx.fillRect(z.x - z.r, z.y + z.r + 6, z.r * 2 * Math.max(0, z.hp / z.maxHp), 4);
        }
};
drawCtx();
    }
}

    for (const sh of run2.shots)
    {
        disc({ x: sh.x, y: sh.y, radius: 4, fill: sh.taste ? TASTES[sh.taste].color : '#f6ebd3' });
    }

    for (const th of run2.thrown)
    {
    // in the air: from the chef to where it lands, up in an arc
        const factor = 1 - th.t / 0.5;
        const  x     = th.fromX + (th.x - th.fromX) * factor;
        const  y     = th.fromY + (th.y - th.fromY) * factor - Math.sin(factor * Math.PI) * 60;
        ring({ x: th.x, y: th.y, radius: DISHES[th.dish].r, stroke: 'rgba(255,195,74,.6)', width: 2 });
        emoji({ label: DISHES[th.dish].emoji, x, y, size: 28 });
    }
}

    const point = run2.player;
    disc({ x: point.x, y: point.y, radius: 20, fill: '#ffffff' });
    emoji({ label: '🧑‍🍳', x: point.x, y: point.y, size: 26 });

    if (run2.serving)
    {
        serveTicket(run2);
    }

    drawCtx2();

function drawCtx2()
{
if (run2.serving?.ready)
    {
        ring({ x: aim.x, y: aim.y, radius: DISHES[run2.loadout.dishes[run2.serving.slot]].r, stroke: '#ffc34a', width: 3 });
        disc({ x: aim.x, y: aim.y, radius: 4, fill: '#ffc34a' });
    }

    for (const st of run2.stamps)
    {
        ctx.save();
        ctx.globalAlpha = Math.min(1, st.t * 2);
        ctx.translate(st.x, st.y);
        ctx.rotate(-0.15);
        ctx.font = '800 26px "Floe Emoji", "Baloo 2", "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const width3 = ctx.measureText(st.text).width + 20;
        ctx.fillStyle = '#fff8ec';
        ctx.fillRect(-width3 / 2, -18, width3, 36);
        ctx.strokeStyle = '#c93f25';
        ctx.lineWidth = 3;
        ctx.strokeRect(-width3 / 2, -18, width3, 36);
        ctx.fillStyle = '#c93f25';
        ctx.fillText(st.text, 0, 1);
        ctx.restore();
    }
}
}

// The recipe ticket over the chef while a dish's code goes in: done steps filled, a slip smudges it.
function serveTicket(run2: Run)
{
    const serving2 = run2.serving!;
    const  code    = DISHES[run2.loadout.dishes[serving2.slot]].code;
    const  point   = run2.player;
    const width2   = code.length * 34 + 12;
    const  x0      = point.x - width2 / 2;
    const  y0      = point.y - 84;
    ctx.fillStyle = serving2.smudge > 0 ? '#e3c38f' : '#fff8ec';
    ctx.fillRect(x0, y0, width2, 44);
    ctx.fillStyle = '#c93f25';
    ctx.fillRect(x0, y0, width2, 5);
    code.forEach((dir2, i) =>
    {
        const x = x0 + 6 + i * 34;
        ctx.fillStyle = serving2.ready || i < serving2.typed ? '#c93f25' : 'rgba(23,48,66,.09)';
        ctx.fillRect(x, y0 + 9, 30, 30);
        emoji({ label: MOVES[dir2], x: x + 15, y: y0 + 24, size: 18 });
    });
}
