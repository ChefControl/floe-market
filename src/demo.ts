import { CHIP, BOSSES } from './fight';
import { DEMO, marketSave } from './fuguDemo';
import { choose, gfx } from './graphics';
import { level } from './layout';
import { renderer } from './render';
import { replaceSave } from './save';
import { addMoney } from './wallet';

const MARKS_NOW_STAGE_VALUE = 3;
const MARKS_MODEL_LIMIT     = 1e6;
const DEMO_NOW_STAGE_VALUE  = 3;
const DEMO_THRESHOLD_LIMIT  = 1000;

const css = `
#demo{position:fixed;left:max(8px,env(safe-area-inset-left));bottom:max(8px,env(safe-area-inset-bottom));z-index:60;
  font:600 13px/1.3 "Floe Emoji","Baloo 2",system-ui,sans-serif;color:#1B2430}
#demo>button{width:44px;height:44px;border-radius:50%;border:0;background:#fff;box-shadow:0 3px 0 rgba(0,0,0,.18);font-size:20px}
#demo .box{position:absolute;bottom:52px;left:0;width:min(300px,calc(100vw - 16px));background:#fff;border-radius:16px;
  padding:10px 12px;box-shadow:0 4px 0 rgba(0,0,0,.18);display:grid;gap:8px}
#demo .box[hidden], #demo [hidden]{display:none}
#demo .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#demo .row b{width:62px}
#demo .row button{border:0;border-radius:10px;padding:7px 10px;background:#E8F1F6;font:inherit;color:inherit}
#demo .row button.on{background:#1E8FC0;color:#fff}
#demo .sub{border-top:1px solid #E8F1F6;padding-top:6px;color:#5A6B78}
#demo .stats{font-variant-numeric:tabular-nums;color:#5A6B78}`;

const uRLSearchParams = new URLSearchParams(location.search);

const chooseStage = () =>
{
    if (uRLSearchParams.has('cellar'))
    {
        return 3;
    }

    if (uRLSearchParams.get('stage') === '1')
    {
        return 1;
    }

    return 2;
};

const now = { stage: chooseStage(), beaten: Math.max(0, Math.floor(Number(uRLSearchParams.get('beaten')) || 0)), full: uRLSearchParams.has('full') };

const GIFTS = [100_000, 1_000_000];

const el = document.createElement('div');
el.id = 'demo';
el.innerHTML = `<style>${css}</style><button type="button" aria-label="Demo tools">🛠</button>
<div class="box" hidden>
  <div class="stats" id="demoStats">…</div>
  <div class="row" id="demoGfx"><b>Graphics</b><button data-q="potato">Potato</button><button data-q="low">Low</button><button data-q="high">High</button></div>
  <div class="row" id="demoGame"><b>Game</b><button data-g="1">Stage 1</button><button data-g="2">Stage 2</button>
    <button data-g="3" ${DEMO ? '' : 'hidden'}>Stage 3</button></div>
  <div class="sub" ${DEMO ? '' : 'hidden'}>Stage 3</div>
  <div class="row" id="demoBeaten" ${DEMO ? '' : 'hidden'}><b>Beaten</b><button data-b="0">0</button>
    ${BOSSES.map((boss, i) => `<button data-b="${i + 1}" title="${boss.name}">${i + 1} ${boss.face}</button>`).join('')}</div>
  <div class="row" id="demoKit" ${DEMO ? '' : 'hidden'}><b>Cellar</b><button data-f="0">As won</button><button data-f="1">All bought</button></div>
  <div class="row" id="demoMoney"><b>Money</b>${GIFTS.map(model => `<button data-m="${model}"></button>`).join('')}</div>
</div>`;
document.body.appendChild(el);
const box    = el.querySelector<HTMLElement>('.box')!;
const  stats = el.querySelector<HTMLElement>('#demoStats')!;
el.querySelector('#demo>button')!.addEventListener('click', () =>
{
    box.hidden = !box.hidden;
});

function marks()
{
    const on = (sel: string, key: string, value: string) =>
    {
        for (const button of el.querySelectorAll<HTMLButtonElement>(`${sel} button`))
        {
            button.classList.toggle('on', button.dataset[key] === value);
        }
    };

    on('#demoGfx', 'q', gfx.quality);
    on('#demoGame', 'g', String(now.stage));
    on('#demoBeaten', 'b', now.stage === MARKS_NOW_STAGE_VALUE ? String(now.beaten) : '');

    const chooseOn = (): string =>
    {
        if (now.stage === MARKS_NOW_STAGE_VALUE)
        {
            if (now.full)
            {
                return '1';
            }

            return '0';
        }

        return '';
    };

    on('#demoKit', 'f', chooseOn());

    for (const button of el.querySelectorAll<HTMLButtonElement>('#demoMoney button'))
    {
        const model = Number(button.dataset.m);
        button.textContent = level.down ? `+${(model / CHIP).toLocaleString('en-US')} chips` : `+$${model >= MARKS_MODEL_LIMIT ? model / 1e6 + 'M' : model / 1e3 + 'k'}`;
    }
}

el.querySelector('#demoGfx')!.addEventListener('click', event =>
{
    const label = (event.target as HTMLElement).dataset.q;

    if (label === 'potato' || label === 'low' || label === 'high')
    {
        choose(label);
        marks();
    }
});

const toCellar = ({ beaten, full }: { beaten: number; full: boolean }) =>
{
    location.search = `?stage3=on&cellar&beaten=${beaten}${full ? '&full' : ''}`;
};

el.querySelector('#demoGame')!.addEventListener('click', event =>
{
    const label = (event.target as HTMLElement).closest('button')?.dataset.g;

    if (label === '3')
    {
        return toCellar({ beaten: 0, full: false });
    }

    if (label !== '1' && label !== '2')
    {
        return;
    }

    // (the playtest build writes its own game each time it loads, from the address; any other demo build keeps this one)
    if (DEMO)
    {
        location.search = label === '1' ? '?stage=1' : '';

        return;
    }

    replaceSave(marketSave(+label as 1 | 2));
    location.reload();
});
el.querySelector('#demoBeaten')!.addEventListener('click', event =>
{
    const second = (event.target as HTMLElement).closest('button')?.dataset.b;

    if (second !== undefined)
    {
        toCellar({ beaten: +second, full: now.stage === DEMO_NOW_STAGE_VALUE && now.full });
    }
});
el.querySelector('#demoKit')!.addEventListener('click', event =>
{
    const label = (event.target as HTMLElement).closest('button')?.dataset.f;

    if (label !== undefined)
    {
        toCellar({ beaten: now.stage === DEMO_NOW_STAGE_VALUE ? now.beaten : 0, full: label === '1' });
    }
});
el.querySelector('#demoMoney')!.addEventListener('click', event =>
{
    const model = Number((event.target as HTMLElement).closest('button')?.dataset.m);

    if (model > 0)
    {
        addMoney(model);
    }
});

// the frame rate over the last second, and what the last frame drew
const draw = renderer.render.bind(renderer);
let frames = 0;
let  since = performance.now();
let  calls = 0;
let  tris  = 0;

renderer.render = (object, camera) =>
{
    draw(object, camera);
    calls = renderer.info.render.calls;
    tris = renderer.info.render.triangles;
    frames++;
    const now = performance.now();

    if (now - since >= DEMO_THRESHOLD_LIMIT)
    {
        stats.textContent = `${Math.round(frames * 1000 / (now - since))} fps · ${calls} draw calls · ${Math.round(tris / 1000)}k triangles · ${gfx.picked ? gfx.quality : 'auto ' + gfx.quality}`;
        frames = 0;
        since = now;
        marks();
    }
};

marks();
